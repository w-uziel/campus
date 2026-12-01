import type { Course, Material } from "./types";

export type MaterialEntry = { material: Material; folders: string[] };
export type ExportFile = { path: string; data: Uint8Array };
const encoder = new TextEncoder();

export function flattenMaterials(items: Material[], folders: string[] = []): MaterialEntry[] {
  return items.flatMap((material) => material.type === "folder"
    ? flattenMaterials(material.children ?? [], [...folders, material.title])
    : [{ material, folders }]);
}

export function safeName(name: string) {
  return name.normalize("NFC").replace(/[\u0000-\u001f/\\:*?"<>|]/g, "_").replace(/^\.+|[. ]+$/g, "").slice(0, 160) || "Untitled";
}

function materialUrl(value?: string) {
  if (!value) return null;
  const url = new URL(value, window.location.origin);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Unsupported material URL.");
  return url.href;
}

async function fileBytes(material: Material) {
  const url = materialUrl(material.url);
  if (!url) throw new Error("The course has no source file for this material.");
  const response = await fetch(url, { credentials: "same-origin", signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Source returned HTTP ${response.status}.`);
  // Login pages must never masquerade as a downloaded PDF or other attachment.
  if (response.headers.get("content-type")?.includes("text/html") && material.mimeType !== "text/html") {
    throw new Error("Source returned a web page instead of a file. Sign in to the source and try again.");
  }
  return new Uint8Array(await response.arrayBuffer());
}

export async function copyText(course: Course, entries: MaterialEntry[]) {
  const sections: string[] = [`# ${course.name} — course materials`];
  let unavailable = 0;
  for (const { material, folders } of entries) {
    const heading = `## ${[...folders, material.title].join(" / ")}`;
    let content = material.clipboardText ?? material.content;
    let note = "";
    try {
      const url = materialUrl(material.url);
      if (content === undefined && material.type === "file" && (material.mimeType?.startsWith("text/") || /\.(txt|md|csv|json)$/i.test(material.fileName ?? material.title))) {
        content = new TextDecoder().decode(await fileBytes(material));
      }
      if (url) {
        note = `Source: ${url}`;
        if (material.type === "link" && content === undefined) content = url;
      }
    } catch (error) {
      note = error instanceof Error ? error.message : "Source unavailable.";
    }
    if (content === undefined) {
      unavailable++;
      note += `${note ? "\n" : ""}${material.type === "file" && material.url ? "File attachment is not included in the clipboard. Download it to upload to your LLM." : "Content is unavailable in this prototype; only the material title is included."}`;
    }
    sections.push([heading, content, note].filter((value) => value !== undefined && value !== "").join("\n\n"));
  }
  return { text: sections.join("\n\n"), unavailable };
}

export async function collectExport(entries: MaterialEntry[], preserveFolders = true) {
  const files: ExportFile[] = [];
  const used = new Set<string>();
  const report: { id: string; title: string; path?: string; error?: string }[] = [];
  function add(folders: string[], name: string, data: Uint8Array) {
    const base = [...(preserveFolders ? folders.map(safeName) : []), safeName(name)].join("/");
    let path = base;
    for (let index = 2; used.has(path.toLowerCase()); index++) {
      const dot = base.lastIndexOf(".");
      path = dot > base.lastIndexOf("/") ? `${base.slice(0, dot)} (${index})${base.slice(dot)}` : `${base} (${index})`;
    }
    used.add(path.toLowerCase());
    files.push({ path, data });
    return path;
  }
  for (const { material, folders } of entries) {
    try {
      let data: Uint8Array;
      let name: string;
      if (material.type === "file") {
        data = await fileBytes(material);
        name = material.fileName ?? material.title;
      } else if (material.type === "link") {
        const url = materialUrl(material.url);
        if (!url) throw new Error("No source link is connected to this material.");
        data = encoder.encode(`[InternetShortcut]\r\nURL=${url}\r\n`);
        name = `${material.title}.url`;
      } else {
        if (material.content === undefined) throw new Error("No page content is connected to this material.");
        data = encoder.encode(`${material.title}\n\n${material.content}\n`);
        name = `${material.title}.txt`;
      }
      report.push({ id: material.id, title: material.title, path: add(folders, name, data) });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Source unavailable.";
      report.push({ id: material.id, title: material.title, error: message });
    }
  }
  return { files, failures: report.filter((item) => item.error) };
}

export async function downloadIndividualFiles(files: ExportFile[]) {
  for (const file of files) {
    const blob = new Blob([new Uint8Array(file.data)], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.path;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    // Space requests so browsers can process each separate download.
    await new Promise<void>((resolve) => window.setTimeout(resolve, 250));
  }
}
