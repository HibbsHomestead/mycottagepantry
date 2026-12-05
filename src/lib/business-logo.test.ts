// @vitest-environment node
import { expect, it } from "vitest";
import sharp from "sharp";
import { normalizeBusinessLogo } from "../../netlify/lib/business-logo-image";
import { businessLogoMaxBytes, businessLogoPatch } from "./business-logo";
import { demoData } from "./demo";
import { blankLabel, newElement, resolveLabelData } from "./label-studio";

const sample = () =>
  sharp({
    create: { width: 64, height: 48, channels: 3, background: "#aaa184" },
  });

it.each(["png", "jpeg", "webp"] as const)(
  "normalizes %s artwork without retaining EXIF in the served image",
  async (format) => {
    const original = await sample()
      .withExif({ IFD0: { Artist: "Private artist" } })
      .toFormat(format)
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    const output = await normalizeBusinessLogo(original, `image/${format}`);
    expect(await sharp(output).metadata()).toMatchObject({
      format,
      width: 64,
      height: 48,
    });
    expect((await sharp(output).metadata()).exif).toBeUndefined();
  },
);

it("rejects oversized, spoofed, mislabeled, and SVG images without decoding SVG", async () => {
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  );
  await expect(normalizeBusinessLogo(svg, "image/svg+xml")).rejects.toThrow(
    "SVG is not supported",
  );
  await expect(normalizeBusinessLogo(svg, "image/png")).rejects.toThrow(
    "valid, static",
  );
  await expect(
    normalizeBusinessLogo(await sample().png().toBuffer(), "image/jpeg"),
  ).rejects.toThrow("valid, static");
  await expect(
    normalizeBusinessLogo(
      new Uint8Array(businessLogoMaxBytes + 1),
      "image/webp",
    ),
  ).rejects.toThrow("5 MB");
});

it("preserves existing saved bindings, including an unset logo and back layouts, through replacement and removal", () => {
  const workspace = demoData();
  const source = { kind: "product", id: workspace.products[0].id } as const;
  const legacy = {
    ...blankLabel(),
    id: "legacy",
    back: { elements: [newElement("image", "", "business.logo")] },
  };
  const pinned = {
    ...blankLabel(),
    id: "fixed",
    elements: [{ ...newElement("image"), assetId: "first" }],
  };
  const later = { ...legacy, id: "later" };
  const read = (id?: string) =>
    resolveLabelData(workspace, source, undefined, undefined, undefined, id)
      .values["business.logo"];
  workspace.settings[0].logoAssetId = "";
  const snapshot = resolveLabelData(workspace, source);
  const settings = workspace.settings[0];
  Object.assign(
    settings,
    businessLogoPatch(settings, [legacy], {
      assetId: "first",
      alt: "",
      fit: "contain",
    }),
  );
  expect(read(legacy.id)).toBe("");
  expect(read()).toBe("first");
  Object.assign(
    settings,
    businessLogoPatch(settings, [legacy, later, pinned], {
      assetId: "second",
      alt: "My logo",
      fit: "cover",
    }),
  );
  expect(read(legacy.id)).toBe("");
  expect(read(later.id)).toBe("first");
  expect(read()).toBe("second");
  expect(settings.savedLabelBusinessLogos).not.toHaveProperty(pinned.id);
  Object.assign(
    settings,
    businessLogoPatch(settings, [legacy, later, pinned], {
      assetId: "",
      alt: "",
      fit: "cover",
    }),
  );
  expect(read(later.id)).toBe("first");
  expect(read()).toBe("");
  expect(pinned.elements[0].assetId).toBe("first");
  expect(snapshot.values["business.logo"]).toBe("");
});
