import { filterPantryStock } from "./pantry-stock-filter";
import { inventoryReviewReasons } from "./inventory-review";
import { pantryCategoryView } from "./section-categories";
import { workflowOf } from "./product-workflows";
import {
  costBreakdown,
  isMixedPack,
  money,
  unitLabel,
  validateDate,
  type Item,
  type Workspace,
} from "./domain";
import { reportRows } from "./reports";
import {
  generateGroceryList,
  groceryAmount,
  isShoppingLine,
  isPlannedGroceryRun,
} from "./grocery-list";
import { ovenToday, ovenTimezone } from "./oven-dates";

export const ovenReportTitles = {
  sales: "Sales summary",
  margins: "Profit and margin by product",
  recipe: "Recipe cost card",
  inventory: "Inventory and low stock",
  purchases: "Purchases and expenses",
  production: "Production plan and shopping list",
} as const;
export type OvenReportKind = keyof typeof ovenReportTitles;
export type ReportSection = {
  title: string;
  columns: string[];
  rows: string[][];
};
export type OvenReport = {
  title: string;
  oven: string;
  range: string;
  timezone: string;
  demo: boolean;
  money: boolean;
  sections: ReportSection[];
};
export type OvenReportFilters = {
  kind: OvenReportKind;
  from: string;
  to: string;
  query: string;
  vendor: string;
  category: string;
  channel: string;
  low: boolean;
  recipe: string;
  stockFilter: string;
  productCategory: string;
};
export const periodReports = new Set<OvenReportKind>([
  "sales",
  "purchases",
  "production",
]);
export const reportTables: Record<OvenReportKind, string[]> = {
  sales: ["sales", "products"],
  margins: ["ingredients", "recipes", "products"],
  recipe: ["ingredients", "recipes"],
  inventory: ["ingredients", "products", "recipes"],
  purchases: ["expenses", "ledger", "vendors", "finance_transactions"],
  production: [
    "batches",
    "ingredients",
    "products",
    "recipes",
    "lots",
    "events",
    "event_batch_links",
  ],
};
export const reportFinancial = new Set<OvenReportKind>([
  "sales",
  "margins",
  "purchases",
]);
export const reportLimit =
  "This report is too large. Choose a shorter date range or narrow the filters.";

export function reportFilters(
  params: URLSearchParams,
  today: string,
): OvenReportFilters {
  const kind = params.get("report") ?? "";
  if (!Object.hasOwn(ovenReportTitles, kind))
    throw new Error("Choose an available report.");
  const from = params.get("from") || today.slice(0, 8) + "01";
  const to = params.get("to") || today;
  validateDate(from);
  validateDate(to);
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (days < 0 || days > 366)
    throw new Error(
      "Choose a date range of up to 367 days, with the start before the end.",
    );
  const channel = params.get("channel") || "";
  if (!["", "Square", "Manual"].includes(channel))
    throw new Error("Choose a supported sales channel.");
  return {
    kind: kind as OvenReportKind,
    from,
    to,
    query: (params.get("q") || "").trim().slice(0, 120),
    stockFilter: (params.get("stockFilter") || "").slice(0, 80),
    productCategory: (params.get("productCategory") || "").slice(0, 100),
    category: (params.get("category") || "").slice(0, 120),
    vendor: (params.get("vendor") || "").trim().slice(0, 120),
    channel,
    low: params.get("low") === "1",
    recipe: (params.get("recipe") || "").slice(0, 120),
  };
}

const text = (value: unknown) => String(value ?? "");
const qty = (n: unknown) =>
  Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 6 });
const cents = (n: unknown) => Math.round(Number(n || 0) * 100);
const formatCents = (n: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    n / 100,
  );
const section = (
  title: string,
  columns: string[],
  rows: string[][],
): ReportSection => ({ title, columns, rows });
const currencyOf = (value: unknown) =>
  /^[A-Z]{3}$/.test(text(value)) ? text(value) : "USD";

