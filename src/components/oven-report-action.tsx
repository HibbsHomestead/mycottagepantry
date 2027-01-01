import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import {
  ovenReportTitles,
  periodReports,
  reportDisclaimer,
  type OvenReport,
  type OvenReportKind,
} from "@/lib/oven-reports";

export function OvenReportAction({
  kind,
  today,
  from,
  to,
  query = "",
  recipe = "",
  low = false,
  category = "",
  stockFilter = "",
  productCategory = "",
  scope,
}: {
  kind: OvenReportKind;
  today: string;
  from?: string;
  to?: string;
  query?: string;
  recipe?: string;
  low?: boolean;
  category?: string;
  stockFilter?: string;
  productCategory?: string;
  scope?: string;
}) {
  const [dates, setDates] = useState({
    from: from || today.slice(0, 8) + "01",
    to: to || today,
  });
  const [paper, setPaper] = useState("letter");
  const [channel, setChannel] = useState("");
  const [vendor, setVendor] = useState("");
  const [lowOnly, setLowOnly] = useState(low);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{
    report: OvenReport;
    revision: string;
  }>();
  const reset = () => setPreview(undefined);

  async function run(format: "preview" | "pdf" | "csv") {
    setBusy(true);
    setError("");
    try {
      const p = new URLSearchParams({
        report: kind,
        format,
        ...(periodReports.has(kind) ? dates : { from: today, to: today }),
        paper,
        channel,
        vendor,
        ...(lowOnly ? { low: "1" } : {}),
        q: query,
        recipe,
        category,
        stockFilter: stockFilter === "Low stock" ? "" : stockFilter,
        productCategory,
        ...(preview && format !== "preview"
          ? { revision: preview.revision }
          : {}),
      });
      const response = await fetch("/api/workspace?" + p, {
        headers: scope ? { "X-Workspace-Editor-Scope": scope } : {},
        cache: "no-store",
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        if (response.status === 409) reset();
        throw new Error(
          result?.error ||
            "Unable to prepare the report. Try a shorter date range.",
        );
      }
      if (format === "preview") {
        setPreview(await response.json());
      } else {
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = "cottage-pantry-" + kind + "." + format;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to prepare this report.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) return;
        setDates({ from: from || today.slice(0, 8) + "01", to: to || today });
        setError("");
        reset();
      }}
    >
      <DialogTrigger asChild>
        <button className="btn secondary" type="button">
          Download PDF
        </button>
      </DialogTrigger>
      <DialogContent className="oven-report-dialog">
        <DialogTitle>{ovenReportTitles[kind]}</DialogTitle>
        <DialogDescription>
          Prepare a report to review the totals and download it as PDF or CSV.
        </DialogDescription>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run("preview");
          }}
        >
          <div className="form-grid">
            {periodReports.has(kind) && (
              <>
                <label>
                  From{" "}
                  <input
                    required
                    type="date"
                    value={dates.from}
                    onChange={(e) => {
                      setDates({ ...dates, from: e.target.value });
                      reset();
                    }}
                  />
                </label>
                <label>
                  To{" "}
                  <input
                    required
                    type="date"
                    value={dates.to}
                    onChange={(e) => {
                      setDates({ ...dates, to: e.target.value });
                      reset();
                    }}
                  />
                </label>
              </>
            )}
            {kind === "sales" && (
              <label>
                Source{" "}
                <select
                  value={channel}
                  onChange={(e) => {
                    setChannel(e.target.value);
                    reset();
                  }}
                >
                  <option value="">All sales</option>
                  <option>Square</option>
                  <option>Manual</option>
                </select>
              </label>
            )}
            {kind === "purchases" && (
              <label>
                Vendor{" "}
                <input
                  value={vendor}
                  onChange={(e) => {
                    setVendor(e.target.value);
                    reset();
                  }}
                />
              </label>
            )}
            {kind === "inventory" && (
              <label>
                <input
                  type="checkbox"
                  checked={lowOnly}
                  onChange={(e) => {
                    setLowOnly(e.target.checked);
                    reset();
                  }}
                />{" "}
                Low stock only
              </label>
            )}
            <label>
              Paper{" "}
              <select value={paper} onChange={(e) => setPaper(e.target.value)}>
                <option value="letter">US Letter</option>
                <option value="a4">A4</option>
              </select>
            </label>
          </div>
          {(query || category) && (
            <p>
              Current filters: {[query, category].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="button-row">
            <button className="btn secondary" type="submit" disabled={busy}>
              Prepare report
            </button>
            <button
              className="btn"
              type="button"
              disabled={busy || !preview}
              onClick={() => void run("pdf")}
            >
              Download PDF
            </button>
            <button
              className="btn secondary"
              type="button"
              disabled={busy || !preview}
              onClick={() => void run("csv")}
            >
              Download report CSV
            </button>
          </div>
        </form>
        {busy && <p role="status">Preparing report…</p>}
        {error && <p role="alert">{error}</p>}
        {preview && (
          <div className="oven-report-preview">
            <p>
              {preview.report.range} · {preview.report.timezone}
              {preview.report.demo ? " · Demonstration data" : ""}
            </p>
            {preview.report.money && <p>{reportDisclaimer}</p>}
            {preview.report.sections.map((section) => (
              <section key={section.title}>
                <h3>{section.title}</h3>
                {section.rows.length ? (
                  <div className="oven-report-table">
                    <table>
                      <thead>
                        <tr>
                          {section.columns.map((column) => (
                            <th key={column} scope="col">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.rows.map((row, index) => (
                          <tr key={index}>
                            {row.map((value, column) => (
                              <td key={column}>{value}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>No records match these filters.</p>
                )}
              </section>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
