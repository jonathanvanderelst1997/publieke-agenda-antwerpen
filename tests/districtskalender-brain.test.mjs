// De districtskalender via de Brain Gateway (contract C6), als www.antwerpen.be automatische lezers weigert.
// Alles hier is verzonnen of nagemaakt: de pagina's, de id's, de straten en de levering; niets wordt echt opgehaald.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { DISTRICT_API_URL, SOURCE_ID, run } from "../scripts/fetch-sources-district.mjs";
import { DEFAULT_DISTRICTSKALENDER_URL, validateDistrictskalenderFeed } from "../lib/districtskalender-brain.mjs";

const NOW = new Date("2026-11-25T05:00:00Z");
const CALENDAR = "https://www.antwerpen.be/info/5efb0477b118f7b19c627b69/wat-beleef-je-in-district-antwerpen";
const ID_A = "a".repeat(64);
const ID_B = "b".repeat(64);
const ID_C = "c".repeat(64);
const ID_D = "d".repeat(64);

const item = (fields = {}) => ({
  id: ID_A, title: "Kopcert XL: Bando", start: "2026-12-04T20:00", end: null, all_day: false,
  place: "Het Oude Badhuis, Verzonnenplein 38, 2060 Antwerpen", postcode: "2060", place_from: "ontmoetingscentrum",
  page: "https://oudebadhuis.antwerpen.be/bando", calendar: CALENDAR, registration: true, read_on: "2026-11-25", ...fields,
});
const feed = (items) => ({ schema_version: 1, generated_on: "2026-11-25", items });

const ACCESS_DENIED = "<html><head><title>Access Denied</title></head><body>You don't have permission. Reference #18.1 https://errors.edgesuite.net/18.1</body></html>";
const PAGINA_BANDO = "<html><head><title>Kopcert XL: Bando | Het Oude Badhuis</title></head><body><h1>Kopcert XL: Bando</h1>"
  + "<div class=\"big-date\"><span class=\"weekday\">Op vrijdag</span><span class=\"day\">4</span> <span class=\"month\">december</span> <span class=\"year\">2026</span></div>"
  + "<p>20:00 uur</p><p>Het Oude Badhuis</p><a href=\"https://www.google.com/maps?q=1,2\">Verzonnenplein 38, 2060 Antwerpen</a></body></html>";
const PAGINA_ZONDER_TITEL = "<html><head><title>Iets anders | BLOC 2030</title></head><body><h1>Iets anders</h1><p>15 december 2026</p><p>Proeflaan 110, 2030 Antwerpen</p></body></html>";

const antwoord = (status, body, headers = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });

function makeRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "districtskalender-brain-"));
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

test("het contract: alleen een exact adres in het district, alleen pagina's van de centra of de persruimte, geen persoonsgegevens", () => {
  assert.equal(validateDistrictskalenderFeed(feed([item()])).ok, true);
  const nee = [
    ["www.antwerpen.be als pagina", feed([item({ page: "https://www.antwerpen.be/info/x" })])],
    ["een vraag in de pagina", feed([item({ page: "https://oudebadhuis.antwerpen.be/bando?utm=1" })])],
    ["geen huisnummer", feed([item({ place: "Toetsstraat, 2030 Antwerpen", postcode: "2030", place_from: "kalender", page: null })])],
    ["een gekend park met een andere postcode", feed([item({ place: "Kielpark, 2018 Antwerpen", postcode: "2018", place_from: "kalender", page: null })])],
    ["een park buiten het district", feed([item({ place: "Boekenbergpark, 2100 Deurne", postcode: "2100", place_from: "kalender", page: null })])],
    ["hoe je inschrijft zonder inschrijving", feed([item({ registration: false, registration_via: "mail" })])],
    ["een inschrijfpagina met een vraag", feed([item({ registration_url: "https://www.antwerpen.be/nl/info/x?utm=1" })])],
    ["een inschrijfpagina op een andere site", feed([item({ registration_url: "https://example.com/inschrijven" })])],
    ["een wijkmoment zonder pagina op burgerbegroting.be", feed([item({ place_from: "burgerbegroting", page: "https://bloc2030.antwerpen.be/x" })])],
    ["buiten het district", feed([item({ place: "Ergens, Fictiebaan 1, 2100 Antwerpen", postcode: "2100" })])],
    ["een extra sleutel", feed([item({ beschrijving: "x" })])],
    ["een mailadres", feed([item({ title: "Info via iemand@example.com" })])],
    ["een plaats van een pagina zonder pagina", feed([item({ page: null })])],
    ["twee keer dezelfde", feed([item(), item()])],
  ];
  for (const [naam, waarde] of nee) assert.equal(validateDistrictskalenderFeed(waarde).ok, false, naam);
});

