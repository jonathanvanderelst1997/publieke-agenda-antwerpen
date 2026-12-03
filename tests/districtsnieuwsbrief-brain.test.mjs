// De nieuwsbrief van het district via de Brain Gateway (contract C7), naast de districtskalender van Brain (C6).
// Alles hier is verzonnen of nagemaakt: de id's, de straten, de onderwerpen en de leveringen; niets wordt echt opgehaald.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { DISTRICT_API_URL, SOURCE_ID, run } from "../scripts/fetch-sources-district.mjs";
import { DEFAULT_DISTRICTSKALENDER_URL } from "../lib/districtskalender-brain.mjs";
import { DEFAULT_DISTRICTSNIEUWSBRIEF_URL, NIEUWSBRIEF_BRON, validateDistrictsnieuwsbriefFeed } from "../lib/districtsnieuwsbrief-brain.mjs";

const NOW = new Date("2026-12-04T05:00:00Z");
const CALENDAR = "https://www.antwerpen.be/info/5efb0477b118f7b19c627b69/wat-beleef-je-in-district-antwerpen";
const ID_A = "a".repeat(64);
const ID_B = "b".repeat(64);
const ID_C = "c".repeat(64);
const ID_E = "e".repeat(64);

const kalenderItem = (fields = {}) => ({
  id: ID_E, title: "Buurtfeest Kiel", start: "2026-12-12T15:00", end: null, all_day: false,
  place: "De Kern, Toetsstraat 2, 2020 Antwerpen", postcode: "2020", place_from: "kalender",
  page: null, calendar: CALENDAR, registration: false, read_on: "2026-12-03", ...fields,
});
const item = (fields = {}) => ({
  id: ID_A, title: "Winterwandeling in het Voorbeeldpark", start: "2026-12-12T14:00", end: "2026-12-12T16:00", all_day: false,
  place: "Parkpaviljoen, Verzonnenstraat 12, 2018 Antwerpen", postcode: "2018", source: NIEUWSBRIEF_BRON,
  newsletter: "Wat beleef je in district Antwerpen?", sent_on: "2026-12-01", ...fields,
});
const feed = (items, generated = "2026-12-03") => ({ schema_version: 1, generated_on: generated, items });

const ACCESS_DENIED = "<html><head><title>Access Denied</title></head><body>You don't have permission. Reference #18.1 https://errors.edgesuite.net/18.1</body></html>";
const antwoord = (status, body) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

function makeRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "districtsnieuwsbrief-brain-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "site", "sources"), { recursive: true });
  return root;
}
const read = (root) => JSON.parse(fs.readFileSync(path.join(root, "site", "sources", `${SOURCE_ID}.json`), "utf8"));

const fetchVan = (routes, gevraagd = []) => async (url) => {
  gevraagd.push(String(url));
  const route = routes[String(url)];
  if (!route) throw new Error(`onverwacht verzoek naar ${url}`);
  return route();
};

test("het contract: alleen een exact adres in het district, de vaste bron, geen link en geen persoonsgegevens", () => {
  assert.equal(validateDistrictsnieuwsbriefFeed(feed([item()])).ok, true);
  const nee = [
    ["geen huisnummer", feed([item({ place: "Voorbeeldpark, 2018 Antwerpen" })])],
    ["buiten het district", feed([item({ place: "Schaatsbaan, Fictiebaan 7, 2100 Antwerpen", postcode: "2100" })])],
    ["een andere bron", feed([item({ source: "districtskalender" })])],
    ["een extra sleutel (een link)", feed([item({ page: "https://voorbeeld.test/x" })])],
    ["een link in het onderwerp", feed([item({ newsletter: "Lees op www.voorbeeld.test" })])],
    ["een mailadres", feed([item({ title: "Info via iemand@voorbeeld.test" })])],
    ["een telefoonnummer", feed([item({ title: "Bel 03 123 45 67" })])],
    ["hele dag past niet bij het begin", feed([item({ all_day: true })])],
    ["twee keer dezelfde", feed([item(), item()])],
  ];
  for (const [naam, waarde] of nee) assert.equal(validateDistrictsnieuwsbriefFeed(waarde).ok, false, naam);
});