function salesSections(w: Workspace, filter: OvenReportFilters) {
  const onDate = (s: Item) => s.date >= filter.from && s.date <= filter.to;
  const channel = (s: Item) =>
    s.externalSource === "square" ? "Square" : "Manual";
  const sales = (w.sales || []).filter(
    (s) => onDate(s) && (!filter.channel || channel(s) === filter.channel),
  );
  const currencies = [
    ...new Set(
      sales.map((s) => currencyOf(s.currency ?? w.settings?.[0]?.currency)),
    ),
  ];
  const productName = (s: Item) =>
    w.products?.find((p) => p.id === s.productId)?.name ??
    "Unmatched or unallocated";
  return (currencies.length ? currencies : ["USD"]).flatMap((currency) => {
    const rows = sales.filter(
      (s) => currencyOf(s.currency ?? w.settings?.[0]?.currency) === currency,
    );
    const formatted = (value: number) => formatCents(value, currency);
    const summarize = (items: Item[]) => {
      const totals = items.reduce(
        (acc, s) => {
          acc.net += cents(s.amount);
          acc.tax += cents(s.tax);
          acc.tips += cents(s.tips);
          acc.fees += cents(s.fees);
          if (s.externalSource !== "square" && s.refundOf)
            acc.refunds += Math.abs(
              cents(s.customerTotal ?? Number(s.amount) + Number(s.tax || 0)),
            );
          return acc;
        },
        { net: 0, tax: 0, tips: 0, fees: 0, refunds: 0 },
      );
      const orders = new Map<string, { reported?: number; byItem: number }>();
      for (const sale of items) {
        if (sale.externalSource !== "square") continue;
        const key = text(sale.sourceKey || sale.id);
        const order = orders.get(key) || { byItem: 0 };
        if (sale.sourceAmounts?.refunds != null) {
          const refundCents = Number(sale.sourceAmounts.refunds);
          if (sale.grain === "transaction") order.reported = refundCents;
          else order.byItem += refundCents;
        }
        orders.set(key, order);
      }
      for (const order of orders.values())
        totals.refunds += Math.abs(order.reported ?? order.byItem);
      return Object.values(totals).map(formatted);
    };
    const grouped = (key: (item: Item) => string) => {
      const groups = new Map<string, Item[]>();
      for (const row of rows) {
        const label = key(row);
        const group = groups.get(label) || [];
        group.push(row);
        groups.set(label, group);
      }
      return [...groups].sort(([a], [b]) => a.localeCompare(b));
    };
    const columns = ["Net sales", "Tax", "Tips", "Fees", "Refunds disclosed"];
    return [
      section("Totals · " + currency, columns, [summarize(rows)]),
      section(
        "By day · " + currency,
        ["Day", ...columns],
        grouped((s) => text(s.date)).map(([label, items]) => [
          label,
          ...summarize(items),
        ]),
      ),
      section(
        "By channel · " + currency,
        ["Channel", ...columns],
        grouped(channel).map(([label, items]) => [label, ...summarize(items)]),
      ),
      section(
        "By product · " + currency,
        ["Product", "Net sales"],
        grouped(productName).map(([label, items]) => [
          label,
          summarize(items)[0],
        ]),
      ),
    ];
  });
}

