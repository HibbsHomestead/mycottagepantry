/**
 * Compatibility map for roles already resolved from the active oven membership.
 * Keep request handling, tenant resolution and entitlement checks at the caller.
 * These checks describe existing behavior and grant no new roles or capabilities.
 */
const legacyOvenRoles = [
  "Owner",
  "Manager",
  "Production Staff",
  "Read-only Accountant",
] as const;

const ownerManager = ["Owner", "Manager"];
const financeReaders = [...ownerManager, "Read-only Accountant"];
const productionReaders = [...ownerManager, "Production Staff"];

const legacyPermissions = {
  workspace: legacyOvenRoles,
  workspaceManagement: ownerManager,
  workspaceFinanceRead: financeReaders,
  workspaceProductionOnly: ["Production Staff"],
  groceryPrep: productionReaders,
  editorDraft: ownerManager,
  prepListDraft: productionReaders,
  ownerOnly: ["Owner"],
} as const;

type LegacyPermission = keyof typeof legacyPermissions;

export function hasLegacyOvenPermission(
  role: string | null | undefined,
  permission: LegacyPermission,
) {
  if (!role || !Object.hasOwn(legacyPermissions, permission)) return false;
  const allowed: readonly string[] = legacyPermissions[permission];
  return allowed.includes(role);
}

const accountantActions = ["pantrySort", "pantryView", "shelfMedia"];
const productionActions = [
  ...accountantActions,
  "complete",
  "productionComplete",
  "productionRecordActuals",
  "productionBasketPreview",
  "productionChecklist",
  "receive",
  "adjust",
  "rapidInventoryCount",
  "inventoryCountStart",
  "inventoryCountLine",
  "inventoryCountComplete",
];

/** The general dispatcher still applies its action-specific checks. */
export function legacyWorkspaceMutationRestriction(
  role: string,
  action: string,
) {
  if (role === "Read-only Accountant" && !accountantActions.includes(action))
    return "read-only";
  if (role === "Production Staff" && !productionActions.includes(action))
    return "management-required";
  return null;
}