test("weigert www.antwerpen.be: de levering van Brain, elk item met een pagina daar opnieuw nagekeken; voorbij en niet bevestigd valt weg", async (t) => {
  const root = makeRoot(t);
  const gevraagd = [];
  const levering = feed([
    item(),
    item({ id: ID_B, title: "Buurtfeest Kiel", start: "2026-12-12T15:00", place: "De Kern, Toetsstraat 2, 2020 Antwerpen", postcode: "2020", place_from: "kalender", page: null, registration: false }),
    item({ id: ID_C, title: "Wintermarkt", start: "2026-12-15T14:00", end: "2026-12-15T20:00", place: "BLOC 2030, Proeflaan 110, 2030 Antwerpen", postcode: "2030", page: "https://bloc2030.antwerpen.be/wintermarkt", registration: false }),
    item({ id: ID_D, title: "Al voorbij", start: "2026-11-20", all_day: true, place: "BLOC 2030, Proeflaan 110, 2030 Antwerpen", postcode: "2030", page: "https://bloc2030.antwerpen.be/voorbij", registration: false }),
  ]);
  const statuses = await run({
    rootDir: root, clock: () => NOW, env: {}, log: () => undefined,
    fetch: fetchVan({
      [DISTRICT_API_URL]: () => antwoord(403, ACCESS_DENIED),
      [DEFAULT_DISTRICTSKALENDER_URL]: () => antwoord(200, levering),
      "https://oudebadhuis.antwerpen.be/bando": () => antwoord(200, PAGINA_BANDO),
      "https://bloc2030.antwerpen.be/wintermarkt": () => antwoord(200, PAGINA_ZONDER_TITEL),
    }, gevraagd),
  });
  assert.equal(statuses[0].fetchStatus, "ok");
  const document = read(root);
  assert.equal(document.fetchStatus, "ok");
  assert.deepEqual(document.items.map((one) => [one.title, one.date, one.timeSlot, one.timeText, one.location, one.postcodes, one.infoUrl ?? null, one.sourceUrl]), [
    ["Kopcert XL: Bando", "2026-12-04", "20:00", "20 uur", "Het Oude Badhuis, Verzonnenplein 38, 2060 Antwerpen", ["2060"], "https://oudebadhuis.antwerpen.be/bando", CALENDAR],
    ["Buurtfeest Kiel", "2026-12-12", "15:00", "15 uur", "De Kern, Toetsstraat 2, 2020 Antwerpen", ["2020"], null, CALENDAR],
  ]);
  assert.match(document.items[0].id, /^district-kal-a{24}-2026-12-04$/);
  assert.ok(!gevraagd.some((url) => url.includes("/voorbij")), "wat voorbij is, wordt niet meer gevraagd");
  assert.equal(gevraagd.filter((url) => url.startsWith("https://www.antwerpen.be")).length, 1, "www.antwerpen.be één keer, de gewone poging; daarna niets meer");
});

test("weigert www.antwerpen.be en heeft de Gateway niets bruikbaars: de vorige stand blijft, met de weigering als reden", async (t) => {
  for (const gateway of [() => antwoord(503, { code: "districtskalender_unavailable" }), () => antwoord(200, feed([item({ page: "https://www.antwerpen.be/x" })]))]) {
    const root = makeRoot(t);
    await run({
      rootDir: root, clock: () => NOW, env: {}, log: () => undefined,
      fetch: fetchVan({ [DISTRICT_API_URL]: () => antwoord(403, ACCESS_DENIED), [DEFAULT_DISTRICTSKALENDER_URL]: gateway }),
    });
    const document = read(root);
    assert.equal(document.fetchStatus, "error");
    assert.equal(document.lastError.code, "bron_weigert_automatisch");
    assert.deepEqual(document.items, []);
  }
});

test("een andere fout dan een weigering (het net, een time-out): Brain wordt niet gevraagd", async (t) => {
  const root = makeRoot(t);
  const gevraagd = [];
  await run({
    rootDir: root, clock: () => NOW, env: {}, log: () => undefined,
    fetch: fetchVan({ [DISTRICT_API_URL]: () => { throw new Error("ECONNRESET"); } }, gevraagd),
  });
  assert.ok(!gevraagd.includes(DEFAULT_DISTRICTSKALENDER_URL));
  assert.equal(read(root).fetchStatus, "error");
});

