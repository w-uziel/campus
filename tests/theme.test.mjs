import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const theme = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync("lib/theme.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: theme });

function initialize(saved = {}, { systemDark = true, storageBlocked = false, removalBlocked = false } = {}) {
  const storage = { ...saved };
  const root = { dataset: {}, style: {} };
  let themeColor;
  vm.runInNewContext(theme.THEME_INIT_SCRIPT, {
    localStorage: {
      getItem(key) { if (storageBlocked) throw new Error("blocked"); return storage[key] ?? null; },
      removeItem(key) { if (removalBlocked) throw new Error("read-only"); delete storage[key]; },
    },
    window: { matchMedia: () => ({ matches: systemDark }) },
    document: { documentElement: root, querySelector: () => ({ setAttribute: (_, value) => { themeColor = value; } }) },
  });
  return { root, themeColor, storage };
}

test("saved Digital selections migrate to Sketch without changing other saved data", () => {
  for (const color of ["light", "dark"]) for (const coolness of ["alive", "muted", "dead"]) {
    const saved = {
      [theme.VISUAL_STYLE_STORAGE_KEY]: "digital",
      [theme.THEME_STORAGE_KEY]: color,
      [theme.COOLNESS_STORAGE_KEY]: coolness,
      "campus-task-planning-v1": "personal tasks remain intact",
    };
    const { root, themeColor, storage } = initialize(saved);
    assert.equal(root.dataset.style, "sketch");
    assert.equal(root.dataset.theme, color);
    assert.equal(root.dataset.coolness, coolness);
    assert.equal(root.style.colorScheme, color);
    assert.equal(themeColor, theme.THEME_COLORS.sketch[color]);
    const expected = { ...saved };
    delete expected[theme.VISUAL_STYLE_STORAGE_KEY];
    assert.deepEqual(storage, expected);
  }
  assert.equal(theme.isVisualStyle("digital"), false);
});

test("both remaining styles retain independent color and motion settings", () => {
  for (const style of ["sketch", "professional"]) for (const color of ["light", "dark"]) for (const coolness of ["alive", "muted", "dead"]) {
    const saved = {
      [theme.VISUAL_STYLE_STORAGE_KEY]: style,
      [theme.THEME_STORAGE_KEY]: color,
      [theme.COOLNESS_STORAGE_KEY]: coolness,
    };
    const { root, themeColor, storage } = initialize(saved);
    assert.equal(theme.isVisualStyle(style), true);
    assert.equal(root.dataset.style, style);
    assert.equal(root.dataset.theme, color);
    assert.equal(root.dataset.coolness, coolness);
    assert.equal(themeColor, theme.THEME_COLORS[style][color]);
    assert.deepEqual(storage, saved);
  }
});

test("failed migration writes still render Sketch and preserve readable preferences", () => {
  const { root } = initialize({
    [theme.VISUAL_STYLE_STORAGE_KEY]: "digital",
    [theme.THEME_STORAGE_KEY]: "light",
    [theme.COOLNESS_STORAGE_KEY]: "dead",
  }, { removalBlocked: true });
  assert.equal(root.dataset.style, "sketch");
  assert.equal(root.dataset.theme, "light");
  assert.equal(root.dataset.coolness, "dead");
});

test("invalid or unavailable storage uses Sketch/system/Alive defaults", () => {
  for (const storageBlocked of [false, true]) for (const systemDark of [false, true]) {
    const { root } = initialize({
      [theme.VISUAL_STYLE_STORAGE_KEY]: "invalid",
      [theme.THEME_STORAGE_KEY]: "invalid",
      [theme.COOLNESS_STORAGE_KEY]: "invalid",
    }, { storageBlocked, systemDark });
    assert.equal(root.dataset.style, "sketch");
    assert.equal(root.dataset.theme, systemDark ? "dark" : "light");
    assert.equal(root.dataset.coolness, "alive");
  }
});
