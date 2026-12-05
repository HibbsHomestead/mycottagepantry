import sharp from "sharp";
import {
  businessLogoMaxBytes,
  businessLogoTypes,
} from "../../src/lib/business-logo";

export async function normalizeBusinessLogo(bytes: Uint8Array, type: string) {
  if (!bytes.length || bytes.length > businessLogoMaxBytes)
    throw new Error("Choose a logo up to 5 MB.");
  try {
    if (!businessLogoTypes.includes(type)) throw new Error();
    const image = sharp(bytes, {
      limitInputPixels: 40_000_000,
      failOn: "warning",
    });
    const metadata = await image.metadata();
    const format = metadata.format;
    if (
      !format ||
      !["png", "jpeg", "webp"].includes(format) ||
      `image/${format}` !== type ||
      (metadata.pages || 1) !== 1
    )
      throw new Error();
    return new Uint8Array(await image.rotate().toFormat(format).toBuffer());
  } catch {
    throw new Error(
      "Choose a valid, static PNG, JPG, or WebP up to 40 megapixels. SVG is not supported.",
    );
  }
}