test("sinds 01-12-2026: een gekend park, plein of buurt met haar postcode, hoe je inschrijft, en de wijkmomenten van de Burgerbegroting", () => {
  const ja = [
    ["een gekend park", feed([item({ place: "Kielpark, 2020 Antwerpen", postcode: "2020", place_from: "kalender", page: null })])],
    ["een buurt met een vertrekpunt", feed([item({ place: "buurt Schipperskwartier, rondom het Stadsmagazijn (Toetsstraat 5, 2000 Antwerpen)", postcode: "2000", place_from: "kalender", page: null })])],
    ["Tampicopark op de Luchtbal", feed([item({ place: "Tampicopark, 2030 Antwerpen", postcode: "2030", place_from: "kalender", page: null })])],
    ["inschrijven via mail, met de pagina van het district", feed([item({ registration_via: "mail", registration_url: "https://www.antwerpen.be/nl/info/abc/lezing" })])],
    ["een wijkmoment", feed([item({ place_from: "burgerbegroting", page: "https://burgerbegroting.be/wijkmomenten", registration: false })])],
  ];
  for (const [naam, waarde] of ja) assert.deepEqual(validateDistrictskalenderFeed(waarde), { ok: true, errors: [] }, naam);
});

test("de bezoeker leest hoe hij inschrijft en dat het in een hele buurt is; een gedeelde pagina wordt één keer gevraagd", async (t) => {
  const root = makeRoot(t);
  const gevraagd = [];
  const WIJK = "https://burgerbegroting.be/wijkmomenten";
  const PAGINA_WIJK = "<html><head><title>Burgerbegroting</title></head><body><h3>Ideeënmarkt Kiel</h3><p>woensdag 3 februari 2027, van 14 tot 17 uur</p>"
    + "<p>Buurthuis De Kiel, Toetsstraat 100, 2020 Antwerpen</p><h3>Ideeëncafé Luchtbal</h3><p>zaterdag 13 februari 2027 om 10 uur</p><p>Proeflaan 110, 2030 Antwerpen</p></body></html>";
  const levering = feed([
    item({ id: ID_A, title: "Lezing", start: "2026-12-04T14:00", place: "Het Stadsmagazijn, Toetsstraat 5, 2000 Antwerpen", postcode: "2000", place_from: "kalender", page: null,
      registration: true, registration_via: "mail", registration_url: "https://www.antwerpen.be/nl/info/abc/lezing" }),
    item({ id: ID_B, title: "Kunstwijk 2000", start: "2027-02-19", end: "2027-02-28", all_day: true, place: "buurt Schipperskwartier, rondom het Stadsmagazijn (Toetsstraat 5, 2000 Antwerpen)", postcode: "2000", place_from: "kalender", page: null, registration: false }),
    item({ id: ID_C, title: "Ideeënmarkt Kiel", start: "2027-02-03T14:00", end: "2027-02-03T17:00", place: "Buurthuis De Kiel, Toetsstraat 100, 2020 Antwerpen", postcode: "2020", place_from: "burgerbegroting", page: WIJK, registration: false }),
    item({ id: ID_D, title: "Ideeëncafé Luchtbal", start: "2027-02-13T10:00", place: "Proeflaan 110, 2030 Antwerpen", postcode: "2030", place_from: "burgerbegroting", page: WIJK, registration: false }),
  ]);
  await run({
    rootDir: root, clock: () => NOW, env: {}, log: () => undefined,
    fetch: fetchVan({
      [DISTRICT_API_URL]: () => antwoord(403, ACCESS_DENIED),
      [DEFAULT_DISTRICTSKALENDER_URL]: () => antwoord(200, levering),
      [WIJK]: () => antwoord(200, PAGINA_WIJK),
    }, gevraagd),
  });
  const document = read(root);
  assert.equal(document.fetchStatus, "ok");
  assert.deepEqual(document.items.map((one) => [one.title, one.location, one.info, one.infoUrl ?? null]), [
    ["Lezing", "Het Stadsmagazijn, Toetsstraat 5, 2000 Antwerpen", "Inschrijven verplicht via mail: zie de officiële pagina. Niet volzet toen het op 25 november 2026 nagekeken werd.", "https://www.antwerpen.be/nl/info/abc/lezing"],
    ["Ideeënmarkt Kiel", "Buurthuis De Kiel, Toetsstraat 100, 2020 Antwerpen", "", WIJK],
    ["Ideeëncafé Luchtbal", "Proeflaan 110, 2030 Antwerpen", "", WIJK],
    ["Kunstwijk 2000", "buurt Schipperskwartier, rondom het Stadsmagazijn (Toetsstraat 5, 2000 Antwerpen)", "Activiteit in de buurt Schipperskwartier.", null],
  ]);
  assert.equal(gevraagd.filter((url) => url === WIJK).length, 1, "de pagina van de Burgerbegroting één keer");
  assert.ok(!gevraagd.includes("https://www.antwerpen.be/nl/info/abc/lezing"), "de inschrijfpagina is een link voor de bezoeker; deze verversing vraagt ze niet op");
});

