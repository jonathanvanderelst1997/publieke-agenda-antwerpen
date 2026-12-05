// Rubriek Burgerbegroting (/burgerbegroting/, site/burgerbegroting/index.html en site/burgerbegroting.js).
// Wens van de eigenaar (1 en 5 december 2026). De pagina wordt gekeurd: vindbaar vanaf de startpagina, de rubriek
// Nieuws en de sitemap; alleen officiële bronnen (https, zonder querystring) en niets van een partij of politiek; de
// cijfers kloppen met elkaar; en de stand bovenaan rekent de dagen juist in Brussel.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { PARTIJ_DOMEIN, PARTIJ_NAAM, POLITIEK_WOORD } from "../lib/politiek.mjs";
import { bbStand, dagenTussen, toonStand } from "../site/burgerbegroting.js";
import { nieuwsHtml, nieuwsProblemen } from "../site/nieuws.js";

const lees = (pad) => readFile(new URL(`../${pad}`, import.meta.url), "utf8");
const pagina = await lees("site/burgerbegroting/index.html");
const index = await lees("site/index.html");
const sitemap = await lees("site/sitemap.xml");
const nieuws = JSON.parse(await lees("site/nieuws.json"));
const zichtbareTekst = pagina
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/\s+/g, " ");

const OFFICIEEL = /(^|\.)burgerbegroting\.be$/;

test("de pagina: taal, hoofdinhoud, titel, beschrijving, canonieke link en de weg terug", () => {
  assert.match(pagina, /<html lang="nl-BE">/);
  assert.match(pagina, /<main id="main-content" class="bb-pagina">/);
  assert.match(pagina, /<a class="skip-link" href="#main-content">/);
  assert.match(pagina, /<h1>Burgerbegroting<\/h1>/);
  assert.equal((pagina.match(/<h1[\s>]/g) || []).length, 1, "één h1");
  assert.match(pagina, /<title>Burgerbegroting \| Mijn publieke agenda voor District Antwerpen<\/title>/);
  assert.match(pagina, /<meta name="description" content="[^"]{60,}"/);
  assert.match(pagina, /<link rel="canonical" href="https:\/\/mijn-publieke-agenda-voor-district\.onrender\.com\/burgerbegroting\/" \/>/);
  assert.match(pagina, /<a class="bb-terug" href="\/">/);
  // Gestructureerde gegevens (AccessGuard-nazicht 05-12-2026: "No structured data detected").
  const ld = JSON.parse(pagina.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld["@type"], "WebPage");
  assert.equal(ld.url, "https://mijn-publieke-agenda-voor-district.onrender.com/burgerbegroting/");
  assert.equal(ld.inLanguage, "nl-BE");
  assert.match(pagina, /<link rel="stylesheet" href="\/burgerbegroting\.css" \/>/);
  assert.match(pagina, /<script type="module" src="\/burgerbegroting\.js"><\/script>/);
});

test("vindbaar: op de startpagina naast Verleden, in de rubriek Nieuws en in de sitemap", () => {
  assert.match(index, /<a class="hero-burgerbegroting" href="\/burgerbegroting\/">Burgerbegroting<\/a>/);
  const bb = nieuws.berichten.find((b) => b.id === "burgerbegroting-2027");
  assert.equal(bb.rubriek, "/burgerbegroting/");
  assert.deepEqual(nieuwsProblemen(bb), []);
  const html = nieuwsHtml([bb], "2026-12-05");
  assert.match(html, /<a class="nieuws-link nieuws-rubriek" href="\/burgerbegroting\/">Alles over de Burgerbegroting/);
  assert.ok(nieuwsProblemen({ ...bb, rubriek: "/bestaat-niet/" }).some((p) => /rubriek/.test(p)), "alleen een bestaande rubriek");
  assert.ok(nieuwsProblemen({ ...bb, rubriek: "https://elders.example/" }).some((p) => /rubriek/.test(p)));
  assert.match(sitemap, /<loc>https:\/\/mijn-publieke-agenda-voor-district\.onrender\.com\/burgerbegroting\/<\/loc>/);
});

