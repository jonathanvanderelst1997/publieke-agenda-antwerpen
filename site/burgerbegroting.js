// Rubriek Burgerbegroting (/burgerbegroting/): de stand bovenaan de pagina.
//
// De pagina noemt de eerste en de laatste dag om een idee in te dienen (data-bb-open en data-bb-sluit, JJJJ-MM-DD). Deze
// module zegt in gewone woorden waar we vandaag staan: hoeveel dagen nog tot het indienen opent, hoeveel dagen het nog
// open is, of dat het voorbij is. "Vandaag" is de kalenderdag in Europe/Brussels, zoals in de rubriek Nieuws
// (site/nieuws.js). Zonder JavaScript of met een foute dag blijft de vaste zin op de pagina staan en verandert er niets.
//
// Zuiver tot aan toonStand: geen netwerk en geen DOM, zodat tests/burgerbegroting.test.mjs alles zonder browser nakijkt.

import { geldigeDag, totTekst, vandaagInBrussel } from "./nieuws.js";

const DAG_MS = 24 * 60 * 60 * 1000;

// Dagen tussen twee kalenderdagen (JJJJ-MM-DD), los van zomer- of wintertijd.
export function dagenTussen(van, tot) {
  const [j1, m1, d1] = van.split("-").map(Number);
  const [j2, m2, d2] = tot.split("-").map(Number);
  return Math.round((Date.UTC(j2, m2 - 1, d2) - Date.UTC(j1, m1 - 1, d1)) / DAG_MS);
}

const dagen = (n) => (n === 1 ? "1 dag" : `${n} dagen`);

// De stand op een dag: { fase, label, tekst }, of null als een van de dagen niet klopt.
// fase: "straks" (vóór de eerste dag), "open" (van de eerste tot en met de laatste dag), "voorbij" (daarna).
export function bbStand(vandaag, open, sluit) {
  if (!geldigeDag(vandaag) || !geldigeDag(open) || !geldigeDag(sluit) || sluit < open) return null;
  const laatste = totTekst(sluit).replace(/^Tot en met /, "");
  if (vandaag < open) {
    const n = dagenTussen(vandaag, open);
    return {
      fase: "straks",
      label: "Volgende ronde",
      tekst: n === 1 ? "Morgen kan je je idee indienen." : `Nog ${dagen(n)}, dan kan je je idee indienen.`,
    };
  }
  if (vandaag <= sluit) {
    const n = dagenTussen(vandaag, sluit);
    return {
      fase: "open",
      label: "Nu open",
      tekst: n === 0 ? "Vandaag is de laatste dag om je idee in te dienen." : `Je kan je idee nog indienen tot en met ${laatste}: nog ${dagen(n + 1)}, vandaag meegeteld.`,
    };
  }
  return {
    fase: "voorbij",
    label: "Afgelopen",
    tekst: `Ideeën indienen kon tot en met ${laatste}. Wat er nu gebeurt, staat op burgerbegroting.be.`,
  };
}

export function toonStand({ root = document, nu = new Date() } = {}) {
  const sectie = root.querySelector("[data-bb-open][data-bb-sluit]");
  if (!sectie) return null;
  const stand = bbStand(vandaagInBrussel(nu), sectie.dataset.bbOpen, sectie.dataset.bbSluit);
  if (!stand) return null;
  const teller = sectie.querySelector("[data-bb-stand]");
  const label = sectie.querySelector("[data-bb-label]");
  if (teller) teller.textContent = stand.tekst;
  if (label) label.textContent = stand.label;
  sectie.dataset.bbFase = stand.fase;
  return stand;
}

if (typeof document !== "undefined") toonStand();
