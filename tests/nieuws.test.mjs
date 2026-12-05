// Rubriek "Nieuws" op de startpagina (site/nieuws.json, site/nieuws.js): oproepen zonder vaste plaats of dag.
// Wens van de eigenaar van 1 en 4 december 2026. Het bestand zelf wordt gekeurd (elk bericht in orde, één regel per
// bericht, niets van een partij), en de regels: verdwijnt de dag na de laatste dag, geen bericht zonder bronlink.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { PARTIJ_DOMEIN, PARTIJ_NAAM, POLITIEK_WOORD } from "../lib/politiek.mjs";
import {
  aantalZinnen,
  bronLink,
  geldigeDag,
  nieuwsHtml,
  nieuwsProblemen,
  toonNieuws,
  totTekst,
  vandaagInBrussel,
  zichtbaarNieuws,
} from "../site/nieuws.js";

const ruw = await readFile(new URL("../site/nieuws.json", import.meta.url), "utf8");
const doc = JSON.parse(ruw);
const index = await readFile(new URL("../site/index.html", import.meta.url), "utf8");

// Een verzonnen bericht, in orde.
const bericht = (extra = {}) => ({
  id: "proefoproep",
  titel: "Doe mee aan de proefoproep",
  tekst: "Een verzonnen oproep om de rubriek na te kijken. Ze loopt tot eind maart.",
  link: "https://burgerbegroting.be/",
  tot: "2027-03-14",
  nagekeken: "verzonnen voor de toets",
  ...extra,
});

