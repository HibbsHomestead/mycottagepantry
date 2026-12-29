import { expect, it } from "vitest";
import {
  hasLegacyOvenPermission,
  legacyWorkspaceMutationRestriction,
} from "../../netlify/lib/oven-authorization";

it("preserves each legacy role across workspace, finance, drafts and grocery access", () => {
  const permissions = [
    "workspace",
    "workspaceManagement",
    "workspaceFinanceRead",
    "workspaceProductionOnly",
    "groceryPrep",
    "editorDraft",
    "prepListDraft",
    "ownerOnly",
  ] as const;
  const cases = [
    ["Owner", [true, true, true, false, true, true, true, true]],
    ["Manager", [true, true, true, false, true, true, true, false]],
    ["Production Staff", [true, false, false, true, true, false, true, false]],
    [
      "Read-only Accountant",
      [true, false, true, false, false, false, false, false],
    ],
    ["Admin", permissions.map(() => false)],
    [null, permissions.map(() => false)],
  ] as const;
  for (const [role, allowed] of cases)
    expect(
      permissions.map((permission) =>
        hasLegacyOvenPermission(role, permission),
      ),
    ).toEqual(allowed);
});

it("preserves dispatcher exceptions without granting management to limited roles", () => {
  expect(legacyWorkspaceMutationRestriction("Owner", "save")).toBeNull();
  expect(legacyWorkspaceMutationRestriction("Manager", "save")).toBeNull();
  expect(
    legacyWorkspaceMutationRestriction("Production Staff", "receive"),
  ).toBeNull();
  expect(legacyWorkspaceMutationRestriction("Production Staff", "save")).toBe(
    "management-required",
  );
  expect(
    legacyWorkspaceMutationRestriction("Read-only Accountant", "pantryView"),
  ).toBeNull();
  expect(
    legacyWorkspaceMutationRestriction("Read-only Accountant", "receive"),
  ).toBe("read-only");
});
