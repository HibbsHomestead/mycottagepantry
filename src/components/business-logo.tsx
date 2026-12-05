import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import type { Workspace } from "@/lib/domain";
import {
  businessInitials,
  businessLogoAltLimit,
  businessLogoAsset,
  businessLogoMaxBytes,
  businessLogoTypes,
} from "@/lib/business-logo";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

export function BusinessLogoBadge({
  name,
  src,
  alt,
  fit,
}: {
  name: string;
  src?: string;
  alt?: string;
  fit?: string;
}) {
  const [failed, setFailed] = useState<string>();
  return (
    <span className="workspace-avatar business-logo-badge">
      {src && failed !== src ? (
        <img
          src={src}
          alt={alt ?? ""}
          className={fit === "cover" ? "square-crop" : ""}
          onError={() => setFailed(src)}
        />
      ) : (
        <span aria-hidden="true">{businessInitials(name)}</span>
      )}
    </span>
  );
}

function uploadLogo(
  form: FormData,
  scope: string | undefined,
  onProgress: (value: number) => void,
): Promise<Workspace> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/workspace?upload=1&businessLogo=1");
    if (scope) request.setRequestHeader("X-Workspace-Editor-Scope", scope);
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress(Math.round((event.loaded / event.total) * 100));
    };
    const failed = () =>
      reject(new Error("Upload failed. Check your connection and retry."));
    request.onerror = request.ontimeout = failed;
    request.timeout = 60_000;
    request.onload = () =>
      request.status >= 200 &&
      request.status < 300 &&
      request.response?.workspace
        ? resolve(request.response.workspace)
        : reject(
            new Error(
              request.response?.error ||
                "Upload failed. Check the file and retry.",
            ),
          );
    request.send(form);
  });
}

