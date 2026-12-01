"use client";

import { useRef, useState } from "react";
import type { Material } from "@/lib/types";
import { collectExport, copyText, flattenMaterials, downloadIndividualFiles } from "@/lib/material-export";
import { useDemo } from "./demo-provider";
import { useMaterialExport } from "./material-export-provider";
import { SketchIcon } from "./ui/sketch-icon";

export function MaterialDownloadAction({ courseId, item }: { courseId: string; item: Material }) {
  const { action, hydrated } = useMaterialExport();
  const { assignments, courses } = useDemo();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const running = useRef(false);
  const entries = flattenMaterials([item]).map((entry) => {
    if (entry.material.type !== "assignment" || entry.material.content !== undefined) return entry;
    const assignment = assignments.find((assignment) => assignment.courseId === courseId && (entry.material.sourceId ? assignment.id === entry.material.sourceId : assignment.title === entry.material.title));
    return assignment ? { ...entry, material: { ...entry.material, content: assignment.description } } : entry;
  });

  async function run(mode: "download" | "copy") {
    if (running.current) return;
    if (!entries.length) { setStatus("This folder is empty."); return; }
    running.current = true;
    setBusy(true);
    setStatus("");
    try {
      if (mode === "copy") {
        const course = courses.find((course) => course.id === courseId);
        if (!course) throw new Error("Course unavailable.");
        if (!navigator.clipboard) throw new Error("Clipboard access is unavailable.");
        const result = copyText(course, entries);
        if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
          await navigator.clipboard.write([new ClipboardItem({ "text/plain": result.then(({ text }) => new Blob([text], { type: "text/plain" })) })]);
        } else {
          await navigator.clipboard.writeText((await result).text);
        }
        const { unavailable } = await result;
        setStatus(unavailable ? `Copied available text and titles. ${unavailable} materials have no readable content; attachments were not copied.` : `Copied ${entries.length} ${entries.length === 1 ? "material" : "materials"} as text.`);
      } else {
        const { files, failures } = await collectExport(entries, false);
        if (files.length) await downloadIndividualFiles(files);
        const message = !files.length ? "No files downloaded."
          : `Requested ${files.length} ${files.length === 1 ? "download" : "downloads"}.${files.length > 1 ? " Allow multiple downloads if your browser asks." : ""}`;
        const problems = failures.length ? ` Unavailable: ${failures.map((failure) => `${failure.title} (${failure.error})`).join("; ")}.` : "";
        setStatus(message + problems);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Export failed. Please try again.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return <div className="material-download-action">
    <div className="material-download-buttons">
      <button type="button" className="button ghost material-download-button" disabled={!hydrated || busy} title={item.type === "folder" ? "Download folder" : "Download material"} aria-label={`Download ${item.type === "folder" ? "folder" : "material"}: ${item.title}`} onClick={() => run("download")}>
        <SketchIcon name="download" size={15} /><span>{busy ? "Preparing…" : item.type === "folder" ? "Download folder" : "Download"}</span>
      </button>
      {action === "copy" && <button type="button" className="button ghost material-download-button" disabled={!hydrated || busy} aria-label={`Copy material text: ${item.title}`} onClick={() => run("copy")}><SketchIcon name="clipboard" size={15} /><span>Copy</span></button>}
    </div>
    <p className="material-export-status" role="status" aria-live="polite">{status}</p>
  </div>;
}