test("alleen officiële bronnen: elke link buiten de site is https, zonder querystring, op burgerbegroting.be", () => {
  const links = [...pagina.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  const extern = links.filter((l) => !l.startsWith("/") && !l.startsWith("#"));
  assert.ok(extern.length >= 10, `te weinig bronlinks: ${extern.length}`);
  for (const l of extern) {
    const url = new URL(l);
    assert.equal(url.protocol, "https:", l);
    assert.equal(url.search, "", `geen querystring: ${l}`);
    assert.match(url.hostname, OFFICIEEL, `alleen de officiële site: ${l}`);
  }
  // Elke link naar buiten opent apart en geeft geen verwijzer mee.
  for (const a of pagina.match(/<a\b[^>]*href="https:[^"]+"[^>]*>/g)) assert.match(a, /target="_blank" rel="noreferrer"/, a);
});

test("niets van een partij, geen politiek, geen e-mailadres of mandaat", () => {
  assert.doesNotMatch(zichtbareTekst, PARTIJ_NAAM);
  assert.doesNotMatch(zichtbareTekst, POLITIEK_WOORD);
  assert.doesNotMatch(zichtbareTekst, /@/);
  assert.doesNotMatch(zichtbareTekst, /\b(districtsraadslid|raadslid|schepen|districtsburgemeester|voorzitter|fractie)\b/i);
  for (const [, l] of pagina.matchAll(/href="(https:[^"]+)"/g)) assert.doesNotMatch(new URL(l).hostname, PARTIJ_DOMEIN, l);
});

test("de cijfers kloppen met elkaar: 100.000 + 1.000.000 + 1.100.000 euro = 2,2 miljoen euro", () => {
  assert.match(zichtbareTekst, /2,2 miljoen euro/);
  const samen = [...pagina.matchAll(/<dt>Samen<\/dt><dd>([\d.]+) euro<\/dd>/g)].map((m) => Number(m[1].replace(/\./g, "")));
  assert.deepEqual(samen, [100000, 1000000, 1100000]);
  assert.equal(samen.reduce((a, b) => a + b, 0), 2200000);
  assert.equal((pagina.match(/<ol class="bb-stappen">[\s\S]*?<\/ol>/)[0].match(/<li>/g) || []).length, 4, "vier stappen");
});

test("de dagen om in te dienen: dezelfde als in de rubriek Nieuws, en 1 februari 2027 is een maandag", () => {
  assert.match(pagina, /data-bb-open="2027-02-01" data-bb-sluit="2027-03-14"/);
  assert.match(zichtbareTekst, /Van maandag 1 februari tot en met zondag 14 maart 2027\./);
  const bb = nieuws.berichten.find((b) => b.id === "burgerbegroting-2027");
  assert.equal(bb.tot, "2027-03-14");
  assert.match(bb.tekst, /maandag 1 februari tot en met zondag 14 maart 2027/);
  assert.equal(new Date(Date.UTC(2027, 1, 1)).getUTCDay(), 1);
  assert.equal(new Date(Date.UTC(2027, 2, 14)).getUTCDay(), 0);
});

test("de stand: straks, open en voorbij, juist geteld", () => {
  const open = "2027-02-01";
  const sluit = "2027-03-14";
  assert.equal(dagenTussen("2027-03-27", "2027-03-29"), 2, "over de overgang naar zomertijd");
  assert.deepEqual(bbStand("2026-12-05", open, sluit), {
    fase: "straks",
    label: "Volgende ronde",
    tekst: "Nog 58 dagen, dan kan je je idee indienen.",
  });
  assert.equal(bbStand("2027-01-31", open, sluit).tekst, "Morgen kan je je idee indienen.");
  assert.equal(bbStand("2027-02-01", open, sluit).fase, "open");
  assert.equal(bbStand("2027-02-01", open, sluit).tekst, "Je kan je idee nog indienen tot en met zondag 14 maart 2027: nog 42 dagen, vandaag meegeteld.");
  assert.equal(bbStand("2027-03-13", open, sluit).tekst, "Je kan je idee nog indienen tot en met zondag 14 maart 2027: nog 2 dagen, vandaag meegeteld.");
  assert.equal(bbStand("2027-03-14", open, sluit).tekst, "Vandaag is de laatste dag om je idee in te dienen.");
  assert.equal(bbStand("2027-03-15", open, sluit).fase, "voorbij");
  assert.equal(bbStand("2027-03-15", open, sluit).label, "Afgelopen");
  for (const fout of [["2027-02-30", open, sluit], ["2026-12-05", "1/2/2027", sluit], ["2026-12-05", sluit, open]]) assert.equal(bbStand(...fout), null, fout.join(" "));
});

test("toonStand: schrijft de stand in de pagina met de Brusselse dag, en laat de pagina met rust bij een foute dag", () => {
  const maak = (open, sluit) => {
    const teller = { textContent: "" };
    const label = { textContent: "Volgende ronde" };
    const sectie = { dataset: { bbOpen: open, bbSluit: sluit }, querySelector: (s) => (s === "[data-bb-stand]" ? teller : s === "[data-bb-label]" ? label : null) };
    return { root: { querySelector: () => sectie }, sectie, teller, label };
  };
  const goed = maak("2027-02-01", "2027-03-14");
  // 14 maart 2027 23:30 in Brussel is 22:30 UTC: nog de laatste dag.
  assert.equal(toonStand({ root: goed.root, nu: new Date("2027-03-14T22:30:00Z") }).fase, "open");
  assert.equal(goed.teller.textContent, "Vandaag is de laatste dag om je idee in te dienen.");
  assert.equal(goed.label.textContent, "Nu open");
  assert.equal(goed.sectie.dataset.bbFase, "open");
  assert.equal(toonStand({ root: goed.root, nu: new Date("2027-03-14T23:00:00Z") }).fase, "voorbij");
  const fout = maak("2027-02-30", "2027-03-14");
  assert.equal(toonStand({ root: fout.root, nu: new Date("2026-12-05T12:00:00Z") }), null);
  assert.equal(fout.teller.textContent, "", "de vaste zin blijft");
  assert.equal(toonStand({ root: { querySelector: () => null } }), null, "zonder sectie");
});
