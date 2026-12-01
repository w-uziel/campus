import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function loadExport(fetch = async () => new Response(new Uint8Array([37, 80, 68, 70]), { headers: { "content-type": "application/pdf" } })) {
  const exports = {};
  const downloads = [];
  class DownloadURL extends URL {
    static createObjectURL(blob) { downloads.push({ blob }); return `blob:test-${downloads.length}`; }
    static revokeObjectURL() {}
  }
  vm.runInNewContext(ts.transpileModule(fs.readFileSync("lib/material-export.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, {
    exports, TextEncoder, TextDecoder, Uint8Array, URL: DownloadURL, AbortSignal, Blob, fetch,
    window: { location: { origin: "https://schoolview.test" }, setTimeout: (callback, delay) => { if (delay === 250) callback(); } },
    document: { body: { append() {} }, createElement: () => ({ click() { downloads.at(-1).name = this.download; }, remove() {} }) },
  });
  return { ...exports, downloads };
}

const folder = { id: "folder", title: "Unit 3", type: "folder", children: [
  { id: "page", type: "page", title: "Overview", content: "Respiration notes" },
  { id: "nested", title: "Lab", type: "folder", children: [
    { id: "file", type: "file", title: "Data.pdf", url: "/data.pdf" },
    { id: "assignment", type: "assignment", title: "Report", content: "Submit the lab report" },
  ] },
  { id: "missing", type: "file", title: "Missing.pdf" },
] };

test("folder download includes nested content and binary attachments and reports unavailable files", async () => {
  const api = loadExport();
  const result = await api.collectExport(api.flattenMaterials([folder]), false);
  assert.deepEqual(Array.from(result.files, (file) => file.path), ["Overview.txt", "Data.pdf", "Report.txt"]);
  assert.deepEqual(Array.from(result.files[1].data), [37, 80, 68, 70]);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].id, "missing");
  await api.downloadIndividualFiles(result.files);
  assert.deepEqual(api.downloads.map((file) => file.name), ["Overview.txt", "Data.pdf", "Report.txt"]);
  assert.match(await api.downloads[2].blob.text(), /Submit the lab report/);
});

test("single material downloads exclude neighboring items", async () => {
  const api = loadExport();
  const { files, failures } = await api.collectExport(api.flattenMaterials([folder.children[0]]), false);
  assert.equal(files.length, 1);
  assert.equal(failures.length, 0);
  assert.equal(files[0].path, "Overview.txt");
  assert.match(new TextDecoder().decode(files[0].data), /Respiration notes/);
});

test("a sign-in page is reported instead of being saved as a PDF", async () => {
  const api = loadExport(async () => new Response("<html>Sign in</html>", { headers: { "content-type": "text/html" } }));
  const { files, failures } = await api.collectExport(api.flattenMaterials([folder.children[1]]));
  assert.equal(files.length, 1); // The assignment text remains available.
  assert.equal(failures.length, 1);
  assert.match(failures[0].error, /web page instead of a file/);
});
