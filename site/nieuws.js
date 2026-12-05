// Rubriek "Nieuws" op de startpagina: oproepen zonder vaste plaats of dag, zoals de Burgerbegroting.
//
// Wens van de eigenaar (1 en 4 december 2026): een oproep die niet op één plaats doorgaat, hoort niet in de agenda
// maar "gewoon zo bij nieuws". De berichten staan in site/nieuws.json, één regel per bericht: een titel, één of twee
// korte zinnen, de officiële bron (https) en de laatste dag. De dag na die laatste dag verdwijnt een bericht vanzelf;
// "vandaag" is de kalenderdag in Europe/Brussels, ook in de browser. Een bericht met een fout (geen bron, geen geldige
// dag, te lang, een onbekend veld) komt er nooit op. tests/nieuws.test.mjs keurt het bestand, ook op partijpolitiek
// (lib/politiek.mjs): op deze agenda komt niets van een partij.
//
// Zuiver tot aan toonNieuws: geen netwerk en geen DOM, zodat de toetsen alles zonder browser nakijken.

export const NIEUWS_BESTAND = "/nieuws.json";
export const TITEL_MAX = 90;
export const TEKST_MAX = 300;

const DAG = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLEUTELS = new Set(["id", "titel", "tekst", "link", "tot", "nagekeken", "rubriek"]);
// Een bericht mag naar een eigen rubriek op deze site wijzen (veld "rubriek"), maar alleen naar een die bestaat.
export const RUBRIEKEN = Object.freeze({ "/burgerbegroting/": "Alles over de Burgerbegroting" });
const WEEKDAGEN = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const tekstVan = (v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

// De kalenderdag in Brussel (JJJJ-MM-DD), los van de klok van het toestel.
export function vandaagInBrussel(nu = new Date()) {
  const delen = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(nu)
      .map((deel) => [deel.type, deel.value])
  );
  return `${delen.year}-${delen.month}-${delen.day}`;
}

// Een echte dag: 2027-02-30 of 2027-13-01 tellen niet.
export function geldigeDag(dag) {
  if (!DAG.test(String(dag ?? ""))) return false;
  const [jaar, maand, dagNr] = dag.split("-").map(Number);
  const t = new Date(Date.UTC(jaar, maand - 1, dagNr));
  return t.getUTCFullYear() === jaar && t.getUTCMonth() === maand - 1 && t.getUTCDate() === dagNr;
}

// De bronlink als URL, of null: alleen https, met een host, zonder gebruikersnaam of wachtwoord en zonder
// querystring (een trackinglink draagt die).
export function bronLink(link) {
  if (typeof link !== "string" || !link.trim()) return null;
  let url;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.search) return null;
  return url;
}

