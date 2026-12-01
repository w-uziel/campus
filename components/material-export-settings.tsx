"use client";

import { useMaterialExport } from "./material-export-provider";
import { SketchIcon } from "./ui/sketch-icon";

export function MaterialExportSettings() {
  const { action, hydrated, setAction } = useMaterialExport();
  return <section className="content-card settings-card">
    <div className="settings-icon"><SketchIcon name="file" size={21} /></div>
    <div><h3>Course materials</h3><p id="material-action-description">{action === "copy" ? "Show Copy beside each material and folder, alongside Download. Copy includes available text and links; attachments use Download." : "Download buttons appear beside every material and folder. Folder downloads include all nested materials as separate files; missing sources are reported."}</p></div>
    <div className="segmented material-action-options" role="group" aria-label="Material row actions" aria-describedby="material-action-description">
      <button type="button" disabled={!hydrated} className={action === "download" ? "active" : ""} aria-pressed={action === "download"} onClick={() => setAction("download")}>Download only</button>
      <button type="button" disabled={!hydrated} className={action === "copy" ? "active" : ""} aria-pressed={action === "copy"} onClick={() => setAction("copy")}>Download + Copy</button>
    </div>
  </section>;
}