export function BusinessLogoCard({
  workspace,
  canEdit,
  onWorkspace,
}: {
  workspace: Workspace;
  canEdit: boolean;
  onWorkspace: (workspace: Workspace) => void;
}) {
  const business = workspace.settings[0];
  const currentAsset = businessLogoAsset(workspace);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [altDraft, setAlt] = useState<string>();
  const [fitDraft, setFit] = useState<string>();
  const [chosenAssetId, setChosenAsset] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const heading = useId();
  const requirements = useId();
  const alt = altDraft ?? (business.logoAlt || "");
  const fit = fitDraft ?? (business.logoFit || "contain");
  const assetId = business.logoAssetId || "";
  const kitLogoIds = new Set(
    (workspace.brand_kits || []).flatMap((kit) => [
      kit.primaryLogoAssetId,
      kit.secondaryLogoAssetId,
      kit.markAssetId,
    ]),
  );
  const existingLogos = (workspace.graphic_assets || []).filter(
    (graphic) =>
      graphic.id !== assetId &&
      !graphic.mockup &&
      businessLogoTypes.includes(graphic.fileType) &&
      (graphic.category === "logo" || kitLogoIds.has(graphic.id)),
  );
  const asset =
    existingLogos.find((graphic) => graphic.id === chosenAssetId) ||
    currentAsset;
  const changed =
    !!file ||
    !!chosenAssetId ||
    (!!assetId &&
      (alt !== (business.logoAlt || "") ||
        fit !== (business.logoFit || "contain")));

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(files: FileList | null) {
    if (!canEdit || busy || !files?.length) return;
    const image = files[0];
    setStatus("");
    if (files.length !== 1 || !image) {
      setError("Choose one logo file.");
      return;
    }
    if (!businessLogoTypes.includes(image.type)) {
      setError("Choose a PNG, JPG, or WebP. SVG is not supported.");
      return;
    }
    if (!image.size || image.size > businessLogoMaxBytes) {
      setError("Choose a non-empty file up to 5 MB.");
      return;
    }
    setError("");
    setChosenAsset(undefined);
    setFile(image);
  }

  async function save(remove = false) {
    if (!canEdit || busy) return;
    setError("");
    setStatus("");
    setBusy(true);
    setProgress(undefined);
    try {
      let next: Workspace;
      if (file && !remove) {
        const form = new FormData();
        form.set("file", file);
        form.set("expectedAssetId", assetId);
        form.set("alt", alt);
        form.set("fit", fit);
        next = await uploadLogo(form, business.labelEditorScope, setProgress);
      } else {
        const response = await fetch("/api/workspace", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(business.labelEditorScope
              ? { "X-Workspace-Editor-Scope": business.labelEditorScope }
              : {}),
          },
          body: JSON.stringify({
            action: "businessLogo",
            table: "settings",
            data: {
              assetId: remove ? "" : chosenAssetId || assetId,
              expectedAssetId: assetId,
              alt,
              fit,
            },
          }),
        });
        const result = await response.json();
        if (!response.ok || !result.workspace)
          throw new Error(
            result.error || "Logo could not be saved. Try again.",
          );
        next = result.workspace;
      }
      onWorkspace(next);
      setFile(undefined);
      setPreview("");
      setAlt(undefined);
      setFit(undefined);
      setChosenAsset(undefined);
      setStatus(remove ? "Business logo removed." : "Business logo saved.");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Logo could not be saved. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel business-logo-card" aria-labelledby={heading}>
      <h3 id={heading}>Business logo</h3>
      <p>
        Shared by Settings, Brand Kit, and new logo insertions in Label Studio.
      </p>
      <div className="business-logo-preview">
        <BusinessLogoBadge
          name={business.name}
          src={
            (file && preview) ||
            (asset ? `${asset.fileUrl}&imageWidth=128` : undefined)
          }
          alt={alt.trim() || business.name}
          fit={fit}
        />
        <div>
          <strong>{business.name}</strong>
          <small>Sidebar preview · light background</small>
        </div>
      </div>
      {canEdit && (
        <>
          <div
            className="business-logo-drop"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              choose(event.dataTransfer.files);
            }}
          >
            <input
              ref={picker}
              type="file"
              hidden
              accept={businessLogoTypes.join(",")}
              onChange={(event) => {
                choose(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
            />
            <button
              type="button"
              className="btn secondary"
              aria-describedby={requirements}
              disabled={busy}
              onClick={() => picker.current?.click()}
            >
              <ImagePlus size={17} aria-hidden="true" />{" "}
              {assetId || file ? "Replace logo" : "Upload logo"}
            </button>
            <p id={requirements}>
              Drop a PNG, JPG, or WebP here, up to 5 MB and 40 megapixels. SVG
              is not accepted. For a square logo, start with 800 × 800 px; use a
              transparent PNG or WebP for an irregular shape.
            </p>
            {file && (
              <p>
                Selected: {file.name}{" "}
                <button
                  type="button"
                  className="text-button"
                  disabled={busy}
                  onClick={() => {
                    setFile(undefined);
                    setPreview("");
                    setError("");
                  }}
                >
                  Discard file
                </button>
              </p>
            )}
          </div>
          {!!existingLogos.length && (
            <div className="business-logo-fields">
              <label>
                Use existing logo artwork
                <select
                  value={chosenAssetId || ""}
                  disabled={busy}
                  onChange={(event) => {
                    setChosenAsset(event.target.value || undefined);
                    setFile(undefined);
                    setPreview("");
                    setError("");
                    setStatus("");
                  }}
                >
                  <option value="">Choose an asset…</option>
                  {existingLogos.map((graphic) => (
                    <option key={graphic.id} value={graphic.id}>
                      {graphic.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {(file || asset) && (
            <div className="business-logo-fields">
              <label>
                Sidebar fit{" "}
                <select
                  value={fit}
                  disabled={busy}
                  onChange={(event) => setFit(event.target.value)}
                >
                  <option value="contain">Contain whole logo</option>
                  <option value="cover">Square crop (centered)</option>
                </select>
              </label>
              <label>
                Alt text{" "}
                <input
                  value={alt}
                  maxLength={businessLogoAltLimit}
                  placeholder={business.name}
                  disabled={busy}
                  onChange={(event) => setAlt(event.target.value)}
                />
              </label>
              <small>Leave alt text blank to use your business name.</small>
            </div>
          )}
          <p>
            Replacing or removing the default keeps saved labels and print
            snapshots intact. Draft designs with a linked logo may change;
            review them before printing.
          </p>
          <div className="business-logo-actions">
            <button
              type="button"
              className="btn"
              disabled={busy || !changed}
              onClick={() => void save()}
            >
              {busy
                ? "Saving logo…"
                : error && changed
                  ? "Retry save"
                  : "Save logo"}
            </button>
            {assetId && (
              <Dialog>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="btn secondary"
                    disabled={busy}
                  >
                    Remove logo
                  </button>
                </DialogTrigger>
                <DialogContent className="app-dialog">
                  <DialogTitle>Remove business logo?</DialogTitle>
                  <DialogDescription>
                    The sidebar returns to initials. Saved labels and print
                    snapshots keep their artwork.
                  </DialogDescription>
                  <div className="business-logo-actions">
                    <DialogClose asChild>
                      <button type="button" className="btn secondary">
                        Cancel
                      </button>
                    </DialogClose>
                    <DialogClose asChild>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void save(true)}
                      >
                        Confirm removal
                      </button>
                    </DialogClose>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </>
      )}
      {busy && file && (
        <progress
          aria-label="Uploading business logo"
          max={100}
          value={progress}
        />
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status">{status}</p>
    </section>
  );
}