test("het bestand: elk bericht in orde, één regel per bericht, geen dubbele id", () => {
  assert.ok(Array.isArray(doc.berichten) && doc.berichten.length > 0, "berichten ontbreekt");
  assert.deepEqual(Object.keys(doc).sort(), ["berichten", "uitleg"]);
  for (const b of doc.berichten) assert.deepEqual(nieuwsProblemen(b), [], `${b.id}: ${nieuwsProblemen(b).join(", ")}`);
  assert.equal(new Set(doc.berichten.map((b) => b.id)).size, doc.berichten.length, "dubbele id");
  // Een volgend bericht is één regel: elk bericht staat op zijn eigen regel in het bestand.
  const regels = ruw.split("\n").filter((r) => /^\s*\{"id":/.test(r));
  assert.equal(regels.length, doc.berichten.length, "elk bericht op één eigen regel");
  for (const r of regels) assert.doesNotThrow(() => JSON.parse(r.trim().replace(/,$/, "")), r);
});

test("het bestand: niets van een partij en geen politiek (regel van de eigenaar)", () => {
  for (const b of doc.berichten) {
    const tekst = `${b.titel} ${b.tekst}`;
    assert.doesNotMatch(tekst, PARTIJ_NAAM, b.id);
    assert.doesNotMatch(tekst, POLITIEK_WOORD, b.id);
    assert.doesNotMatch(new URL(b.link).hostname, PARTIJ_DOMEIN, b.id);
  }
});

test("de Burgerbegroting: de dagen uit de districtskalender, de officiële site, weg na zondag 14 maart 2027", () => {
  const bb = doc.berichten.find((b) => b.id === "burgerbegroting-2027");
  assert.ok(bb, "het bericht over de Burgerbegroting ontbreekt");
  assert.equal(bb.tot, "2027-03-14");
  assert.match(bb.tekst, /maandag 1 februari tot en met zondag 14 maart 2027/);
  assert.equal(new URL(bb.link).hostname, "burgerbegroting.be");
  assert.equal(totTekst(bb.tot), "Tot en met zondag 14 maart 2027");
  assert.equal(totTekst("2027-02-01"), "Tot en met maandag 1 februari 2027", "1 februari 2027 is een maandag");
  const zichtbaar = (dag) => zichtbaarNieuws(doc.berichten, dag).map((b) => b.id).includes("burgerbegroting-2027");
  assert.equal(zichtbaar("2026-12-04"), true);
  assert.equal(zichtbaar("2027-03-14"), true);
  assert.equal(zichtbaar("2027-03-15"), false);
});

// Zijn antwoorden op de kandidaten uit de districtskalender (5-12-2026): de Schrijfmarathon van Amnesty als algemeen
// nieuws, het Vliegend College per wijk. Elk met de officiële bron, en weg na de laatste dag.
test("de Schrijfmarathon tot eind december en het Vliegend College tot de laatste zitting van 2027", () => {
  const amnesty = doc.berichten.find((b) => b.id === "amnesty-schrijfmarathon-2026");
  assert.ok(amnesty, "het bericht over de Schrijfmarathon ontbreekt");
  assert.equal(new URL(amnesty.link).hostname, "pers.districtantwerpen.be");
  assert.equal(amnesty.tot, "2026-12-31");
  assert.match(amnesty.tekst, /zonder inschrijving/);
  const college = doc.berichten.find((b) => b.id === "vliegend-college-2027");
  assert.ok(college, "het bericht over het Vliegend College ontbreekt");
  assert.equal(new URL(college.link).hostname, "www.antwerpen.be");
  assert.equal(college.tot, "2027-12-07");
  for (const wijk of ["Historisch centrum", "Middelheim en Tentoonstellingswijk", "Centraal station", "Het Zuid", "Luchtbal"]) assert.match(college.tekst, new RegExp(wijk), wijk);
  assert.match(college.tekst, /Inschrijven/);
  assert.equal(totTekst(college.tot), "Tot en met dinsdag 7 december 2027");
  const ids = (dag) => zichtbaarNieuws(doc.berichten, dag).map((b) => b.id);
  assert.deepEqual(ids("2026-12-05"), ["amnesty-schrijfmarathon-2026", "burgerbegroting-2027", "vliegend-college-2027"]);
  assert.deepEqual(ids("2027-01-01"), ["burgerbegroting-2027", "vliegend-college-2027"]);
  assert.deepEqual(ids("2027-12-08"), []);
});

test("een bericht verdwijnt vanzelf de dag na zijn laatste dag (Brusselse kalenderdag)", () => {
  const b = bericht({ tot: "2027-03-14" });
  assert.equal(zichtbaarNieuws([b], "2027-03-13").length, 1);
  assert.equal(zichtbaarNieuws([b], "2027-03-14").length, 1, "op de laatste dag staat het er nog");
  assert.equal(zichtbaarNieuws([b], "2027-03-15").length, 0, "de dag erna is het weg");
  // 14 maart 23:59 in Brussel is 22:59 UTC: nog de 14de. Om middernacht in Brussel begint de 15de.
  assert.equal(vandaagInBrussel(new Date("2027-03-14T22:59:59Z")), "2027-03-14");
  assert.equal(vandaagInBrussel(new Date("2027-03-14T23:00:00Z")), "2027-03-15");
  // Zomertijd: 31 juli 22:30 UTC is 1 augustus 00:30 in Brussel.
  assert.equal(vandaagInBrussel(new Date("2027-07-31T22:30:00Z")), "2027-08-01");
  assert.equal(nieuwsHtml([b], "2027-03-15"), "", "niets te tonen: de rubriek blijft verborgen");
});

test("een bericht zonder officiële bronlink wordt geweigerd", () => {
  const { link, ...zonderLink } = bericht();
  assert.ok(link);
  for (const fout of [zonderLink, bericht({ link: "" }), bericht({ link: "http://burgerbegroting.be/" }), bericht({ link: "javascript:alert(1)" }),
    bericht({ link: "burgerbegroting.be" }), bericht({ link: "https://burgerbegroting.be/?utm_source=nieuwsbrief" }), bericht({ link: "https://iemand:geheim@burgerbegroting.be/" })]) {
    assert.ok(nieuwsProblemen(fout).some((p) => /bronlink/.test(p)), JSON.stringify(fout));
    assert.deepEqual(zichtbaarNieuws([fout], "2026-12-04"), [], JSON.stringify(fout));
  }
  assert.equal(bronLink("https://burgerbegroting.be/").hostname, "burgerbegroting.be");
});

test("andere fouten houden een bericht ook tegen", () => {
  const gevallen = [
    [bericht({ tot: "2027-02-30" }), /tot/],
    [bericht({ tot: "14-03-2027" }), /tot/],
    [bericht({ titel: "" }), /titel ontbreekt/],
    [bericht({ titel: "x".repeat(91) }), /titel is te lang/],
    [bericht({ tekst: "Eén. Twee. Drie zinnen is te veel." }), /meer dan twee zinnen/],
    [bericht({ tekst: "Mail naar iemand@voorbeeld.be voor meer." }), /e-mailadres/],
    [bericht({ nagekeken: " " }), /nagekeken/],
    [bericht({ id: "Met Spaties" }), /id/],
    [bericht({ plaats: "Proefstraat 1" }), /onbekende sleutel plaats/],
  ];
  for (const [b, verwacht] of gevallen) {
    assert.ok(nieuwsProblemen(b).some((p) => verwacht.test(p)), `${JSON.stringify(b)} → ${nieuwsProblemen(b).join(", ")}`);
    assert.deepEqual(zichtbaarNieuws([b], "2026-12-04"), []);
  }
  assert.deepEqual(nieuwsProblemen(bericht()), []);
  assert.deepEqual(nieuwsProblemen(null), ["geen bericht"]);
  assert.equal(geldigeDag("2028-02-29"), true);
  assert.equal(geldigeDag("2027-02-29"), false);
  assert.equal(aantalZinnen("Bv. de Burgerbegroting, van 1 feb. tot 14 maart."), 1);
  assert.equal(aantalZinnen("Eerste zin. Tweede zin."), 2);
});

test("volgorde: eerst wat het snelst afloopt; dezelfde id maar één keer", () => {
  const later = bericht({ id: "later", tot: "2027-06-30" });
  const eerst = bericht({ id: "eerst", tot: "2027-01-31" });
  assert.deepEqual(zichtbaarNieuws([later, eerst, bericht({ id: "eerst", titel: "Dubbel" })], "2026-12-04").map((b) => `${b.id}:${b.titel}`),
    ["eerst:Doe mee aan de proefoproep", "later:Doe mee aan de proefoproep"]);
});

test("het blok: alles ontsnapt, één link per bericht naar zijn bron, de laatste dag in woorden", () => {
  const vals = bericht({ titel: "<img src=x onerror=alert(1)>", tekst: "Tekst met <script>alert(1)</script> erin." });
  const html = nieuwsHtml([vals], "2026-12-04");
  assert.match(html, /<h2 id="nieuws-titel">Nieuws<\/h2>/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img|<script/);
  const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(links, ["https://burgerbegroting.be/"]);
  assert.match(html, /target="_blank" rel="noreferrer">Meer info op burgerbegroting\.be/);
  assert.match(html, /Tot en met zondag 14 maart 2027/);
  assert.equal(nieuwsHtml([], "2026-12-04"), "");
  assert.equal(nieuwsHtml(null, "2026-12-04"), "");
});

test("toonNieuws: toont de rubriek met berichten, verbergt ze zonder (ook als het bestand niet laadt)", async () => {
  const sectie = { hidden: true, innerHTML: "" };
  const root = { getElementById: (id) => (id === "nieuws" ? sectie : null) };
  await toonNieuws({ root, fetchJson: async (url) => (url === "/nieuws.json" ? doc : null), nu: new Date("2026-12-04T09:00:00Z") });
  assert.equal(sectie.hidden, false);
  assert.match(sectie.innerHTML, /Dien je idee in voor de Burgerbegroting/);
  // De dag na het laatste bericht van het bestand.
  const laatste = doc.berichten.map((b) => b.tot).sort().at(-1);
  await toonNieuws({ root, fetchJson: async () => doc, nu: new Date(Date.parse(`${laatste}T12:00:00Z`) + 86_400_000) });
  assert.equal(sectie.hidden, true, "na de laatste dag");
  sectie.hidden = false;
  await toonNieuws({ root, fetchJson: async () => { throw new Error("weg"); } });
  assert.equal(sectie.hidden, true, "zonder bestand");
});

test("de startpagina: de rubriek staat net onder Dit weekend, met haar stijl en module", () => {
  const weekend = index.indexOf('id="dit-weekend"');
  const nieuws = index.indexOf('<section id="nieuws" class="nieuws" aria-labelledby="nieuws-titel" hidden>');
  assert.ok(weekend > 0 && nieuws > weekend && nieuws < index.indexOf('class="agenda-controls"'));
  assert.match(index, /<link rel="stylesheet" href="\/nieuws\.css" \/>/);
  assert.match(index, /<script type="module" src="\/nieuws\.js"><\/script>/);
});
