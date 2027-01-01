import { useState } from "react";
import { money, type Item, type Workspace } from "@/lib/domain";
import {
  leftoverDefaults,
  leftoverReport,
  leftoverSources,
  type LeftoverOutcome,
} from "@/lib/leftovers";
import { ovenToday } from "@/lib/oven-dates";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";
import "./leftovers.css";

type Split = { outcomeId: string; quantity: string; price: string };
type Row = {
  productId: string;
  taken: string;
  sold: string;
  leftover?: string;
  splits: Split[];
};
type Change = (
  action: string,
  table: string,
  data: Record<string, unknown>,
) => Promise<unknown>;
const newSplit = (): Split => ({ outcomeId: "", quantity: "", price: "" });
const remainder = (row: Row) =>
  row.leftover ?? String(Math.max(0, Number(row.taken) - Number(row.sold)));

export function RecordLeftovers({
  state,
  sourceKind,
  sourceId,
  mutate,
}: {
  state: Workspace;
  sourceKind: "event" | "run";
  sourceId: string;
  mutate: Change;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [channel, setChannel] = useState(
    sourceKind === "event" ? "Market" : "Other",
  );
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const settings = state.settings?.[0];
  const outcomes: LeftoverOutcome[] =
    settings?.leftoverOutcomes || leftoverDefaults;
  const [outcomeDraft, setOutcomeDraft] = useState<LeftoverOutcome[]>(outcomes);
  const source = leftoverSources(state, sourceKind, sourceId);
  const recorded = settings?.leftoverSessions?.[sourceKind + ":" + sourceId];
  const update = (index: number, patch: Partial<Row>) =>
    setRows(rows.map((row, n) => (n === index ? { ...row, ...patch } : row)));
  const updateOutcome = (index: number, patch: Partial<LeftoverOutcome>) =>
    setOutcomeDraft(
      outcomeDraft.map((row, n) => (n === index ? { ...row, ...patch } : row)),
    );
  const add = () =>
    setRows([
      ...rows,
      { productId: "", taken: "", sold: "0", splits: [newSplit()] },
    ]);
  async function submit(payload: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      await mutate("recordLeftovers", "settings", payload);
      return true;
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not record leftovers.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!source.available) return null;
  return (
    <>
      {recorded ? (
        <details className="calculation-box">
          <summary>Recorded leftovers</summary>
          <ul>
            {recorded.rows.map((row: Item) => (
              <li key={row.productId}>
                {row.name}: {row.taken} taken · {row.sold} sold · {row.leftover}{" "}
                left
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            setId(crypto.randomUUID());
            setRows([]);
            setError("");
            setEditing(false);
            setOpen(true);
          }}
        >
          Record leftovers
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="leftovers-dialog">
          <DialogTitle>Record leftovers</DialogTitle>
          <DialogDescription>
            Split what remains in finished stock. The sold count is for planning
            history. Select a Revenue outcome only for a new sale.
          </DialogDescription>
          {error && <p role="alert">{error}</p>}
          {editing ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await submit({
                    operation: "outcomes",
                    outcomes: outcomeDraft,
                  })
                )
                  setEditing(false);
              }}
            >
              {outcomeDraft.map((value, index) => (
                <fieldset className="leftover-box" key={value.id}>
                  <legend>Outcome {index + 1}</legend>
                  <label>
                    Name{" "}
                    <input
                      required
                      maxLength={60}
                      value={value.name}
                      onChange={(e) =>
                        updateOutcome(index, { name: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Type{" "}
                    <select
                      value={value.type}
                      onChange={(e) =>
                        updateOutcome(index, {
                          type: e.target.value as LeftoverOutcome["type"],
                        })
                      }
                    >
                      <option value="stock">Returns to stock</option>
                      <option value="revenue">Revenue</option>
                      <option value="expense">Expense</option>
                    </select>
                  </label>
                  {value.type !== "expense" && (
                    <label>
                      Price per package{" "}
                      <input
                        type="number"
                        min="0"
                        step=".01"
                        value={value.price ?? ""}
                        onChange={(e) =>
                          updateOutcome(index, {
                            price:
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  )}
                  {value.type === "stock" && (
                    <>
                      <label>
                        Discount %{" "}
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={value.discount ?? ""}
                          onChange={(e) =>
                            updateOutcome(index, {
                              discount:
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        Expires after days{" "}
                        <input
                          type="number"
                          min="0"
                          max="365"
                          value={value.days ?? ""}
                          onChange={(e) =>
                            updateOutcome(index, {
                              days:
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={!!value.hidden}
                      onChange={(e) =>
                        updateOutcome(index, { hidden: e.target.checked })
                      }
                    />{" "}
                    Hide outcome
                  </label>
                  <button
                    type="button"
                    disabled={!index}
                    onClick={() => {
                      const values = [...outcomeDraft];
                      [values[index - 1], values[index]] = [
                        values[index],
                        values[index - 1],
                      ];
                      setOutcomeDraft(values);
                    }}
                  >
                    Move up
                  </button>
                </fieldset>
              ))}
              <div className="button-row">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() =>
                    setOutcomeDraft([
                      ...outcomeDraft,
                      { id: crypto.randomUUID(), name: "", type: "stock" },
                    ])
                  }
                >
                  Add outcome
                </button>
                <button className="btn" disabled={busy}>
                  Save outcomes
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setEditing(false)}
                >
                  Back
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const payload = rows.map((row) => ({
                  ...row,
                  leftover: remainder(row),
                  splits: row.splits.filter((s) => Number(s.quantity) > 0),
                }));
                if (
                  await submit({
                    id,
                    sourceKind,
                    sourceId,
                    channel,
                    rows: payload,
                  })
                )
                  setOpen(false);
              }}
            >
              {!source.products.length && (
                <p>
                  No eligible finished stock for this source. Finish a
                  production run before splitting stock.
                </p>
              )}
              {rows.map((row, index) => (
                <fieldset key={index} className="leftover-box">
                  <legend>Product {index + 1}</legend>
                  <label>
                    Product{" "}
                    <select
                      required
                      value={row.productId}
                      onChange={(e) => {
                        const product = source.products.find(
                          (item) => item.product.id === e.target.value,
                        );
                        update(index, {
                          productId: e.target.value,
                          taken: String(
                            Math.min(
                              Number(product?.product.quantity || 0),
                              sourceKind === "run"
                                ? product?.output || 0
                                : Infinity,
                            ),
                          ),
                          leftover: undefined,
                        });
                      }}
                    >
                      <option value="">Choose finished stock</option>
                      {source.products
                        .filter(
                          (item) =>
                            item.product.id === row.productId ||
                            !rows.some(
                              (value) => value.productId === item.product.id,
                            ),
                        )
                        .map(({ product }) => (
                          <option key={product.id} value={product.id}>
                            {product.name} · {product.quantity} on hand
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="form-grid">
                    <label>
                      Taken{" "}
                      <input
                        required
                        type="number"
                        min="0"
                        value={row.taken}
                        onChange={(e) =>
                          update(index, {
                            taken: e.target.value,
                            leftover: undefined,
                          })
                        }
                      />
                    </label>
                    <label>
                      Sold{" "}
                      <input
                        required
                        type="number"
                        min="0"
                        value={row.sold}
                        onChange={(e) =>
                          update(index, {
                            sold: e.target.value,
                            leftover: undefined,
                          })
                        }
                      />
                    </label>
                    <label>
                      Left over{" "}
                      <input
                        required
                        type="number"
                        min="0"
                        value={remainder(row)}
                        onChange={(e) =>
                          update(index, { leftover: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  {Number(remainder(row)) > 0 &&
                    row.splits.map((split, splitIndex) => {
                      const updateSplit = (patch: Partial<Split>) =>
                        update(index, {
                          splits: row.splits.map((item, n) =>
                            n === splitIndex ? { ...item, ...patch } : item,
                          ),
                        });
                      return (
                        <div className="leftover-split" key={splitIndex}>
                          <label>
                            Outcome{" "}
                            <select
                              value={split.outcomeId}
                              onChange={(e) =>
                                updateSplit({
                                  outcomeId: e.target.value,
                                  quantity:
                                    split.quantity ||
                                    String(
                                      Math.max(
                                        0,
                                        Number(remainder(row)) -
                                          row.splits.reduce(
                                            (n, value) =>
                                              n + Number(value.quantity),
                                            0,
                                          ),
                                      ),
                                    ),
                                })
                              }
                            >
                              <option value="">Select outcome</option>
                              {outcomes
                                .filter((item) => !item.hidden)
                                .map((item) => (
                                  <option key={item.id} value={item.id}>
                                    {item.name}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <label>
                            Packages{" "}
                            <input
                              type="number"
                              min="0"
                              value={split.quantity}
                              onChange={(e) =>
                                updateSplit({ quantity: e.target.value })
                              }
                            />
                          </label>
                          {outcomes.find((item) => item.id === split.outcomeId)
                            ?.type === "revenue" && (
                            <label>
                              Actual unit price{" "}
                              <input
                                required
                                type="number"
                                min="0"
                                step=".01"
                                value={split.price}
                                onChange={(e) =>
                                  updateSplit({ price: e.target.value })
                                }
                              />
                            </label>
                          )}
                          <button
                            type="button"
                            aria-label="Remove split"
                            onClick={() =>
                              update(index, {
                                splits: row.splits.filter(
                                  (_, n) => n !== splitIndex,
                                ),
                              })
                            }
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  <div className="button-row">
                    {Number(remainder(row)) > 0 && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          update(index, { splits: [...row.splits, newSplit()] })
                        }
                      >
                        Split another outcome
                      </button>
                    )}
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        setRows(rows.filter((_, n) => index !== n))
                      }
                    >
                      Remove product
                    </button>
                  </div>
                </fieldset>
              ))}
              {rows.some((row) =>
                row.splits.some((split) =>
                  outcomes.some(
                    (o) => o.id === split.outcomeId && o.type === "revenue",
                  ),
                ),
              ) && (
                <label>
                  Sales channel{" "}
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                  >
                    {["Market", "Facebook", "Pickup", "Other"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="button-row">
                <button
                  type="button"
                  className="btn secondary"
                  disabled={rows.length >= source.products.length}
                  onClick={add}
                >
                  Add product
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => {
                    setOutcomeDraft(outcomes);
                    setEditing(true);
                  }}
                >
                  Edit outcomes
                </button>
                <button className="btn" disabled={busy || !rows.length}>
                  Save leftovers
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function LeftoversReport({ state }: { state: Workspace }) {
  const [month, setMonth] = useState(() =>
    ovenToday(state.settings?.[0]).slice(0, 7),
  );
  const rows = leftoverReport(state, month);
  return (
    <details className="panel leftovers-report">
      <summary>Leftover outcomes report</summary>
      <label>
        Month{" "}
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </label>
      {rows.length ? (
        <div className="leftover-table">
          <table>
            <thead>
              <tr>
                {[
                  "Product",
                  "Waste",
                  "Giveaways",
                  "Other use",
                  "Stock expense",
                  "Recorded ingredient cost",
                  "Leftover packages sold",
                  "Net sales",
                ].map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, n) => (
                <tr key={n}>
                  <th scope="row">{row.name}</th>
                  <td>{row.waste}</td>
                  <td>{row.giveaways}</td>
                  <td>{row.other}</td>
                  <td>{money(row.expense / 100)}</td>
                  <td>
                    {row.ingredients ? money(row.ingredients / 100) : "—"}
                  </td>
                  <td>{row.sold}</td>
                  <td>{money(row.net / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No leftover outcomes recorded for this month.</p>
      )}
    </details>
  );
}
