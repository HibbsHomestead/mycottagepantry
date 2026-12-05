import type { Item, Workspace } from "./domain";

export const businessLogoMaxBytes = 5_000_000;
export const businessLogoTypes = ["image/png", "image/jpeg", "image/webp"];
export const businessLogoAltLimit = 160;

export function businessLogoAsset(workspace: Workspace) {
  return workspace.graphic_assets?.find(
    (asset) => asset.id === workspace.settings[0]?.logoAssetId,
  );
}

export function businessInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join("")
      .toUpperCase() || "CP"
  );
}

export function businessLogoPatch(
  settings: Item,
  labels: Item[],
  input: {
    assetId: string;
    alt: unknown;
    fit: unknown;
  },
) {
  if (
    typeof input.alt !== "string" ||
    input.alt.length > businessLogoAltLimit ||
    (input.fit !== "contain" && input.fit !== "cover")
  )
    throw new Error(
      "Choose a logo fit and enter alt text of up to 160 characters.",
    );
  const previous = settings.logoAssetId || "";
  const preserved = new Map<string, string>(
    Object.entries(settings.savedLabelBusinessLogos || {}),
  );
  if (previous !== input.assetId)
    for (const label of labels) {
      if (label.deletedAt || label.isSystem || preserved.has(label.id))
        continue;
      if (
        [...(label.elements || []), ...(label.back?.elements || [])].some(
          (element) =>
            element.type === "image" && element.binding === "business.logo",
        )
      )
        preserved.set(label.id, previous);
    }
  return {
    logoAssetId: input.assetId,
    logoAlt: input.assetId ? input.alt.trim() : "",
    logoFit: input.assetId ? input.fit : "contain",
    savedLabelBusinessLogos: Object.fromEntries(preserved),
  };
}