// Zinnen tellen: een punt, uitroepteken of vraagteken op het einde, of gevolgd door een hoofdletter of cijfer.
// "bv. de" of "1 feb. tot" tellen dus niet als nieuwe zin.
export function aantalZinnen(tekst) {
  const t = tekstVan(tekst);
  if (!t) return 0;
  return (t.match(/[.!?](?=\s+[A-ZÀ-Ý0-9„"']|\s*$)/g) || []).length || 1;
}

// Wat er mis is met één bericht; leeg = in orde.
export function nieuwsProblemen(bericht) {
  if (!bericht || typeof bericht !== "object" || Array.isArray(bericht)) return ["geen bericht"];
  const problemen = [];
  for (const sleutel of Object.keys(bericht)) if (!SLEUTELS.has(sleutel)) problemen.push(`onbekende sleutel ${sleutel}`);
  if (!ID.test(String(bericht.id ?? ""))) problemen.push("id ontbreekt of is ongeldig (kleine letters, cijfers en streepjes)");
  const titel = tekstVan(bericht.titel);
  if (!titel) problemen.push("titel ontbreekt");
  else if (titel.length > TITEL_MAX) problemen.push(`titel is te lang (hoogstens ${TITEL_MAX} tekens)`);
  const tekst = tekstVan(bericht.tekst);
  if (!tekst) problemen.push("tekst ontbreekt");
  else {
    if (tekst.length > TEKST_MAX) problemen.push(`tekst is te lang (hoogstens ${TEKST_MAX} tekens)`);
    if (aantalZinnen(tekst) > 2) problemen.push("tekst heeft meer dan twee zinnen");
  }
  if (/@/.test(`${titel} ${tekst}`)) problemen.push("titel of tekst bevat een e-mailadres");
  if (!bronLink(bericht.link)) problemen.push("geen officiële bronlink (https, zonder querystring)");
  if (!geldigeDag(bericht.tot)) problemen.push("tot ontbreekt of is geen geldige dag (JJJJ-MM-DD)");
  if (!tekstVan(bericht.nagekeken)) problemen.push("nagekeken ontbreekt (waar en wanneer de feiten nagekeken zijn)");
  if ("rubriek" in bericht && !Object.hasOwn(RUBRIEKEN, bericht.rubriek)) problemen.push("rubriek is geen bestaande rubriek van deze site");
  return problemen;
}

// De berichten die vandaag op de site horen: zonder fout en hun laatste dag nog niet voorbij. Zelfde id: het eerste
// telt. Eerst wat het snelst afloopt.
export function zichtbaarNieuws(berichten, vandaag) {
  if (!Array.isArray(berichten) || !geldigeDag(vandaag)) return [];
  const gezien = new Set();
  const goed = [];
  for (const bericht of berichten) {
    if (nieuwsProblemen(bericht).length || bericht.tot < vandaag || gezien.has(bericht.id)) continue;
    gezien.add(bericht.id);
    goed.push(bericht);
  }
  return goed.sort((a, b) => a.tot.localeCompare(b.tot) || tekstVan(a.titel).localeCompare(tekstVan(b.titel), "nl"));
}

// "Tot en met zondag 14 maart 2027".
export function totTekst(dag) {
  if (!geldigeDag(dag)) return "";
  const [jaar, maand, dagNr] = dag.split("-").map(Number);
  const weekdag = WEEKDAGEN[new Date(Date.UTC(jaar, maand - 1, dagNr)).getUTCDay()];
  return `Tot en met ${weekdag} ${dagNr} ${MAANDEN[maand - 1]} ${jaar}`;
}

// "Meer info op burgerbegroting.be".
export function linkTekst(link) {
  const url = bronLink(link);
  return url ? `Meer info op ${url.hostname.replace(/^www\./, "")}` : "";
}

export function berichtHtml(bericht) {
  const url = bronLink(bericht.link);
  return `<li class="nieuws-bericht cat-calls" data-nieuws-id="${esc(bericht.id)}">`
    + `<p class="nieuws-tot">${esc(totTekst(bericht.tot))}</p>`
    + `<h3 class="nieuws-bericht-titel">${esc(tekstVan(bericht.titel))}</h3>`
    + `<p class="nieuws-tekst">${esc(tekstVan(bericht.tekst))}</p>`
    + `<a class="nieuws-link" href="${esc(url.href)}" target="_blank" rel="noreferrer">${esc(linkTekst(bericht.link))}<span aria-hidden="true">↗</span></a>`
    + (Object.hasOwn(RUBRIEKEN, bericht.rubriek ?? "")
      ? `<a class="nieuws-link nieuws-rubriek" href="${esc(bericht.rubriek)}">${esc(RUBRIEKEN[bericht.rubriek])}<span aria-hidden="true">→</span></a>`
      : "")
    + `</li>`;
}

// Het hele blok voor vandaag, of "" als er niets te tonen is (dan blijft de rubriek verborgen).
export function nieuwsHtml(berichten, vandaag) {
  const zichtbaar = zichtbaarNieuws(berichten, vandaag);
  if (!zichtbaar.length) return "";
  return `<div class="nieuws-kop"><h2 id="nieuws-titel">Nieuws</h2><p>Oproepen zonder vaste plaats of dag, met de officiële bron.</p></div>`
    + `<ul class="nieuws-lijst">${zichtbaar.map(berichtHtml).join("")}</ul>`;
}

export async function toonNieuws({
  root = document,
  fetchJson = (url) => fetch(url, { headers: { Accept: "application/json" }, cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)),
  nu = new Date(),
} = {}) {
  const sectie = root.getElementById("nieuws");
  if (!sectie) return;
  try {
    const doc = await fetchJson(NIEUWS_BESTAND);
    const html = nieuwsHtml(doc?.berichten, vandaagInBrussel(nu));
    if (!html) {
      sectie.hidden = true;
      return;
    }
    sectie.innerHTML = html;
    sectie.hidden = false;
  } catch {
    // Zonder bestand blijft de rubriek verborgen; de rest van de startpagina staat er altijd.
    sectie.hidden = true;
  }
}

if (typeof document !== "undefined") toonNieuws();