test("inschrijven: altijd met een link, volzet komt er niet op, en de inschrijfpagina gaat voor; een park op zijn pagina nagekeken", async (t) => {
  const root = makeRoot(t);
  const gevraagd = [];
  const VOLZET = "https://nova.antwerpen.be/volzet";
  const MET_INSCHRIJVING = "https://oudebadhuis.antwerpen.be/workshop";
  const PARK = "https://pers.districtantwerpen.be/picknick";
  const PARK_ZONDER_POSTCODE = "https://pers.districtantwerpen.be/zonder-postcode";
  const pagina = (titel, dag, plaats, extra = "") => `<html><head><title>${titel}</title></head><body><h1>${titel}</h1><p>${dag}</p><p>${plaats}</p>${extra}</body></html>`;
  const levering = feed([
    item({ id: ID_A, title: "Zonder link", start: "2026-12-10T14:00", place: "De Kern, Toetsstraat 2, 2020 Antwerpen", postcode: "2020", place_from: "kalender", page: null, registration: true }),
    item({ id: ID_B, title: "Kookles volzet", start: "2026-12-11T14:00", place: "CO Nova, Proeflaan 105, 2020 Antwerpen", postcode: "2020", page: VOLZET, registration: true }),
    item({ id: ID_C, title: "Workshop keramiek", start: "2026-12-12T14:00", place: "Het Oude Badhuis, Verzonnenplein 38, 2060 Antwerpen", postcode: "2060", page: MET_INSCHRIJVING,
      registration: true, registration_via: "link", registration_url: "https://www.antwerpen.be/nl/info/abc/workshop" }),
    item({ id: ID_D, title: "Picknick in het park", start: "2026-12-13T12:00", place: "Park Spoor Noord, 2060 Antwerpen", postcode: "2060", place_from: "persbericht", page: PARK, registration: false }),
    item({ id: "e".repeat(64), title: "Wandeling in het park", start: "2026-12-14T12:00", place: "Kielpark, 2020 Antwerpen", postcode: "2020", place_from: "persbericht", page: PARK_ZONDER_POSTCODE, registration: false }),
  ]);
  const logs = [];
  await run({
    rootDir: root, clock: () => NOW, env: {}, log: (line) => logs.push(line),
    fetch: fetchVan({
      [DISTRICT_API_URL]: () => antwoord(403, ACCESS_DENIED),
      [DEFAULT_DISTRICTSKALENDER_URL]: () => antwoord(200, levering),
      [VOLZET]: () => antwoord(200, pagina("Kookles volzet", "11 december 2026", "Proeflaan 105, 2020 Antwerpen", "<p>Deze activiteit is volzet.</p>")),
      [MET_INSCHRIJVING]: () => antwoord(200, pagina("Workshop keramiek", "12 december 2026", "Verzonnenplein 38, 2060 Antwerpen")),
      [PARK]: () => antwoord(200, pagina("Picknick in het park", "13 december 2026", "Spoor Noord, 2060 Antwerpen")),
      [PARK_ZONDER_POSTCODE]: () => antwoord(200, pagina("Wandeling in het park", "14 december 2026", "in het Kielpark")),
    }, gevraagd),
  });
  const document = read(root);
  assert.equal(document.fetchStatus, "ok");
  assert.deepEqual(document.items.map((one) => [one.title, one.info, one.infoUrl ?? null]), [
    ["Workshop keramiek", "Inschrijven verplicht via de link op de officiële pagina. Niet volzet toen het op 25 november 2026 nagekeken werd.", "https://www.antwerpen.be/nl/info/abc/workshop"],
    ["Picknick in het park", "", PARK],
  ]);
  const reasons = JSON.parse(logs.find((line) => line.includes("\"via\":\"brain\"") && line.includes("reasons"))).reasons;
  assert.deepEqual(reasons, { registration_without_link: 1, full_on_page: 1, address_not_on_page: 1 });
});
