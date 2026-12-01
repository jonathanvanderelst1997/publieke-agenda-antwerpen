// Gekende plaatsen zonder huisnummer in district Antwerpen: parken, pleinen en buurten, elk met haar postcode.
// Puur: geen klok, geen netwerk.
//
// Waarom. De levering van de districtskalender via de Brain Gateway (contract C6) eiste tot 01-12-2026 bij elke plaats
// een straat met huisnummer. Een activiteit in het Kielpark of in een hele buurt kon er daardoor niet bij, ook al is een
// park een plaats. Sinds 01-12-2026 mag de plaats ook een gekende plaats uit deze vaste lijst zijn, met haar postcode:
// "Kielpark, 2020 Antwerpen", "Park Spoor Noord, 2060 Antwerpen", "buurt Schipperskwartier, 2000 Antwerpen" (een buurt
// altijd met "buurt" of "wijk" ervoor, zodat ze nooit met een straat verward wordt; daarna mag een vertrekpunt staan).
// Een gewone straat zonder huisnummer, een park buiten het district of een andere postcode blijft geweigerd.
//
// Dezelfde lijst en dezelfde regel als src/publieke-agenda/gekende-plaatsen.ts in de Brain Gateway: wie hier iets
// toevoegt, doet het daar ook (en omgekeerd), anders weigert deze kant wat de Gateway levert.
export const DISTRICT_POSTCODES_GEKEND = Object.freeze(["2000", "2018", "2020", "2030", "2050", "2060"]);

const p = (naam, soort, postcode, ook = []) => Object.freeze({ naam, soort, postcode, ook: Object.freeze([...ook]) });

export const GEKENDE_PLAATSEN = Object.freeze([
  // Parken
  p("Stadspark", "park", "2018"),
  p("Kielpark", "park", "2020"),
  p("Park Spoor Noord", "park", "2060", ["Spoor Noord"]),
  p("Nachtegalenpark", "park", "2020"),
  p("Middelheimpark", "park", "2020", ["Park Middelheim"]),
  p("Park Den Brandt", "park", "2020", ["Den Brandt"]),
  p("Harmoniepark", "park", "2018"),
  p("Koning Albertpark", "park", "2018", ["Albertpark"]),
  p("Tampicopark", "park", "2030"),
  p("Bloementuin Linkeroever", "park", "2050"),
  p("Sint-Annabos", "park", "2050"),
  // Pleinen
  p("Groenplaats", "plein", "2000"),
  p("Grote Markt", "plein", "2000"),
  p("Theaterplein", "plein", "2000"),
  p("Steenplein", "plein", "2000"),
  p("Sint-Jansvliet", "plein", "2000"),
  p("Vrijdagmarkt", "plein", "2000"),
  p("Conscienceplein", "plein", "2000", ["Hendrik Conscienceplein"]),
  p("Sint-Andriesplaats", "plein", "2000"),
  p("Marnixplaats", "plein", "2000"),
  p("Mechelseplein", "plein", "2000"),
  p("Falconplein", "plein", "2000"),
  p("Koningin Astridplein", "plein", "2018", ["Astridplein"]),
  p("Dageraadplaats", "plein", "2018"),
  p("Draakplaats", "plein", "2018"),
  p("De Coninckplein", "plein", "2060"),
  p("Sint-Jansplein", "plein", "2060"),
  p("Stuivenbergplein", "plein", "2060"),
  p("Damplein", "plein", "2060"),
  p("Frederik van Eedenplein", "plein", "2050"),
  // Buurten: altijd met "buurt" of "wijk" ervoor
  p("Schipperskwartier", "buurt", "2000"),
  p("Eilandje", "buurt", "2000", ["het Eilandje"]),
  p("Sint-Andries", "buurt", "2000"),
  p("Historisch Centrum", "buurt", "2000"),
  p("Zuid", "buurt", "2000", ["het Zuid"]),
  p("Nieuw Zuid", "buurt", "2000"),
  p("Seefhoek", "buurt", "2060"),
  p("Stuivenberg", "buurt", "2060"),
  p("Dam", "buurt", "2060"),
  p("Amandus-Atheneum", "buurt", "2060"),
  p("Haringrode", "buurt", "2018"),
  p("Harmonie", "buurt", "2018"),
  p("Kiel", "buurt", "2020"),
  p("Tentoonstellingswijk", "buurt", "2020"),
  p("Middelheim", "buurt", "2020"),
  p("Linkeroever", "buurt", "2050"),
  p("Luchtbal", "buurt", "2030"),
]);

const plat = (waarde) => String(waarde ?? "")
  .normalize("NFKD")
  .replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .replace(/[‐-―]/g, "-")
  .replace(/\s+/g, " ")
  .trim();

const BUURTWOORD = /^(?:de |het )?(?:buurt|wijk)\s+/;

// De gekende plaats waarmee deze plaats begint, als haar laatste (en enige) postcode die van die plaats is; anders null.
export function gekendePlaatsIn(tekst) {
  const schoon = String(tekst ?? "").replace(/[ \s]+/g, " ").trim();
  if (schoon.length < 8 || schoon.length > 300) return null;
  const postcodes = [...schoon.matchAll(/\b(\d{4})\b/g)].map((treffer) => treffer[1]);
  const postcode = postcodes.at(-1);
  if (!postcode || !DISTRICT_POSTCODES_GEKEND.includes(postcode) || postcodes.some((code) => code !== postcode)) return null;
  const eerste = /^([^,(]+)/.exec(schoon)?.[1]?.trim() ?? "";
  const kop = plat(eerste).replace(/\s+\d{4}(?:\s+\p{L}+)?$/u, "").trim();
  const buurt = BUURTWOORD.test(kop);
  const naam = kop.replace(BUURTWOORD, "").trim();
  const plaats = GEKENDE_PLAATSEN.find((een) => (een.soort === "buurt") === buurt && [een.naam, ...een.ook].map(plat).includes(naam));
  return plaats && plaats.postcode === postcode ? plaats : null;
}