export function makeOvenReport(
  w: Workspace,
  filters: OvenReportFilters,
  demo: boolean,
): OvenReport {
  const settings = w.settings?.[0];
  const match = (value: unknown, query = filters.query) =>
    text(value).toLowerCase().includes(query.toLowerCase());
  const inRange = (date: string) => date >= filters.from && date <= filters.to;
  let sections: ReportSection[];
  switch (filters.kind) {
    case "sales":
      sections = salesSections(w, filters);
      break;
    case "margins": {
      const products = (w.products || []).filter(
        (p) =>
          match(p.name) &&
          (!filters.productCategory ||
            filters.productCategory === "all" ||
            (filters.productCategory === "uncategorized"
              ? !p.productCategoryId
              : p.productCategoryId === filters.productCategory)) &&
          (filters.category === "Baskets"
            ? workflowOf(p) === "kit" && !isMixedPack(p)
            : !["Food", "Handmade", "Resale"].includes(filters.category) ||
              workflowOf(p) === filters.category.toLowerCase() ||
              (filters.category === "Food" && isMixedPack(p))),
      );
      const estimates = products.map((p) => {
        try {
          return reportRows("Product profitability", {
            ...w,
            products: [p],
            sales: [],
            expenses: [],
            batches: [],
            ledger: [],
          })[0];
        } catch {
          return {
            name: p.name,
            retail: p.price,
            unitCost: "Unavailable",
            marginPercent: "Unavailable",
          };
        }
      });
      sections = [
        section(
          "Current-cost estimates",
          ["Product", "Selling price", "Cost / package", "Margin"],
          estimates.map((p) => [
            p.name,
            money(Number(p.retail || 0)),
            typeof p.unitCost === "number" ? money(p.unitCost) : p.unitCost,
            typeof p.marginPercent === "number"
              ? qty(p.marginPercent) + "%"
              : p.marginPercent,
          ]),
        ),
      ];
      break;
    }
    case "recipe": {
      const recipe = w.recipes?.find((row) => row.id === filters.recipe);
      if (!recipe) throw new Error("Choose a recipe from this Oven.");
      const c = costBreakdown(recipe, w.ingredients || [], {
        recipes: w.recipes,
      });
      sections = [
        section(
          recipe.name,
          ["Batch cost", "Cost / unit", "Cost / package"],
          [[money(c.total), money(c.perItem), money(c.perPackage)]],
        ),
        section(
          "Ingredients, packaging and supplies",
          ["Input", "Quantity", "Stock unit cost", "Line cost"],
          [...c.lines, ...c.packaging, ...c.supplies].map((line) => [
            text(line.name),
            qty(line.quantity) + " " + unitLabel(text(line.unit)),
            line.unitCost == null ? "—" : money(line.unitCost),
            money(line.cost),
          ]),
        ),
        section(
          "Cost components",
          ["Labor", "Overhead", "Waste"],
          [[money(c.labor), money(c.overhead), money(c.waste)]],
        ),
      ];
      break;
    }
    case "inventory": {
      const use = {
        Ingredients: "ingredient",
        "Craft Materials": "material",
        Packaging: "packaging",
        Supplies: "supply",
      }[filters.category];
      const source =
        filters.category === "Finished Goods" ? w.products : w.ingredients;
      const items = (source || [])
        .filter((i) => !use || i.usedAs === use)
        .map((item) =>
          filters.category === "Finished Goods"
            ? item
            : pantryCategoryView(item, w),
        );
      const rows = filterPantryStock(
        items,
        filters.query,
        filters.low ? "Low stock" : filters.stockFilter,
        settings,
        (item) => inventoryReviewReasons(item, w).length > 0,
      );
      sections = [
        section(
          filters.low ? "Low stock" : "Stock balances",
          ["Item", "On hand", "Reorder level", "Status"],
          rows.map((i) => [
            i.name,
            qty(i.quantity) + " " + unitLabel(i.unit),
            qty(i.threshold),
            i.trackInventory === false
              ? "Not tracked"
              : Number(i.quantity) <= Number(i.threshold || 0)
                ? "Low stock"
                : "In stock",
          ]),
        ),
      ];
      break;
    }
    case "purchases": {
      const vendor = (row: Item) =>
        w.vendors?.find((v) => v.id === row.vendorId)?.name ||
        text(row.vendor) ||
        "Unspecified";
      const select = (rows: Item[], type: string) =>
        rows.flatMap((row) => {
          const date = row.purchaseDate || row.date || row.receivedDate;
          return inRange(date) && match(vendor(row), filters.vendor)
            ? [{ date, vendor: vendor(row), cents: cents(row.amount), type }]
            : [];
        });
      const legacy = (w.expenses || []).filter((r) => !r.inventory);
      const legacyIds = new Set(
        (w.expenses || []).map((r) => r.transactionId || r.id),
      );
      const postedExpenses = (w.finance_transactions || [])
        .filter(
          (row) =>
            row.bookkeeping &&
            row.status === "posted" &&
            !row.reversedBy &&
            ["expense", "expenseRefund", "vendorPayment"].includes(row.kind) &&
            !legacyIds.has(row.id),
        )
        .map((row) => ({
          ...row,
          amount:
            row.kind === "expenseRefund" ? -Math.abs(row.amount) : row.amount,
        }));
      const entries = [
        ...select(
          (w.ledger || []).filter((r) => r.type === "purchase_receipt"),
          "Stock purchase",
        ),
        ...select(legacy, "Expense"),
        ...select(postedExpenses, "Bookkeeping expense or payment"),
      ].sort(
        (a, b) =>
          b.date.localeCompare(a.date) || a.vendor.localeCompare(b.vendor),
      );
      const groups = new Map<string, number>();
      for (const row of entries)
        groups.set(row.vendor, (groups.get(row.vendor) || 0) + row.cents);
      sections = [
        section(
          "Recorded purchases and expenses",
          ["Date", "Vendor", "Type", "Amount"],
          entries.map((row) => [
            row.date,
            row.vendor,
            row.type,
            money(row.cents / 100),
          ]),
        ),
        section(
          "Vendor totals",
          ["Vendor", "Amount"],
          [...groups].map(([name, amount]) => [name, money(amount / 100)]),
        ),
        section(
          "Total",
          ["Amount"],
          [[money(entries.reduce((sum, row) => sum + row.cents, 0) / 100)]],
        ),
      ];
      break;
    }
    case "production": {
      const planned = (w.batches || []).filter(
        (b) => isPlannedGroceryRun(b) && inRange(b.date) && match(b.name),
      );
      const list = generateGroceryList(
        { ...w, batches: planned },
        {
          runs: planned.map((b) => b.id),
          events: [],
          recipes: [],
          from: filters.from,
          to: filters.to,
        },
        "report",
        filters.to,
      );
      sections = [
        section(
          "Planned runs",
          ["Date", "Run", "Status", "Planned quantity"],
          planned.map((b) => [
            b.date,
            b.name,
            b.status,
            qty(b.count ?? b.quantity ?? b.yield),
          ]),
        ),
        section(
          "Shopping list",
          ["Item", "Quantity to buy", "Vendor"],
          list.lines
            .filter((line) => isShoppingLine(line, list.overrides))
            .map((line) => [
              line.name,
              groceryAmount(line, list.overrides),
              line.vendor,
            ]),
        ),
        section(
          "Prep before production",
          ["Item", "Quantity to make"],
          list.prep.map((line) => [
            line.name,
            qty(line.toMake) + " " + unitLabel(line.unit),
          ]),
        ),
      ];
      if (list.warnings.length)
        sections.push(
          section(
            "Planning notes",
            ["Review"],
            list.warnings.map((note) => [note]),
          ),
        );
      break;
    }
  }
  const rows = sections.reduce((count, item) => count + item.rows.length, 0);
  if (rows > 1000) throw new Error(reportLimit);
  return {
    title: ovenReportTitles[filters.kind],
    oven: settings?.name || "My Oven",
    range: periodReports.has(filters.kind)
      ? filters.from + " to " + filters.to
      : "As of " + ovenToday(settings),
    timezone: ovenTimezone(settings),
    demo,
    money: reportFinancial.has(filters.kind) || filters.kind === "recipe",
    sections,
  };
}

export const reportDisclaimer =
  "Records for your own use; not tax or legal advice.";

export function ovenReportCsv(report: OvenReport) {
  const escape = (value: string) =>
    '"' +
    (/^[\s]*[=+@-]/.test(value) && !/^-[$€£]?[\d,]+(?:\.\d+)?%?$/.test(value) ? "'" : "") +
    value.replaceAll('"', '""') +
    '"';
  return report.sections
    .flatMap((s) => [[s.title], s.columns, ...s.rows, []])
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
}
