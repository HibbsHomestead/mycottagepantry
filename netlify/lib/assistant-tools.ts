import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  costBreakdown,
  units,
  type Item,
  type Workspace,
} from "../../src/lib/domain";
import { rollup } from "../../src/lib/demo";
import { productionRunLines } from "../../src/lib/production-run";
import { ovenToday } from "../../src/lib/oven-dates";
import { bookSummary } from "../../src/lib/checkbook";
import { hasLegacyOvenPermission } from "./oven-authorization";
import type { AssistantDatabase } from "./assistant-access";

export const bookUri = "cottage-pantry://book/v1";
const maxRows = 50;
const securitySchemes = [{ type: "oauth2", scopes: ["assistant"] }];
const oauthMetadata = { securitySchemes, _meta: { securitySchemes } };
const emptySchema = {
  type: "object",
  properties: {},
  additionalProperties: false,
};
const readTools = {
  recipes: "List recipes and current ingredient costs in USD.",
  products: "List products and saved prices in USD.",
  inventory: "List ingredient and packaging stock and reorder levels.",
  low_stock: "List stock at or below the recorded reorder level.",
  production_plans: "List scheduled and in-progress production.",
  orders: "Summarize purchase orders without contacts or notes.",
  sales_summary:
    "Summarize recorded sales for the last 30 days without customer details.",
  finance_summary: "Show aggregate bookkeeping totals for the last 30 days.",
  help_topics: "Read The Book, the versioned Cottage Pantry playbook.",
};
const previewInput = z
  .object({
    name: z.string().trim().min(1).max(120),
    purchaseQuantity: z.number().min(0.000001).max(1000000),
    purchaseUnit: z.string().refine((unit) => Object.hasOwn(units, unit)),
    packagePrice: z
      .number()
      .min(0.01)
      .max(1000000)
      .refine(
        (amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-7,
      ),
  })
  .strict();

export function visibleAssistantTool(role: string, name: string) {
  const finance = ["sales_summary", "finance_summary", "orders"].includes(name);
  if (finance) return hasLegacyOvenPermission(role, "workspaceFinanceRead");
  if (name === "create_ingredient")
    return hasLegacyOvenPermission(role, "workspaceManagement");
  return (
    name === "help_topics" ||
    (Object.hasOwn(readTools, name) &&
      hasLegacyOvenPermission(role, "groceryPrep"))
  );
}

export function assistantToolList(role: string) {
  const tools = Object.entries(readTools)
    .filter(([name]) => visibleAssistantTool(role, name))
    .map(([name, description]) => ({
      name,
      description,
      inputSchema: emptySchema,
      ...oauthMetadata,
      annotations: { readOnlyHint: true, openWorldHint: false },
    }));
  return visibleAssistantTool(role, "create_ingredient")
    ? [
        ...tools,
        {
          name: "create_ingredient",
          ...oauthMetadata,
          description:
            "Preview a new ingredient and its initial purchase using actual baker-provided quantities and USD cost. Ask before preparing the preview. The baker must confirm in Cottage Pantry to save it.",
          inputSchema: {
            type: "object",
            properties: {
              name: { type: "string" },
              purchaseQuantity: { type: "number" },
              purchaseUnit: { type: "string", enum: Object.keys(units) },
              packagePrice: {
                type: "number",
                description: "Actual total purchase price in USD",
              },
            },
            required: [
              "name",
              "purchaseQuantity",
              "purchaseUnit",
              "packagePrice",
            ],
            additionalProperties: false,
          },
          annotations: {
            readOnlyHint: false,
            destructiveHint: false,
            openWorldHint: false,
          },
        },
      ]
    : tools;
}

const fields = (rows: Item[], keys: string[]) =>
  rows
    .slice(0, maxRows)
    .map((row) => Object.fromEntries(keys.map((key) => [key, row[key]])));

export async function callAssistantTool(
  db: AssistantDatabase,
  scope: {
    id: string;
    business_id: string;
    identity_id: string;
    origin: string;
  },
  tool: string,
  args: unknown,
) {
  const org = scope.business_id;
  const records = async (
    table: string,
    filter = "",
    params: string[] = [],
    limit = false,
  ) =>
    (
      await db.query(
        `SELECT data FROM ${table} WHERE business_id=$1 ${filter} ORDER BY created_at DESC,id ${limit ? "LIMIT 50" : ""}`,
        [org, ...params],
      )
    ).rows.map((row) => row.data as Item);
  if (tool === "create_ingredient") {
    const input = previewInput.safeParse(args);
    if (!input.success)
      throw new Error(
        "Provide a name, actual package price in USD, purchase quantity, and supported unit.",
      );
    const id = randomUUID();
    const pending = (
      await db.query(
        "SELECT count(*) AS count FROM assistant_previews WHERE business_id=$1 AND identity_id=$2 AND expires_at>now()",
        [org, scope.identity_id],
      )
    ).rows[0];
    if (Number(pending.count) >= 25)
      throw new Error(
        "Review existing ingredient previews before requesting another.",
      );
    await db.query(
      "DELETE FROM assistant_previews WHERE business_id=$1 AND identity_id=$2 AND expires_at<=now()",
      [org, scope.identity_id],
    );
    await db.query(
      `INSERT INTO assistant_previews(id,business_id,identity_id,grant_id,data,expires_at)
      VALUES($1,$2,$3,$4,$5,now()+interval '30 minutes')`,
      [
        id,
        org,
        scope.identity_id,
        scope.id,
        JSON.stringify({
          ...input.data,
          id,
          unit: input.data.purchaseUnit,
          currency: "USD",
        }),
      ],
    );
    return {
      preview: input.data,
      saved: false,
      expiresInMinutes: 30,
      confirmInApp: scope.origin + "/oven#Settings/Integrations",
    };
  }
  if (
    args &&
    (typeof args !== "object" ||
      Array.isArray(args) ||
      Object.keys(args).length)
  )
    throw new Error("This tool takes no arguments.");
  const range = async () => {
    const settings = (await records("settings"))[0];
    const to = ovenToday(settings);
    const from = new Date(Date.parse(to) - 29 * 86400000)
      .toISOString()
      .slice(0, 10);
    return { from, to };
  };
  const dates = "AND data->>'date' BETWEEN $2 AND $3";
  switch (tool) {
    case "recipes": {
      const w: Workspace = {
        recipes: await records("recipes"),
        ingredients: await records("ingredients"),
      };
      rollup(w);
      return w.recipes
        .filter((r) => !r.archived)
        .slice(0, maxRows)
        .map((r) => {
          try {
            const cost = costBreakdown(r, w.ingredients, {
              recipes: w.recipes,
            });
            return {
              name: r.name,
              yield: r.yield,
              yieldUnit: r.yieldUnit,
              ingredientCostUsd: cost.total,
            };
          } catch {
            return {
              name: r.name,
              ingredientCostUsd: null,
              status: "Cost incomplete",
            };
          }
        });
    }
    case "products":
      return fields(
        await records(
          "products",
          "AND data->>'archived' IS DISTINCT FROM 'true'",
          [],
          true,
        ),
        ["name", "price", "priceUnit"],
      );
    case "inventory":
    case "low_stock": {
      const result = await db.query(
        `SELECT data || jsonb_build_object('quantity',quantity,'cost',cost) AS data
        FROM ingredients WHERE business_id=$1 AND data->>'archived' IS DISTINCT FROM 'true'
        ${tool === "low_stock" ? "AND quantity <= CASE WHEN jsonb_typeof(data->'threshold')='number' THEN (data->>'threshold')::numeric ELSE 0 END" : ""}
        ORDER BY created_at DESC,id LIMIT 50`,
        [org],
      );
      return fields(
        result.rows.map((row) => row.data),
        ["name", "quantity", "unit", "threshold", "cost"],
      );
    }
    case "production_plans": {
      const runs = await records(
        "batches",
        "AND data->>'status' IN ('draft','planned','scheduled','in_progress')",
        [],
        true,
      );
      return runs.map((run) => ({
        id: run.id,
        recipeId: run.recipeId,
        count: run.count,
        date: run.date,
        status: run.status,
        yield: run.yield,
        products: fields(productionRunLines(run), ["productId", "quantity"]),
      }));
    }
    case "orders":
      return fields(await records("orders", "", [], true), [
        "id",
        "amount",
        "date",
        "status",
      ]);
    case "sales_summary": {
      const { from, to } = await range();
      const rows = await records("sales", dates, [from, to]);
      const total = (field: string) =>
        rows.reduce(
          (sum, row) => sum + Math.round((Number(row[field]) || 0) * 100),
          0,
        ) / 100;
      return {
        from,
        to,
        count: rows.length,
        recordedAmount: total("amount"),
        tax: total("tax"),
        fees: total("fees"),
        currency: "USD",
      };
    }
    case "finance_summary": {
      const { from, to } = await range();
      const w: Workspace = {};
      for (const table of [
        "accounts",
        "journals",
        "finance_transactions",
        "sales",
        "expenses",
      ]) {
        w[table] = await records(table);
      }
      const { income, expenses, profit, tax, cogs, moneyIn, moneyOut } =
        bookSummary(w, from, to);
      return {
        from,
        to,
        income,
        expenses,
        profit,
        tax,
        cogs,
        moneyIn,
        moneyOut,
        currency: "USD",
      };
    }
    default:
      throw new Error("Tool unavailable.");
  }
}
