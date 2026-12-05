// Handmatige items zijn een overbrugging: hun officiële bron wordt bij elke verversing automatisch
// nagekeken, en een gewijzigd of verdwenen item gaat van de site en wordt gemeld.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { datePhrase, judgePage, manualCheckTargets, nextEntry, validateManualCheck } from "../lib/manual-check.mjs";
import { loadAgendaFeed, loadHandAgendaItems, loadRefreshEngine } from "../scripts/agenda-source.mjs";
import { buildFeed, readSources } from "../scripts/build-sources.mjs";
import { run } from "../scripts/check-manual-sources.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("controlewoorden: de datum zoals op een pagina, plus de woorden van de bron", () => {
  assert.equal(datePhrase("2026-10-10"), "10 oktober");
  assert.equal(datePhrase("2026-03-01"), "1 maart");
  const sources = {
    a: { url: "https://www.antwerpen.be/info/x/y", check: { mustContain: ["buurtfeest"] } },
    b: { url: "https://www.antwerpen.be/publiekeruimte", check: false },
    c: { url: "http://onveilig.example/" },
  };
  const targets = manualCheckTargets([
    { id: "feest-2026-10-10", sourceId: "a", date: "2026-10-10" },
    { id: "bevraging-2026-10-05", sourceId: "b", date: "2026-10-05" },
    { id: "onveilig-2026-10-05", sourceId: "c", date: "2026-10-05" },
    { id: "feed-1", sourceId: "a", date: "2026-10-11", feed: true },
  ], sources);
  assert.deepEqual(targets.map((t) => [t.sourceId, t.phrases, t.items]), [
    ["a", ["10 oktober", "buurtfeest"], ["feest-2026-10-10"]],
    ["b", [], ["bevraging-2026-10-05"]],
  ]);
});

test("oordeel: ok, gewijzigd, weg, onbereikbaar, niet controleerbaar", () => {
  const html = "<h1>Gratis buurtfeest</h1><p>Op 10&nbsp;oktober 2026 om 14 uur.</p><script>var x='nee'</script>";
  assert.deepEqual(judgePage({ httpStatus: 200, html, phrases: ["10 oktober", "Buurtfeest"] }), { status: "ok", missing: [] });
  assert.deepEqual(judgePage({ httpStatus: 200, html, phrases: ["11 oktober", "buurtfeest"] }), { status: "gewijzigd", missing: ["11 oktober"] });
  assert.equal(judgePage({ httpStatus: 404, html: "", phrases: ["10 oktober"] }).status, "weg");
  assert.equal(judgePage({ httpStatus: 410, html: "", phrases: [] }).status, "weg");
  assert.equal(judgePage({ httpStatus: 503, html: "", phrases: ["10 oktober"] }).status, "onbereikbaar");
  assert.equal(judgePage({ httpStatus: null, html: "", phrases: ["10 oktober"] }).status, "onbereikbaar");
  assert.equal(judgePage({ httpStatus: 200, html, phrases: [] }).status, "niet_controleerbaar");
  assert.equal(judgePage({ httpStatus: 200, html, phrases: ["var x"] }).status, "gewijzigd", "scripts tellen niet");
});

test("sinds wanneer: blijft staan zolang de status gelijk blijft, ok wist het", () => {
  const target = { sourceId: "a", url: "https://www.antwerpen.be/info/x/y", items: ["feest-2026-10-10"] };
  const first = nextEntry(null, target, { status: "gewijzigd", missing: ["10 oktober"], httpStatus: 200 }, "2026-10-05T05:20:00Z");
  assert.equal(first.since, "2026-10-05T05:20:00Z");
  const second = nextEntry(first, target, { status: "gewijzigd", missing: ["10 oktober"], httpStatus: 200 }, "2026-10-06T05:20:00Z");
  assert.equal(second.since, "2026-10-05T05:20:00Z");
  assert.equal(nextEntry(second, target, { status: "ok", missing: [], httpStatus: 200 }, "2026-10-07T05:20:00Z").since, null);
  assert.deepEqual(validateManualCheck({ schemaVersion: 1, checkedAt: "2026-10-05T05:20:00Z", sources: [first, second] }), []);
  assert.ok(validateManualCheck({ schemaVersion: 1, checkedAt: "x", sources: [{ ...first, url: "https://a.be/?x=1", contact: "a@b.be" }] }).length >= 3);
});

// Alleen wat run(), readSources() en loadRefreshEngine() onder rootDir lezen of schrijven (ongeveer 2 MB).
// Voorheen ging heel site/, scripts/ en lib/ mee (ongeveer 32 MB per map) en bleef de map staan: na een dag
// toetsen stonden er honderden in /tmp en liep de schijf vol. De map verdwijnt nu na de toets, ook bij een fout.
const TEMP_ROOT_FILES = ["site/agenda.js", "site/agenda-refresh.js", "site/agenda-feed.js", "site/sources"];

