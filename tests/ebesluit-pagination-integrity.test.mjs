import test from "node:test";
import assert from "node:assert/strict";
import { EBESLUIT_PAGE_SIZE, searchKeyword, rowsFromSearch, resultCountFromSearch } from "../lib/ebesluit-discovery.mjs";

// Synthetische openbare zoekrijen: geen netwerk of persoonsgegevens nodig.
const row = (id) => `<a class="result-row" data-id="r-${id}" data-meeting-id="meeting-test" data-content-published="true"><p class="title">Markt ${id}</p></a>`;
const html = (total, ids) => `${total === null ? "" : `<span class="result-count">${total} resultaten gevonden</span>`}${ids.map(row).join("")}`;
async function search(pages, options = {}) {
  const seen = [];
  const fetchImpl = async (url) => {
    const requestUrl = new URL(String(url));
    assert.equal(requestUrl.origin, "https://ebesluit.antwerpen.be");
    assert.equal(requestUrl.pathname, "/zoeken");
    const page = Number(requestUrl.searchParams.get("page"));
    assert.ok(Number.isInteger(page) && page >= 0, "geldige paginanummering");
    seen.push(page);
    return new Response(pages(page), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
  };
  const result = await searchKeyword(fetchImpl, "markt", { start: "2026-10-01", end: "2026-10-31" }, {
    retryDelayMs: 0, sleepImpl: async () => {}, ...options,
  });
  return { ...result, seen };
}

test("synthetische bronpagina heeft twee leesbare unieke rijen en het juiste totaal", () => {
  const page = html(3, [1, 2]);
  assert.equal(resultCountFromSearch(page), 3);
  assert.deepEqual(rowsFromSearch(page).map((r) => [r.meetingId, r.id]), [["meeting-test", "r-1"], ["meeting-test", "r-2"]]);
  assert.equal(resultCountFromSearch(html(null, [1, 2])), null);
  assert.equal(resultCountFromSearch(html(0, [])), 0);
});

test("korte serverpagina met positief resterend totaal wordt verder opgehaald", async () => {
  const r = await search((page) => page === 0 ? html(3, [1, 2]) : html(3, [3]));
  assert.equal(r.coverage.complete, true);
  assert.equal(r.rows.length, 3);
  assert.deepEqual(r.seen, [0, 1]);
});

test("lege vervolgpagina met ontbrekende treffers is geen volledige zoekronde", async () => {
  const r = await search((page) => page === 0 ? html(3, [1, 2]) : html(3, []));
  assert.equal(r.coverage.complete, false);
  assert.equal(r.rows.length, 2);
  assert.deepEqual(r.seen, [0, 1, 0, 1], "bestaand maandpad controleert eenmalig hetzelfde venster");
});

test("positief totaal zonder leesbare resultaten blijft onvolledig", async () => {
  const r = await search(() => html(3, []));
  assert.equal(r.coverage.complete, false);
  assert.equal(r.rows.length, 0);
});

test("expliciet nul resultaten en een lege pagina zijn wel volledig", async () => {
  const r = await search(() => html(0, []));
  assert.equal(r.coverage.complete, true);
  assert.equal(r.rows.length, 0);
  assert.deepEqual(r.seen, [0]);
});

test("herhaalde volle pagina zonder teller eindigt begrensd en onvolledig", async () => {
  const ids = Array.from({ length: EBESLUIT_PAGE_SIZE }, (_, i) => i + 1);
  const r = await search(() => html(null, ids));
  assert.equal(r.coverage.complete, false);
  assert.equal(r.rows.length, EBESLUIT_PAGE_SIZE);
  assert.deepEqual(r.seen, [0, 1, 0, 1]);
});

test("gewone korte eindpagina zonder teller blijft geldig", async () => {
  const r = await search(() => html(null, [1, 2]));
  assert.equal(r.coverage.complete, true);
  assert.equal(r.rows.length, 2);
  assert.deepEqual(r.seen, [0]);
});

test("deeltelijk overlappende paginas tellen unieke besluiten en halen resterende op", async () => {
  const r = await search((page) => page === 0 ? html(3, [1, 2]) : html(3, [2, 3]));
  assert.equal(r.coverage.complete, true);
  assert.equal(r.rows.length, 3);
  assert.deepEqual(r.rows.map((item) => item.id), ["r-1", "r-2", "r-3"]);
});

test("minder gemelde treffers dan unieke gelezen rijen is een bronconflict", async () => {
  const r = await search(() => html(1, [1, 2]));
  assert.equal(r.coverage.complete, false);
  assert.equal(r.rows.length, 2);
});

// Issue #280 (28-11-2026): eBesluit geeft hoogstens 50 rijen per pagina, ook als we er 500 vragen. Een venster met meer
// treffers dan 20 pagina's van 50 houdt dan meteen op na de eerste pagina, in plaats van 20 pagina's te bladeren.
test("een serverpagina van 50 rijen bij een vraag om 500: een te groot venster stopt na de eerste pagina", async () => {
  const vijftig = (page) => Array.from({ length: 50 }, (_, i) => page * 50 + i + 1);
  const seen = [];
  const fetchImpl = async (url) => {
    const u = new URL(String(url));
    seen.push(`${u.searchParams.get("meetingDateStart")}|${u.searchParams.get("page")}`);
    // Elk venster meldt 1.298 treffers: te veel voor 20 pagina's van 50.
    return new Response(html(1298, vijftig(Number(u.searchParams.get("page")))), { status: 200, headers: { "Content-Type": "text/html" } });
  };
  const { searchWindowVoorToets } = await import("../lib/ebesluit-discovery.mjs").then((m) => ({ searchWindowVoorToets: m.zoekVensterVoorToets }));
  const uit = await searchWindowVoorToets(fetchImpl, "markt", "2026-01-01", "2026-03-31");
  assert.equal(uit.complete, false);
  assert.equal(uit.pages, 1, "één pagina, niet twintig");
  assert.equal(seen.length, 1);
});

test("een serverpagina van 50 zonder teller is geen laatste pagina: er wordt verder gebladerd", async () => {
  const r = await search((page) => page === 0 ? html(null, Array.from({ length: 50 }, (_, i) => i + 1)) : html(null, [51, 52]));
  assert.equal(r.rows.length, 52);
  assert.equal(r.coverage.complete, true);
  assert.deepEqual(r.seen.slice(0, 2), [0, 1]);
});
