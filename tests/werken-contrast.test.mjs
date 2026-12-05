// Werkenblokken op de startpagina (site/works-live.css): genoeg contrast in licht en donker.
// AccessGuard-nazicht van 05-12-2026 (axe-core): wit op #e98217 haalde 2,7:1, en in donker stond lichte tekst op de
// lichte achtergrond #fff9f1 (84 keer te weinig contrast). Nu een donkerder oranje en een eigen donkere stand.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../site/works-live.css", import.meta.url), "utf8");

const lum = (hex) => {
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

test("het label Werven: wit op oranje haalt minstens 4,5:1", () => {
  const kleur = css.match(/\.works-live-kicker\{[^}]*background:(#[0-9a-f]{6});color:#fff/i)?.[1];
  assert.ok(kleur, "achtergrond van .works-live-kicker niet gevonden");
  assert.ok(contrast("#ffffff", kleur) >= 4.5, `${kleur}: ${contrast("#ffffff", kleur).toFixed(2)}:1`);
});

test("donker: het werkenblok krijgt de donkere achtergrond van de site, ook met de knop Donker", () => {
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{\n:root:not\(\[data-theme="light"\]\) \.works-live\{background:var\(--pa-surface\)/);
  assert.match(css, /:root\[data-theme="dark"\] \.works-live\{background:var\(--pa-surface\)/);
  assert.match(css, /:root\[data-theme="dark"\] \.works-live-card\{background:var\(--pa-bg\)/);
  for (const fg of ["#ffb37a", "#ffc48f"]) assert.ok(contrast(fg, "#11151c") >= 4.5 && contrast(fg, "#1a2029") >= 4.5, fg);
});
