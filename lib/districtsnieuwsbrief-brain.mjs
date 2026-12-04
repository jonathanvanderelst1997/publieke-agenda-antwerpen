// De nieuwsbrief van district Antwerpen ("Wat beleef je in district Antwerpen?"), zoals de eigenaar ze in zijn
// postbus kreeg, via de Brain Gateway (contract C7, sinds 03-12-2026). Puur: geen klok, geen netwerk.
//
// Waarom. Sinds 23-10-2026 weigert www.antwerpen.be elke automatische lezer, en sinds 03-12-2026 vraagt de
// districtskalender een aanmelding. Er wordt niets omzeild. Wat wel kan: het district stuurt dezelfde activiteiten in
// zijn nieuwsbrief. Brain leest die nieuwsbrief in de postbus van de eigenaar, zet alleen wat zeker is (één dag, een
// exact adres met huisnummer en postcode in het district, zoals de nieuwsbrief het zelf schrijft, geen inschrijving,
// niet volzet, geen politiek) in een klein JSON-bestand op de Gateway, en deze bron leest dat bestand naast de
// districtskalender van Brain (lib/districtskalender-brain.mjs, contract C6).
//
// Wat erin staat (en niets meer): titel, begin, einde, de plaats met straat, huisnummer en postcode, het onderwerp
// van de nieuwsbrief en de dag waarop ze binnenkwam. Geen link (de links in een nieuwsbrief dragen de persoonlijke
// code van de ontvanger), geen beschrijving, geen persoon, geen mailadres. Een levering die hier niet door komt,
// wordt in haar geheel geweigerd.
import { normalized } from "./event-contract.mjs";
import { isValidIsoDate } from "./html-text.mjs";
import { DISTRICT_POSTCODES } from "./districtskalender-brain.mjs";

export const DEFAULT_DISTRICTSNIEUWSBRIEF_URL = "https://project-brain-gateway.onrender.com/v1/publiek/publieke-agenda/districtsnieuwsbrief.json";
export const NIEUWSBRIEF_BRON = "Nieuwsbrief van district Antwerpen";
export const MAX_NIEUWSBRIEF_ITEMS = 200;
export const MAX_NIEUWSBRIEF_BYTES = 64 * 1024;
// Het begin van de id: binnen de bron district-kalender (lib/source-feed.mjs, idPrefix "district-kal-").
export const NIEUWSBRIEF_ID_PREFIX = "district-kal-nb-";
const CALENDAR_URL = "https://www.antwerpen.be/info/5efb0477b118f7b19c627b69/wat-beleef-je-in-district-antwerpen";
const TOP_KEYS = ["schema_version", "generated_on", "items"];
const ITEM_KEYS = ["id", "title", "start", "end", "all_day", "place", "postcode", "source", "newsletter", "sent_on"];
const DATE_OR_DATETIME = /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d)?$/;
const PHONE = [/(?:\+|\b00)\s?\d{2}[\s./-]?\(?\d{1,4}\)?(?:[\s./-]?\d{2,4}){2,4}\b/, /\b0\d{1,3}(?:[\s./-]\d{2,3}){2,3}\b/, /\b0\d{8,9}\b/];
const LINK = /\b(?:https?:\/\/|www\.)|\b[a-z0-9-]+\.(?:be|com|org|net|eu|nl)\b/i;

const validDateTime = (value) => typeof value === "string" && DATE_OR_DATETIME.test(value) && isValidIsoDate(value.slice(0, 10));

