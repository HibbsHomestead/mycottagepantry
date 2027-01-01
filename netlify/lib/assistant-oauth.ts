import { createHash, randomBytes } from "node:crypto";

export const randomCredential = () => randomBytes(32).toString("base64url");
export const credentialHash = (value: string) =>
  createHash("sha256").update(value).digest("base64url");
export const pkceChallenge = /^[A-Za-z0-9_-]{43}$/;
export const pkceVerifier = /^[A-Za-z0-9._~-]{43,128}$/;
export const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const consentPath = (id: string) =>
  "/oven#Settings/Integrations?assistant=" + id;
export const privateHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};
export const assistantJson = (
  data: unknown,
  status = 200,
  extra: HeadersInit = {},
) => Response.json(data, { status, headers: { ...privateHeaders, ...extra } });

export function redirectLocation(
  uri: string,
  values: Record<string, string | null>,
) {
  const target = new URL(uri);
  for (const [key, value] of Object.entries(values))
    if (value !== null) target.searchParams.set(key, value);
  return target.href;
}

export function validAssistantRedirect(uri: unknown): uri is string {
  if (typeof uri !== "string" || uri.length > 2048 || /[\\#\s]/.test(uri))
    return false;
  try {
    const url = new URL(uri);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.hostname.includes(".") &&
      !["code", "error", "state"].some((key) => url.searchParams.has(key))
    );
  } catch {
    return false;
  }
}
