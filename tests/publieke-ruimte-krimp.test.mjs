// Verdachte krimp van de laag publieke ruimte (issue #304, 04-12-2026). Op 04-12 rond 05:00 UTC gaf A-Sign (laag 20) een
// paar minuten geen enkel parkeerverbod terug, zonder fout. De historiek nam de lege laag over als "ok": alle
// parkeerverboden verdwenen uit site/history/live-layers.json, met duizenden verwijderingen in het archief en een lege
// telling van de huisnummers. De straatbestanden hielden hun vorige stand al (krimpregel); de historiek doet nu hetzelfde.
// Verzonnen straten, dossiers en adressen; geen netwerk.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { publiekeRuimteKrimp } from "../lib/live-history.mjs";
import { KRIMP_MAX_VERLIES, KRIMP_MINIMUM } from "../lib/straat-bestanden.mjs";
import { PARKEER_HUISNUMMERS_FILE } from "../lib/parkeer-huisnummers-validatie.mjs";
import { refreshLiveHistory } from "../scripts/refresh-live-history.mjs";

const GRENS = { minimum: KRIMP_MINIMUM, maxVerlies: KRIMP_MAX_VERLIES };
const verbod = (n) => ({ id: `parking:2099-0001${n}|L${n}`, kind: "parking", title: "Parkeerverbod", location: `Proefstraat ${n}, 2000 Antwerpen` });
const inname = (n) => ({ id: `iod:ET2099-000${n}|F${n}|I${n}`, kind: "iod", title: "Inname", location: "Proefstraat" });
const reeks = (aantal, maak) => Array.from({ length: aantal }, (_, i) => maak(i + 1));

test("publiekeRuimteKrimp: alle parkeerverboden weg is verdacht, ook als de innames blijven", () => {
  const vorige = { items: [...reeks(40, verbod), ...reeks(10, inname)] };
  assert.deepEqual(publiekeRuimteKrimp(vorige, reeks(10, inname), GRENS), { soort: "parkeerverboden", voor: 40, na: 0 });
  // Meer dan de helft van de hele laag weg is ook verdacht.
  const zonderParkeer = { items: reeks(40, inname) };
  assert.deepEqual(publiekeRuimteKrimp(zonderParkeer, reeks(10, inname), GRENS), { soort: "laag", voor: 40, na: 10 });
});

test("publiekeRuimteKrimp: een gewone dag, een kleine vorige stand of geen vorige stand is geen krimp", () => {
  const vorige = { items: [...reeks(40, verbod), ...reeks(10, inname)] };
  assert.equal(publiekeRuimteKrimp(vorige, [...reeks(25, verbod), ...reeks(10, inname)], GRENS), null);
  assert.equal(publiekeRuimteKrimp(vorige, [...reeks(60, verbod), ...reeks(2, inname)], GRENS), null);
  assert.equal(publiekeRuimteKrimp({ items: reeks(KRIMP_MINIMUM - 1, verbod) }, [], GRENS), null);
  assert.equal(publiekeRuimteKrimp(null, [], GRENS), null);
  assert.equal(publiekeRuimteKrimp({ items: "geen lijst" }, [], GRENS), null);
  assert.throws(() => publiekeRuimteKrimp({ items: [] }, []), /verplicht/);
});

// ---------- de verversing ----------