// Strikte validatie van één levering. Geeft { ok, errors } met korte foutcodes per item, nooit de waarde zelf.
export function validateDistrictsnieuwsbriefFeed(payload, { byteLength = 0 } = {}) {
  const errors = [];
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return { ok: false, errors: ["geen object"] };
  if (byteLength > MAX_NIEUWSBRIEF_BYTES) errors.push("groter dan 64 KB");
  for (const key of Object.keys(payload)) if (!TOP_KEYS.includes(key)) errors.push(`onbekende sleutel ${key}`);
  if (payload.schema_version !== 1) errors.push("schema_version");
  if (typeof payload.generated_on !== "string" || !isValidIsoDate(payload.generated_on)) errors.push("generated_on");
  if (!Array.isArray(payload.items) || payload.items.length > MAX_NIEUWSBRIEF_ITEMS) return { ok: false, errors: [...errors, "items"] };
  const ids = new Set();
  payload.items.forEach((item, index) => {
    const at = `items[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) { errors.push(`${at}: geen object`); return; }
    for (const key of Object.keys(item)) if (!ITEM_KEYS.includes(key)) errors.push(`${at}: onbekende sleutel`);
    for (const key of ITEM_KEYS) if (!(key in item)) errors.push(`${at}: ${key} ontbreekt`);
    if (typeof item.id !== "string" || !/^[a-f0-9]{64}$/.test(item.id) || ids.has(item.id)) errors.push(`${at}: id`);
    ids.add(item.id);
    if (typeof item.title !== "string" || !item.title.trim() || item.title.length > 160) errors.push(`${at}: title`);
    if (!validDateTime(item.start)) errors.push(`${at}: start`);
    if (item.end !== null && (!validDateTime(item.end) || String(item.end).slice(0, 10) < String(item.start).slice(0, 10))) errors.push(`${at}: end`);
    if (typeof item.all_day !== "boolean" || item.all_day !== (String(item.start).length === 10)) errors.push(`${at}: all_day`);
    if (!DISTRICT_POSTCODES.includes(item.postcode)) errors.push(`${at}: postcode`);
    if (typeof item.place !== "string" || item.place.length < 8 || item.place.length > 300
      || !new RegExp(`\\b${item.postcode}\\b`).test(item.place) || !/\p{L}{3,}\.?\s\d{1,4}/u.test(item.place)) errors.push(`${at}: place`);
    if (item.source !== NIEUWSBRIEF_BRON) errors.push(`${at}: source`);
    if (typeof item.newsletter !== "string" || !item.newsletter.trim() || item.newsletter.length > 200) errors.push(`${at}: newsletter`);
    if (typeof item.sent_on !== "string" || !isValidIsoDate(item.sent_on)) errors.push(`${at}: sent_on`);
    for (const text of [item.title, item.place, item.newsletter]) {
      if (typeof text !== "string") continue;
      if (text.includes("@") || PHONE.some((pattern) => pattern.test(text))) errors.push(`${at}: persoonsgegeven`);
      if (LINK.test(text)) errors.push(`${at}: link`);
    }
  });
  return { ok: errors.length === 0, errors };
}

function hourLabel(time) {
  const [hours, minutes] = time.split(":");
  return minutes === "00" ? String(Number(hours)) : `${Number(hours)}.${minutes}`;
}

function dagLabel(iso) {
  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;
}

// Het item zoals de agenda het kent, binnen de bron district-kalender: dezelfde activiteiten van hetzelfde district.
export function itemFromNieuwsbrief(item, { retrievedAt }) {
  const date = item.start.slice(0, 10);
  const startTime = item.start.length > 10 ? item.start.slice(11, 16) : null;
  const endDatePart = item.end ? item.end.slice(0, 10) : null;
  const endDate = endDatePart && endDatePart > date ? endDatePart : null;
  const endTime = startTime && item.end && item.end.length > 10 && !endDate && item.end.slice(11, 16) > startTime ? item.end.slice(11, 16) : null;
  const externalId = `nb-${item.id.slice(0, 24)}`;
  return {
    id: `${NIEUWSBRIEF_ID_PREFIX}${item.id.slice(0, 24)}-${date}`,
    externalId,
    title: item.title.trim(),
    theme: "Activiteit",
    className: "activity",
    date,
    endDate,
    timeSlot: startTime ?? "Info",
    timeText: startTime ? (endTime ? `${hourLabel(startTime)} tot ${hourLabel(endTime)} uur` : `${hourLabel(startTime)} uur`) : "",
    location: item.place.trim(),
    postcodes: [item.postcode],
    info: `Uit de nieuwsbrief van district Antwerpen van ${dagLabel(item.sent_on)}.`,
    kind: "activity",
    sourceUrl: CALENDAR_URL,
    retrievedAt,
    reviewRequired: false,
  };
}

// Dezelfde activiteit op dezelfde dag staat al in de districtskalender van Brain: niet nog eens.
export function sleutel(title, date) {
  return `${normalized(title)}|${date}`;
}
