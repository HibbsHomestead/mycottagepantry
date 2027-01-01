import { useEffect, useState } from "react";
import type { Workspace } from "@/lib/domain";

type Preview = {
  id: string;
  data: {
    name: string;
    purchaseQuantity: number;
    purchaseUnit: string;
    packagePrice: number;
  };
};
type Status = {
  eligible: boolean;
  connected: boolean;
  previews: Preview[];
  businessName: string;
  message?: string;
  consent?: { clientOrigin: string };
  expired?: boolean;
};

export function RemoteAssistantConnection({
  requestId,
  scope,
  onWorkspace,
}: {
  requestId: string;
  scope: string;
  onWorkspace: (workspace: Workspace) => void;
}) {
  const endpoint =
    "/api/workspace?assistantConnection=1&request=" +
    encodeURIComponent(requestId);
  const [status, setStatus] = useState<Status>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [serverUrl, setServerUrl] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setServerUrl(window.location.origin + "/mcp");
    setStatus(undefined);
    setMessage("");
    fetch(endpoint, {
      signal: controller.signal,
      headers: { "X-Workspace-Editor-Scope": scope },
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok)
          throw new Error(
            result.error || "Assistant settings are unavailable.",
          );
        setStatus(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setMessage(error.message);
      });
    return () => controller.abort();
  }, [endpoint, scope, revision]);

  async function act(action: string, id?: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Workspace-Editor-Scope": scope,
        },
        body: JSON.stringify({ action, id }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error || "Could not complete the assistant request.",
        );
      if (result.redirect) {
        window.location.replace(result.redirect);
        return;
      }
      if (result.workspace) onWorkspace(result.workspace);
      setStatus(
        (previous) =>
          previous && {
            ...previous,
            connected: action === "disconnect" ? false : previous.connected,
            previews:
              action === "disconnect"
                ? []
                : previous.previews.filter((p) => p.id !== id),
          },
      );
      setMessage(
        action === "disconnect"
          ? "Assistant access revoked for this Oven."
          : "Ingredient and initial purchase saved.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not complete the assistant request.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="integration-row"
      aria-labelledby="remote-assistant-title"
    >
      <div>
        <h3 id="remote-assistant-title">AI assistant connection</h3>
        {!status && !message && <p role="status">Checking assistant access…</p>}
        {status?.message && <p>{status.message}</p>}
        {status?.expired && (
          <p>Start a new connection request from your AI client.</p>
        )}
        {status?.consent && (
          <>
            <p>
              <strong>{status.consent.clientOrigin}</strong> requests access to{" "}
              <strong>{status.businessName}</strong>.
            </p>
            {status.eligible && (
              <>
                <p>
                  The client can read data available to your Oven role.
                  Ingredient proposals require confirmation here.
                </p>
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() => void act("allow")}
                >
                  Authorize this Oven
                </button>{" "}
              </>
            )}
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => void act("deny")}
            >
              {status.eligible ? "Decline" : "Return to AI client"}
            </button>
          </>
        )}
        {status?.eligible && !status.consent && (
          <>
            <p>
              Add this remote MCP URL in your Perplexity custom connector or
              ChatGPT custom app, then authorize your Oven.
            </p>
            <p>
              <code>{serverUrl}</code>
            </p>
            <p>
              ChatGPT custom MCP requires a Business, Enterprise, or Edu plan on
              the web and workspace permission to add custom apps.
            </p>
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => setRevision((value) => value + 1)}
            >
              Refresh connections and previews
            </button>{" "}
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => void act("disconnect")}
            >
              Disconnect this Oven
            </button>
            <p>
              {status.connected
                ? "Assistant connected"
                : "No active assistant connection"}
            </p>
            {status.previews.length > 0 && <h4>Ingredient previews</h4>}
            {status.previews.map(({ id, data }) => (
              <div key={id}>
                <p>
                  <strong>{data.name}</strong> · {data.purchaseQuantity}{" "}
                  {data.purchaseUnit} ·{" "}
                  {new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: "USD",
                  }).format(data.packagePrice)}
                </p>
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() => void act("confirm", id)}
                >
                  Confirm ingredient and initial purchase
                </button>
              </div>
            ))}
          </>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </section>
  );
}