test("weigert www.antwerpen.be: de kalender en de nieuwsbrief van Brain samen, dezelfde activiteit één keer, voorbij valt weg", async (t) => {
  const root = makeRoot(t);
  const statuses = await run({
    rootDir: root, clock: () => NOW, env: {}, log: () => undefined,
    fetch: fetchVan({
      [DISTRICT_API_URL]: () => antwoord(403, ACCESS_DENIED),
      [DEFAULT_DISTRICTSKALENDER_URL]: () => antwoord(200, { schema_version: 1, generated_on: "2026-12-03", items: [kalenderItem()] }),
      [DEFAULT_DISTRICTSNIEUWSBRIEF_URL]: () => antwoord(200, feed([
        item(),
        item({ id: ID_B, title: "Buurtfeest Kiel", start: "2026-12-12T15:00", end: null, place: "De Kern, Toetsstraat 2, 2020 Antwerpen", postcode: "2020" }),
        item({ id: ID_C, title: "Al voorbij", start: "2026-12-02", end: null, all_day: true }),
      ])),
    }),
  });
  assert.equal(statuses[0].fetchStatus, "ok");
  const document = read(root);
  assert.deepEqual(document.items.map((one) => [one.title, one.date, one.timeSlot, one.timeText, one.location, one.postcodes, one.info, one.sourceUrl]), [
    ["Winterwandeling in het Voorbeeldpark", "2026-12-12", "14:00", "14 tot 16 uur", "Parkpaviljoen, Verzonnenstraat 12, 2018 Antwerpen", ["2018"], "Uit de nieuwsbrief van district Antwerpen van 01-12-2026.", CALENDAR],
    ["Buurtfeest Kiel", "2026-12-12", "15:00", "15 uur", "De Kern, Toetsstraat 2, 2020 Antwerpen", ["2020"], "", CALENDAR],
  ]);
  assert.match(document.items[0].id, /^district-kal-nb-a{24}-2026-12-12$/);
  assert.ok(!JSON.stringify(document).includes("voorbeeld.test"));
});

test("heeft de Gateway de nieuwsbrief even niet, dan blijven de activiteiten uit de vorige nieuwsbrief die nog komen", async (t) => {
  const root = makeRoot(t);
  const routes = {
    [DISTRICT_API_URL]: () => antwoord(403, ACCESS_DENIED),
    [DEFAULT_DISTRICTSKALENDER_URL]: () => antwoord(200, { schema_version: 1, generated_on: "2026-12-03", items: [kalenderItem()] }),
    [DEFAULT_DISTRICTSNIEUWSBRIEF_URL]: () => antwoord(200, feed([item()])),
  };
  await run({ rootDir: root, clock: () => NOW, env: {}, log: () => undefined, fetch: fetchVan(routes) });
  assert.equal(read(root).items.length, 2);
  routes[DEFAULT_DISTRICTSNIEUWSBRIEF_URL] = () => antwoord(503, { code: "districtsnieuwsbrief_unavailable" });
  await run({ rootDir: root, clock: () => NOW, env: {}, log: () => undefined, fetch: fetchVan(routes) });
  assert.deepEqual(read(root).items.map((one) => one.title), ["Winterwandeling in het Voorbeeldpark", "Buurtfeest Kiel"]);
  // Een ongeldige levering telt als geen levering: de vorige blijft, niets van de ongeldige komt erbij.
  routes[DEFAULT_DISTRICTSNIEUWSBRIEF_URL] = () => antwoord(200, feed([item({ id: ID_B, title: "Mail info@voorbeeld.test" })]));
  await run({ rootDir: root, clock: () => NOW, env: {}, log: () => undefined, fetch: fetchVan(routes) });
  assert.deepEqual(read(root).items.map((one) => one.title), ["Winterwandeling in het Voorbeeldpark", "Buurtfeest Kiel"]);
  // Na de dag zelf valt ze weg.
  await run({ rootDir: root, clock: () => new Date("2026-12-13T05:00:00Z"), env: {}, log: () => undefined, fetch: fetchVan(routes) });
  assert.deepEqual(read(root).items.map((one) => one.title), []);
});