const DISTRICT = { type: "Polygon", coordinates: [[[4.38, 51.2], [4.43, 51.2], [4.43, 51.24], [4.38, 51.24], [4.38, 51.2]]] };
const STRAAT = {
  type: "Feature",
  properties: { LSTRNMID: "9001", LSTRNM: "Proefstraat", RSTRNMID: "9001", RSTRNM: "Proefstraat", postcode: "2000", DISTRICT: "ANTWERPEN" },
  geometry: { type: "LineString", coordinates: [[4.399, 51.219], [4.401, 51.221]] },
};
const START = Date.parse("2099-03-12T06:00:00Z");
const EINDE = Date.parse("2099-03-13T18:00:00Z");
const rij = (nr) => ({
  attributes: { OBJECTID: nr, Dossiernummer: `2099-00088${nr}`, Locatienummer: `L${nr}`, Status: "Goedgekeurd", Adres: `Proefstraat ${nr * 2} 2000 Antwerpen`, Postcode: "2000", Reden: "Werken", Startdatum: START, Einddatum: EINDE, EnkelWeekdagen: "0", GipodID: null, District: "ANTWERPEN" },
});
// Een nagemaakte bron: de straatas, de districtsgrens, geen werken, en laag 20 met `rijen`. `leeg`: laag 20 antwoordt zonder
// fout maar met objectIds null, zoals ArcGIS doet als er niets past.
function nepFetch(rijen, { leeg = false } = {}) {
  return async (input) => {
    const url = new URL(String(input));
    if (url.pathname.includes("/portal_publiek9/MapServer/905/")) return Response.json({ type: "FeatureCollection", features: [STRAAT] });
    if (url.pathname.includes("/portal_publiek2/MapServer/109/")) return Response.json({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: DISTRICT }] });
    if (url.pathname.endsWith("/collections/INNAME_PUNT/items") || url.pathname.endsWith("/collections/HINDER_PUNT/items")) return Response.json({ type: "FeatureCollection", features: [], links: [] });
    const laag = url.pathname.match(/\/P_ASign\/ASign\/MapServer\/(\d+)\/query$/)?.[1];
    if (laag) {
      const lijst = laag === "20" && !leeg ? rijen : [];
      if (url.searchParams.get("returnIdsOnly") === "true") return Response.json({ objectIds: laag === "20" && leeg ? null : lijst.map((feature) => feature.attributes.OBJECTID) });
      const ids = (url.searchParams.get("objectIds") || "").split(",").map(Number);
      return Response.json({ features: lijst.filter((feature) => ids.includes(feature.attributes.OBJECTID)) });
    }
    return new Response("", { status: 404 });
  };
}

test("verversing: A-Sign geeft even geen parkeerverboden; de historiek en de telling houden hun vorige stand, zonder verwijderingen", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "publieke-ruimte-krimp-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const rijen = reeks(30, rij);
  const telling = path.join(root, "site", "sources", PARKEER_HUISNUMMERS_FILE);

  const eerst = await refreshLiveHistory({ rootDir: root, fetch: nepFetch(rijen), clock: () => new Date("2099-03-10T04:22:00.000Z"), log: () => {} });
  assert.equal(eerst.layers.publicSpace.status, "ok");
  assert.equal(eerst.layers.publicSpace.items.filter((item) => item.kind === "parking").length, 30);
  const tellingEerst = fs.readFileSync(telling, "utf8");

  const regels = [];
  const T2 = "2099-03-11T04:22:00.000Z";
  const later = await refreshLiveHistory({ rootDir: root, fetch: nepFetch(rijen, { leeg: true }), clock: () => new Date(T2), log: (regel) => regels.push(String(regel)) });
  assert.equal(later.layers.publicSpace.status, "stale");
  assert.equal(later.layers.publicSpace.errorCode, "suspicious_drop");
  assert.equal(later.layers.publicSpace.items.filter((item) => item.kind === "parking").length, 30);
  assert.equal(later.changes.filter((entry) => entry.observedAt === T2 && entry.layer === "publicSpace").length, 0);
  assert.equal(fs.readFileSync(telling, "utf8"), tellingEerst);
  // De log zegt alleen aantallen.
  const gelogd = regels.map((regel) => JSON.parse(regel)).find((regel) => regel.publiekeRuimteKrimp);
  assert.deepEqual(gelogd, { publiekeRuimteKrimp: { soort: "parkeerverboden", voor: 30, na: 0 }, errorCode: "suspicious_drop" });
  assert.doesNotMatch(regels.join("\n"), /Proefstraat|2099-0008|Werken/);

  // Antwoordt A-Sign weer gewoon, dan is de laag weer ok, nog altijd zonder verwijderingen.
  const T3 = "2099-03-11T05:22:00.000Z";
  const daarna = await refreshLiveHistory({ rootDir: root, fetch: nepFetch(rijen), clock: () => new Date(T3), log: () => {} });
  assert.equal(daarna.layers.publicSpace.status, "ok");
  assert.equal(daarna.changes.filter((entry) => entry.layer === "publicSpace" && entry.type === "removed").length, 0);
});