// De handmatige items zoals ze in site/agenda.js staan, zonder dat een feed-item er een vervangt. Welke de
// verversing laat vervangen (`supersedes` in site/agenda-feed.js), verandert met de data van die dag; een toets die
// daarop leunt, breekt de verversing (04-12-2026: Bando en Wintermarkt kwamen ook uit een feed, de controle sloeg ze
// terecht over, en `npm run check` na de verversing faalde). Wat vervangen doet, toetst een eigen toets hieronder.
function zetVervangen(root, supersedes) {
  const feed = loadAgendaFeed(root);
  feed.supersedes = supersedes;
  fs.writeFileSync(path.join(root, "site", "agenda-feed.js"), `window.PUBLIC_AGENDA_FEED = ${JSON.stringify(feed)};\n`);
}

function tempRoot(t, { supersedes = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "manual-check-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const file of TEMP_ROOT_FILES) fs.cpSync(path.join(rootDir, file), path.join(root, file), { recursive: true });
  zetVervangen(root, supersedes);
  return root;
}

// Een nagemaakte site: per bron de pagina zoals ze er staat. `asked` krijgt elke opgevraagde url.
function nepSite(asked) {
  return async (url) => {
    asked.push(String(url));
    if (String(url).includes("publiekeruimte")) return { status: 302, headers: { get: () => "https://www.antwerpen.be/nl/overzicht/district-antwerpen-1/openbare-werken" }, text: async () => "" };
    if (String(url).includes("maandvandevoetganger.be")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Wandelen met woorden – Poëtische Rimpelingen</h1><p>10 oktober om 14 uur</p>" };
    if (String(url).includes("gaston")) return { status: 200, headers: { get: () => null }, text: async () => "<p>Op 10 oktober 2026: officiële inhuldiging en gratis buurtfeest.</p>" };
    if (String(url).includes("preview-s-w-2")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Preview – S &amp; W &amp; ... 2</h1><p>Kom naar de preview tijdens Muhka Laat. Datum donderdag 26 november 2026</p>" };
    // Zoals de pagina het schrijft: "27 nov 2026 - 10 jan 2027" bovenaan, de volle datums in de praktische info.
    if (String(url).includes("inbox-s-w-2")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>S &amp; W &amp; &#8230; 2</h1><p>27 nov 2026 - 10 jan 2027</p><p>Datum 27 november 2026 t.e.m. 10 januari 2027</p>" };
    if (String(url).includes("oudebadhuis")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Kopcert XL: Bando | Het Oude Badhuis</h1><p>Op vrijdag 4 december 2026, 20:00 uur</p>" };
    if (String(url).includes("wintermagie")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Wintermagie</h1><p>Op vrijdag 11 december 2026 van 19 tot en met 21 uur</p><p>Tampicopark</p>" };
    if (String(url).includes("wintermarkt")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Wintermarkt | BLOC 2030</h1><p>Op dinsdag 15 december 2026 van 14 tot en met 20 uur</p>" };
    // De pagina's van district Antwerpen (5-12-2026), zoals ze de datum en de kernwoorden schrijven.
    if (String(url).includes("veldrijden")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Initiaties op het parcours van de WB veldrijden op Linkeroever</h1><p>Kom op woensdag 16 december naar Linkeroever.</p><p>Gratis, inschrijven verplicht via deze link</p>" };
    if (String(url).includes("vliegend-college")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Vliegend College komt naar de wijken</h1><p>dinsdag 26 januari 20 - 22 uur Zaal Dens Historisch centrum</p>" };
    if (String(url).includes("carnavalpret")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Carnavalpret tijdens de krokusvakantie</h1><p>donderdag 11 februari in het Kielpark</p>" };
    if (String(url).includes("gezond-ouder-worden")) return { status: 200, headers: { get: () => null }, text: async () => "<h1>Gezond ouder worden begint bij goed eten</h1><p>dinsdag 23 februari, om 13.30 uur</p><p>Het Stadsmagazijn</p>" };
    return { status: 200, headers: { get: () => null }, text: async () => "<p>Openbare werken</p>" };
  };
}

const ALLE_HANDMATIGE_BRONNEN = {
  "poetische-rimpelingen-regatta": "ok",
  "city-gaston-buurtfeest": "ok",
  "muhka-preview-s-w-2": "ok",
  "muhka-inbox-s-w-2": "ok",
  "oudebadhuis-kopcert-bando": "ok",
  "bloc2030-wintermagie": "ok",
  "bloc2030-wintermarkt": "ok",
  "district-initiatie-veldrijden-2026": "ok",
  // De districtskalender schrijft "20/12": de datum is niet woordelijk na te kijken (check: false).
  "district-kalender-winter-2026": "niet_controleerbaar",
  "district-vliegend-college-2027": "ok",
  "district-carnaval-krokusvakantie-2027": "ok",
  "district-lezing-gezond-ouder-worden-2027": "ok",
  "publiekeruimte-schoolstraat-vanhoenacker": "niet_controleerbaar",
};

test("het script kijkt elke zichtbare handmatige bron na, volgt een doorverwijzing en raakt nooit de rest", async (t) => {
  const root = tempRoot(t);
  const asked = [];
  const doc = await run({ rootDir: root, fetch: nepSite(asked), clock: () => new Date("2026-10-06T03:20:00Z"), log: () => {}, sleep: async () => {} });
  const byId = Object.fromEntries(doc.sources.map((entry) => [entry.sourceId, entry.status]));
  assert.deepEqual(byId, ALLE_HANDMATIGE_BRONNEN);
  assert.ok(asked.some((url) => url.endsWith("/openbare-werken")), "doorverwijzing gevolgd");
  const written = JSON.parse(fs.readFileSync(path.join(root, "site", "sources", "manual-check.json"), "utf8"));
  assert.deepEqual(validateManualCheck(written), []);
});

test("een handmatig item dat een feed-item vervangt, kijkt het script niet meer na; de rest wel", async (t) => {
  // Zo ging het op 04-12-2026: de feed bracht Bando en Wintermarkt zelf, de controle sloeg die twee over.
  const { publicItems } = loadRefreshEngine(rootDir).reconcileAgendaItems(loadHandAgendaItems(rootDir), "2026-10-06", { ignoreManualCheck: true });
  const vervangen = publicItems
    .filter((item) => ["oudebadhuis-kopcert-bando", "bloc2030-wintermarkt"].includes(item.sourceId))
    .map((item) => item.id);
  assert.equal(vervangen.length, 2);
  const root = tempRoot(t, { supersedes: vervangen });
  const doc = await run({ rootDir: root, fetch: nepSite([]), clock: () => new Date("2026-10-06T03:20:00Z"), log: () => {}, sleep: async () => {} });
  const byId = Object.fromEntries(doc.sources.map((entry) => [entry.sourceId, entry.status]));
  const { "oudebadhuis-kopcert-bando": _bando, "bloc2030-wintermarkt": _markt, ...rest } = ALLE_HANDMATIGE_BRONNEN;
  assert.deepEqual(byId, rest);
});

test("een weigering aan de rand van de site is onbereikbaar, met httpStatus 403", async (t) => {
  const root = tempRoot(t);
  const akamai = "<HTML><HEAD><TITLE>Access Denied</TITLE></HEAD><BODY><H1>Access Denied</H1>Reference&#32;&#35;18&#46;0000aaaa<P>https&#58;&#47;&#47;errors&#46;edgesuite&#46;net&#47;18</P></BODY></HTML>";
  const fetch = async (url) => (String(url).includes("gaston")
    ? new Response(akamai, { status: 403, headers: { "content-type": "text/html" } })
    : { status: 200, headers: { get: () => null }, text: async () => "<p>Openbare werken</p>" });
  const doc = await run({ rootDir: root, fetch, clock: () => new Date("2026-10-06T03:20:00Z"), log: () => {}, sleep: async () => {} });
  const gaston = doc.sources.find((entry) => entry.sourceId === "city-gaston-buurtfeest");
  assert.deepEqual([gaston.status, gaston.httpStatus], ["onbereikbaar", 403]);
});

test("gewijzigd of weg haalt het handmatige item van de site; onbereikbaar niet", (t) => {
  const items = loadHandAgendaItems(rootDir);
  const feest = items.find((item) => item.id === "buurtfeest-gaston-burssenslaan-hanegraefstraat-2026-10-10");
  assert.ok(feest);
  const engineWith = (status) => {
    const root = tempRoot(t);
    const file = path.join(root, "site", "sources", "manual-check.json");
    fs.writeFileSync(file, JSON.stringify({ schemaVersion: 1, checkedAt: "2026-10-06T03:20:00Z", sources: [
      { sourceId: "city-gaston-buurtfeest", url: "https://www.antwerpen.be/info/6149b6f0305f459e313c07cc/voorontwerp-heraanleg-gaston-burssenslaan", status, httpStatus: status === "weg" ? 404 : 200, missing: [], items: [feest.id], since: "2026-10-06T03:20:00Z" },
    ] }));
    const sources = readSources(root);
    const { feed } = buildFeed(sources, []);
    fs.writeFileSync(path.join(root, "site", "agenda-feed.js"), `window.PUBLIC_AGENDA_FEED = ${JSON.stringify(feed)};\n`);
    return loadRefreshEngine(root);
  };
  for (const [status, visible, reason] of [["ok", 1, null], ["onbereikbaar", 1, null], ["gewijzigd", 0, "manual_source_changed"], ["weg", 0, "manual_source_gone"]]) {
    const engine = engineWith(status);
    const result = engine.reconcileAgendaItems([feest], "2026-10-06");
    assert.equal(result.publicItems.length, visible, status);
    assert.equal(result.auditItems[0].reviewReason, reason, status);
    assert.equal(result.auditItems[0].manualCheckStatus, status);
    // Het script zelf kijkt zonder de vorige uitkomst, zodat een herstelde pagina het item terugbrengt.
    assert.equal(engine.reconcileAgendaItems([feest], "2026-10-06", { ignoreManualCheck: true }).publicItems.length, 1, status);
  }
});
