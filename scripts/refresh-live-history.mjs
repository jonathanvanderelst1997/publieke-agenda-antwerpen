import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { brusselsDate } from "../lib/html-text.mjs";
import { publiekeRuimteKrimp, updateLiveHistory, validateLiveHistory } from "../lib/live-history.mjs";
import { KRIMP_MAX_VERLIES, KRIMP_MINIMUM } from "../lib/straat-bestanden.mjs";
import {
  LIVE_HISTORY_ARCHIVE_BASELINE_FILE,
  LIVE_HISTORY_ARCHIVE_INDEX_FILE,
  historyArchiveDay,
  historyArchiveDayFile,
  historyArchiveEventsForRun,
  isHistoryArchiveDayFileName,
  scrubHistoryArchiveDay,
  updateHistoryArchiveBaseline,
  updateHistoryArchiveDay,
  updateHistoryArchiveIndex,
  updateHistoryArchiveIndexDay,
  validateHistoryArchiveBaseline,
  validateHistoryArchiveDay,
  validateHistoryArchiveIndex,
} from "../lib/live-history-archive.mjs";
import { applyPublicSpaceStreetResolution, applyWorkStreetResolution, buildStreetIndex } from "../lib/street-resolver.mjs";
import { fetchStreetFeatures } from "../site/street-source.js";
import { collectPublicSpace } from "../site/public-space-live-core.js";
import { worksExactSnapshot } from "../site/works-snapshot.js";
import { schrijfKaartUitleg } from "../lib/kaart-uitleg-refresh.mjs";
import { attachHindrance } from "../site/works-hindrance.js";
import { collectWorks } from "../site/works-core.js";
import { archiefBaselineVoorPubliek, archiefDagVoorPubliek, historiekVoorPubliek, resultaatVoorHistoriek } from "../lib/historiek-privacy.mjs";
import { opkuisHistoriekPrivacy } from "./opkuis-historiek-privacy.mjs";
import { verzamelStraatBronnen } from "./build-straat-snapshots.mjs";
import { metRegisterNummers, vormNaVerversing, werkVormDocument, werkenVoorDeSite } from "../site/werk-vorm.js";
import { KAART_UITLEG_FILE } from "../lib/kaart-uitleg-validatie.mjs";
import { gepubliceerdeWerkIds, leesWerkVorm, schrijfWerkVorm } from "../lib/werk-vorm-bestand.mjs";
import { officieleStraatnamen } from "../lib/parkeer-historiek.mjs";
import { schrijfParkeerHuisnummers, telParkeerHuisnummers } from "../lib/parkeer-huisnummers.mjs";
import { schrijfWervenNieuw } from "../lib/werven-nieuw.mjs";

const GIPOD_ORIGIN = "https://geo.api.vlaanderen.be";
const GIPOD_BBOX = "4.300791,51.175458,4.444331,51.313629";
const HINDRANCE_BBOX = "4.29,51.17,4.47,51.32";
const ASIGN_BASE = "https://geodata.antwerpen.be/arcgissql/rest/services/P_ASign/ASign/MapServer";
const DISTRICT_URL = "https://geodata.antwerpen.be/arcgissql/rest/services/P_Portal/portal_publiek2/MapServer/109/query";

function errorCode(error, fallback) {
  const code = String(error?.code || "").toLowerCase();
  return /^[a-z0-9_:-]{2,80}$/.test(code) ? code : fallback;
}

async function getJson(url, fetchImpl) {
  const response = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.code = `http_${response.status}`;
    throw error;
  }
  const json = await response.json();
  if (json?.error) {
    const error = new Error("provider error");
    error.code = "provider_error";
    throw error;
  }
  return json;
}

async function gipodCollection(collection, params, fetchImpl) {
  const first = new URL(`${GIPOD_ORIGIN}/GIPOD/ogc/features/v1/collections/${collection}/items`);
  first.search = new URLSearchParams(params);
  const features = [];
  const seen = new Set();
  let url = first.href;
  for (let page = 0; page < 20 && url; page += 1) {
    const parsed = new URL(url);
    if (
      parsed.origin !== GIPOD_ORIGIN ||
      parsed.pathname !== `/GIPOD/ogc/features/v1/collections/${collection}/items` ||
      seen.has(url)
    ) {
      const error = new Error("onverwachte paginering");
      error.code = "unexpected_pagination";
      throw error;
    }
    seen.add(url);
    const data = await getJson(url, fetchImpl);
    if (data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
      const error = new Error("ongeldige FeatureCollection");
      error.code = "invalid_feature_collection";
      throw error;
    }
    features.push(...data.features);
    const next = (data.links || []).filter((link) => link.rel === "next");
    if (next.length > 1) {
      const error = new Error("dubbele next");
      error.code = "duplicate_next";
      throw error;
    }
    url = next[0]?.href || "";
  }
  if (url) {
    const error = new Error("paginering veiligheidslimiet");
    error.code = "pagination_limit";
    throw error;
  }
  return features;
}

async function streetIndex(fetchImpl) {
  const features = await fetchStreetFeatures({ fetchImpl });
  const index = buildStreetIndex(features);
  index.features = features; // ook nodig voor de kaartjes (lib/kaart-uitleg-refresh.mjs)
  if (!index.segments.length) {
    const error = new Error("straatas leeg");
    error.code = "street_axis_empty";
    throw error;
  }
  return index;
}

async function districtGeometry(fetchImpl) {
  const url = new URL(DISTRICT_URL);
  url.search = new URLSearchParams({
    where: "districtnaam='ANTWERPEN'",
    outFields: "districtcode,districtnaam,afkorting",
    outSR: "4326",
    f: "geojson",
  });
  const data = await getJson(url, fetchImpl);
  const features = Array.isArray(data.features) ? data.features : [];
  if (features.length !== 1 || !features[0]?.geometry) {
    const error = new Error("districtsgrens niet uniek");
    error.code = "district_boundary_invalid";
    throw error;
  }
  return features[0].geometry;
}

export const ASIGN_DETAIL_BATCH_SIZE = 100;

export async function asignLayer(layer, { where, outFields, geometry = false, spatial = false }, fetchImpl) {
  const query = new URL(`${ASIGN_BASE}/${layer}/query`);
  const base = { where, f: "json" };
  if (spatial) {
    Object.assign(base, {
      geometry: GIPOD_BBOX,
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
    });
  }
  query.search = new URLSearchParams({ ...base, returnIdsOnly: "true" });
  const idData = await getJson(query, fetchImpl);
  const ids = Array.isArray(idData.objectIds) ? idData.objectIds : [];
  if (ids.length > 15_000) {
    const error = new Error("veiligheidslimiet");
    error.code = "record_limit";
    throw error;
  }
  const features = [];
  for (let offset = 0; offset < ids.length; offset += ASIGN_DETAIL_BATCH_SIZE) {
    const url = new URL(`${ASIGN_BASE}/${layer}/query`);
    url.search = new URLSearchParams({
      f: "json",
      objectIds: ids.slice(offset, offset + ASIGN_DETAIL_BATCH_SIZE).join(","),
      outFields,
      returnGeometry: String(geometry),
      outSR: "4326",
    });
    const data = await getJson(url, fetchImpl);
    if (!Array.isArray(data.features)) {
      const error = new Error("features ontbreken");
      error.code = "invalid_features";
      throw error;
    }
    features.push(...data.features);
  }
  return features;
}

// Het huisnummer uit het adressenregister dat de vorige verversing in kaart-uitleg.json bewaarde, voor de titel van een werk in
// de historiek (lijstTitel in site/werk-vorm.js: het nummer dat de kaart toont, regel van de eigenaar van 26 oktober 2026).
// Een nieuw werk krijgt het zo een dag later; dat is geen wijziging (alleenHuisnummerErbij in lib/live-history.mjs).
// Ontbreekt of faalt het bestand, dan alleen de nummers uit GIPOD.
export function werkenMetRegisterNummers(rootDir, result) {
  if (!result?.ok || !Array.isArray(result.items)) return result;
  let uitleg = null;
  try { uitleg = JSON.parse(fs.readFileSync(path.join(rootDir, "site", "sources", KAART_UITLEG_FILE), "utf8")); } catch { uitleg = null; }
  return { ...result, items: metRegisterNummers(result.items, uitleg) };
}

// `werkVorm`: { vorm, bekend } (site/sources/werk-vorm.json en de werk-ids die al gepubliceerd waren): de poort
// (werkenVoorDeSite, site/werk-vorm.js) komt direct na de straatkoppeling; de verversing legt daarna de vorm van een nieuw
// werk vast (vormNaVerversing).
export async function fetchWorksHistory({ fetch: fetchImpl = globalThis.fetch, streets, werkVorm = null } = {}) {
  try {
    const [features, district, hindrance] = await Promise.all([
      gipodCollection(
        "INNAME_PUNT",
        {
          limit: "500",
          bbox: GIPOD_BBOX,
          f: "json",
          "filter-lang": "cql2-text",
          filter: "Type IN ('Grondwerk','Werk') AND Status IN ('In uitvoering','Concreet gepland')",
        },
        fetchImpl
      ),
      districtGeometry(fetchImpl),
      gipodCollection(
        "HINDER_PUNT",
        {
          limit: "500",
          bbox: HINDRANCE_BBOX,
          f: "json",
          "filter-lang": "cql2-text",
          filter: "HindranceStatus = 'Gevalideerd'",
        },
        fetchImpl
      ),
    ]);
    const exactIds = new Set(worksExactSnapshot.exactGipodIds);
    const items = werkenVoorDeSite(applyWorkStreetResolution(attachHindrance(collectWorks(features, exactIds, district), hindrance, true), streets), werkVorm?.vorm || null, { bekend: werkVorm?.bekend || null });
    return { ok: true, items };
  } catch (error) {
    return { ok: false, items: [], errorCode: errorCode(error, "works_fetch_failed") };
  }
}

// Innames: type_dossier en innameHinder alleen voor de straatbestanden (zoals de browser ze ophaalt:
// "Dossiertype ETL", "Hinder volgens IOD: True", en "De stad verwacht hinder" op de kaart van een evenement).
// De historiek en kaart-uitleg.json krijgen ze niet: ze komen in `detail`, en dan zou elke inname één keer
// als "gewijzigd" tellen.
const IOD_VELDEN = "dossierNummer,faseId,innameId,dossierStatus,faseNaam,type_dossier,innameTypeNaam,innameBeschrijving,innameHinder,faseStartDatum,faseEindDatum";
const IOD_ALLEEN_STRAAT = Object.freeze(["type_dossier", "innameHinder"]);
export const zonderStraatVelden = (features = []) => features.map((feature) => {
  if (!feature?.attributes) return feature;
  const attributes = { ...feature.attributes };
  for (const veld of IOD_ALLEEN_STRAAT) delete attributes[veld];
  return { ...feature, attributes };
});

export async function fetchPublicSpaceHistory({ fetch: fetchImpl = globalThis.fetch, clock = () => new Date(), streets } = {}) {
  const dateSql = `DATE '${brusselsDate(clock())}'`;
  try {
    const [parking, iod22, iod23, sgw47, sgw48, district] = await Promise.all([
      asignLayer(20, {
        where: `District='ANTWERPEN' AND Einddatum >= ${dateSql} AND Status IN ('Goedgekeurd','In effect')`,
        // Postcode en uren: niet voor de historiek (lib/live-history.mjs bewaart ze niet), wel voor de
        // straatbestanden (scripts/build-straat-snapshots.mjs), zoals de browser ze ophaalt. Reden alleen intern: de
        // verversing bewaart nooit waarom er een parkeerverbod is (site/adres-privacy.js; de historiek neemt ze niet over,
        // itemVoorStraat haalt ze weg), maar hangt er een parkeerverbod mee aan zijn werfzone (werfzoneDossier,
        // parkeerverbodenAanWerfzone in site/place-core.js), zoals de browser live.
        outFields: "Dossiernummer,Locatienummer,Status,Adres,Postcode,Reden,Startdatum,Einddatum,Starttijd,Eindtijd,EnkelWeekdagen,GipodID,District",
        // De lijn van elk parkeerverbod: alleen voor het kader van een straatbestand (waar haar items liggen).
        geometry: true,
      }, fetchImpl),
      asignLayer(22, {
        where: `faseEindDatum >= ${dateSql} AND dossierStatus IN ('aanvraag_goedgekeurd','toelating_gegenereerd','toelating_geverifieerd')`,
        outFields: IOD_VELDEN,
        geometry: true,
        spatial: true,
      }, fetchImpl),
      asignLayer(23, {
        where: `faseEindDatum >= ${dateSql} AND dossierStatus IN ('aanvraag_goedgekeurd','toelating_gegenereerd','toelating_geverifieerd')`,
        outFields: IOD_VELDEN,
        geometry: true,
        spatial: true,
      }, fetchImpl),
      asignLayer(47, {
        where: `EndDate >= ${dateSql} AND status='vergund'`,
        outFields: "reference_id,phase_id,status,StartDate,EndDate",
        geometry: true,
        spatial: true,
      }, fetchImpl),
      asignLayer(48, {
        where: `EndDate >= ${dateSql} AND status='vergund'`,
        outFields: "reference_id,phase_id,status,StartDate,EndDate",
        geometry: true,
        spatial: true,
      }, fetchImpl),
      districtGeometry(fetchImpl),
    ]);
    const sgw = [
      ...sgw47.map((feature) => ({ feature, kind: "Omleiding" })),
      ...sgw48.map((feature) => ({ feature, kind: "Werfzone" })),
    ];
    const iodHistoriek = zonderStraatVelden([...iod22, ...iod23]);
    const items = collectPublicSpace({
      parkingFeatures: parking,
      iodFeatures: iodHistoriek,
      sgwFeatures: sgw,
      districtGeometry: district,
      // Officiële straatnamen, zodat "De 7 schakenpad" niet als huisnummer wegvalt (site/adres-privacy.js).
      straatnamen: streets?.byName instanceof Map ? [...streets.byName.values()].flat().map((ref) => ref?.name).filter(Boolean) : null,
    });
    // De ruwe features gaan mee voor de straatbestanden (verzamelStraatBronnen); ze komen nooit in de historiek.
    return { ok: true, items: applyPublicSpaceStreetResolution(items, streets), iodFeatures: iodHistoriek, district, features: { parking, iod: [...iod22, ...iod23], sgw } };
  } catch (error) {
    return { ok: false, items: [], errorCode: errorCode(error, "public_space_fetch_failed") };
  }
}

export async function refreshLiveHistory({
  fetch: fetchImpl = globalThis.fetch,
  // Voor de vergunningen en terrassen van de straatbestanden: een eigen tijdsgrens (refresh-fetch.mjs).
  // Zonder (zoals in de toetsen) worden ze niet opgehaald en houden de straatbestanden hun vorige stand.
  straatFetch = null,
  clock = () => new Date(),
  rootDir,
  log = console.log,
} = {}) {
  const observedAt = clock().toISOString();
  const file = path.join(rootDir, "site", "history", "live-layers.json");
  // De vaste vorm per werk (site/sources/werk-vorm.json), vóór er iets geschreven wordt: is het bestand onleesbaar of
  // ongeldig, dan stopt de verversing hier met een fout. De werken die al gepubliceerd waren (vorige historiek, archief,
  // kaart-uitleg.json en de straatbestanden: dezelfde bestanden als regel 35 van validate-data) blijven een gewone kaart
  // (regel 13).
  const werkVorm = { vorm: leesWerkVorm(rootDir), bekend: gepubliceerdeWerkIds(rootDir, { straten: true }) };
  // Eerst de bestaande historiek opkuisen (geen huisnummers in vrije tekst behalve bij een werk, een parkeerverbod alleen
  // met zijn plaats in de vorm van publiekParkeerAdres, alleen het district), ook oudere dagen
  // van het archief. Een schone historiek blijft ongemoeid; wat niet lukt, houdt de andere bestanden
  // niet tegen. Lukt het helemaal niet, dan gaat de verversing gewoon door; validate-data meldt dan
  // wat er nog opgekuist moet worden. De log toont alleen aantallen en het soort fout, nooit een stuk
  // van een bestand (de logs zijn publiek).
  try {
    const opkuis = opkuisHistoriekPrivacy({ rootDir, write: true, verwijderLeeg: false });
    const nietGeschreven = Object.keys(opkuis.nietGeschreven).length;
    const nogBevindingen = Object.values(opkuis.nogBevindingen).reduce((sum, aantal) => sum + aantal, 0);
    if (opkuis.gewijzigd.length || nietGeschreven || nogBevindingen) {
      log(JSON.stringify({ historiekOpkuis: { bestanden: opkuis.gewijzigd.length, nietGeschreven, nogBevindingen } }));
    }
  } catch (error) {
    log(JSON.stringify({ historiekOpkuis: "niet gelukt", soort: error?.name || "Error" }));
  }
  let previous = null;
  if (fs.existsSync(file)) {
    previous = JSON.parse(fs.readFileSync(file, "utf8"));
    const previousErrors = validateLiveHistory(previous);
    if (previousErrors.length) throw new Error(`bestaande live historiek ongeldig: ${previousErrors[0]}`);
  }
  let streets; let streetErrorCode=null; try{streets=await streetIndex(fetchImpl)}catch(error){streetErrorCode=errorCode(error,"street_axis_fetch_failed")} let [worksResult,publicSpaceResult]=streetErrorCode?[{ok:false,items:[],errorCode:streetErrorCode},{ok:false,items:[],errorCode:streetErrorCode}]:await Promise.all([fetchWorksHistory({fetch:fetchImpl,streets,werkVorm}),fetchPublicSpaceHistory({fetch:fetchImpl,clock,streets})]);
  // De vaste vorm van elk nieuw werk, vóór de historiek, kaart-uitleg.json en de straatbestanden, en elk werk-id dat al
  // gepubliceerd was en nog in geen lijst stond (bij gewoon: vormNaVerversing). Faalt de werkenlaag, dan komen alleen die
  // gepubliceerde id's erbij; staan ze er al, dan blijft het bestand ongewijzigd.
  const nieuweVorm = vormNaVerversing(werkVorm.vorm, worksResult.ok ? worksResult.items : [], { bekend: werkVorm.bekend });
  if (worksResult.ok || JSON.stringify(nieuweVorm) !== JSON.stringify(werkVormDocument(werkVorm.vorm))) schrijfWerkVorm(rootDir, nieuweVorm);
  // Privacy (lib/historiek-privacy.mjs): alleen district Antwerpen en geen huisnummers (behalve bij een werk en de exacte
  // plaats van een parkeerverbod, regel van de eigenaar van 26 oktober 2026), vóór het
  // vergelijken en het schrijven. Ook de vorige stand, zodat er geen massa wijzigingen ontstaat.
  const worksVoorHistoriek = resultaatVoorHistoriek(werkenMetRegisterNummers(rootDir, worksResult));
  let publicSpaceVoorHistoriek = resultaatVoorHistoriek(publicSpaceResult);
  // Verdachte krimp (publiekeRuimteKrimp in lib/live-history.mjs, #304): de laag geldt als niet geladen, voor de historiek,
  // de telling van de huisnummers, kaart-uitleg.json en de straatbestanden. Zo blijft overal de vorige stand staan, en
  // meldt source-health de laag als stale tot A-Sign weer gewoon antwoordt. In de log alleen aantallen.
  const krimp = publicSpaceVoorHistoriek?.ok
    ? publiekeRuimteKrimp(previous?.layers?.publicSpace, publicSpaceVoorHistoriek.items, { minimum: KRIMP_MINIMUM, maxVerlies: KRIMP_MAX_VERLIES })
    : null;
  if (krimp) {
    log(JSON.stringify({ publiekeRuimteKrimp: krimp, errorCode: "suspicious_drop" }));
    publicSpaceResult = { ok: false, items: [], errorCode: "suspicious_drop" };
    publicSpaceVoorHistoriek = resultaatVoorHistoriek(publicSpaceResult);
  }
  log(JSON.stringify({ historiekPrivacy: { parkeerverbodenBuitenDistrict: publicSpaceVoorHistoriek?.buitenDistrict ?? 0 } }));
  const history = updateLiveHistory(historiekVoorPubliek(previous), { observedAt, worksResult: worksVoorHistoriek, publicSpaceResult: publicSpaceVoorHistoriek });
  const errors = validateLiveHistory(history);
  if (errors.length) throw new Error(`live historiek ongeldig: ${errors[0]}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(history, null, 2)}\n`, "utf8");

  const archiveBaselineFile = path.join(rootDir, LIVE_HISTORY_ARCHIVE_BASELINE_FILE);
  const archiveIndexFile = path.join(rootDir, LIVE_HISTORY_ARCHIVE_INDEX_FILE);
  const archiveDayPath = historyArchiveDayFile(historyArchiveDay(observedAt));
  const archiveDayFile = path.join(rootDir, archiveDayPath);
  const readJsonIfPresent = (target) => fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, "utf8")) : null;

  const previousBaseline = archiefBaselineVoorPubliek(readJsonIfPresent(archiveBaselineFile));
  const previousIndex = readJsonIfPresent(archiveIndexFile);
  const previousDay = archiefDagVoorPubliek(readJsonIfPresent(archiveDayFile));
  const baseline = updateHistoryArchiveBaseline(previousBaseline, history);
  const dayDocument = updateHistoryArchiveDay(
    previousDay,
    observedAt,
    historyArchiveEventsForRun(history, baseline)
  );
  let archiveIndex = updateHistoryArchiveIndex(previousIndex, { observedAt, baseline, dayDocument });
  // Oudere dagen: parkeerverboden opkuisen (geen huisnummers, geen foute weekdagregel). Alleen een
  // dag die echt verandert, wordt herschreven; daarna is dit bij elke verversing een no-op.
  const archiveDir = path.dirname(archiveBaselineFile);
  const olderDays = [];
  for (const name of fs.existsSync(archiveDir) ? fs.readdirSync(archiveDir).sort() : []) {
    const target = path.join(archiveDir, name);
    if (!isHistoryArchiveDayFileName(name) || target === archiveDayFile) continue;
    // Een kapotte oudere dag houdt de verversing niet tegen: de opkuis hierboven meldt hem al als
    // aantal (nietGeschreven). De fout zelf komt nooit in de log: JSON.parse zet er een stuk van de
    // inhoud in, en de logs zijn publiek.
    let before;
    try { before = readJsonIfPresent(target); } catch { continue; }
    const after = scrubHistoryArchiveDay(before);
    if (after === before) continue;
    olderDays.push([target, after]);
    archiveIndex = updateHistoryArchiveIndexDay(archiveIndex, after);
  }
  const archiveErrors = [
    ...validateHistoryArchiveBaseline(baseline),
    ...validateHistoryArchiveDay(dayDocument),
    ...olderDays.flatMap(([, document]) => validateHistoryArchiveDay(document)),
    ...validateHistoryArchiveIndex(archiveIndex),
  ];
  if (archiveErrors.length) throw new Error(`live historiekarchief ongeldig: ${archiveErrors[0]}`);

  fs.mkdirSync(path.dirname(archiveBaselineFile), { recursive: true });
  fs.writeFileSync(archiveBaselineFile, `${JSON.stringify(baseline, null, 2)}\n`, "utf8");
  fs.writeFileSync(archiveIndexFile, `${JSON.stringify(archiveIndex, null, 2)}\n`, "utf8");
  if (dayDocument.events.length > 0 || previousDay) {
    fs.writeFileSync(archiveDayFile, `${JSON.stringify(dayDocument, null, 2)}\n`, "utf8");
  }
  for (const [target, document] of olderDays) fs.writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`, "utf8");

  // Parkeerverboden zonder huisnummer: tellen waarom (lib/parkeer-huisnummers.mjs). Alleen nu kan dat: het adres van de
  // bron staat nergens in de repo. In het bestand en in de log (publiek) alleen codes en aantallen, nooit een straat, een
  // nummer of een reden. Laadde de laag niet, dan blijft de vorige telling staan. Faalt het, dan gaat de verversing door.
  try {
    if (publicSpaceResult.ok && history.layers.publicSpace.status === "ok") {
      const telling = telParkeerHuisnummers({ items: history.layers.publicSpace.items, parkingFeatures: publicSpaceResult.features?.parking, straatnamen: officieleStraatnamen(), observedAt });
      schrijfParkeerHuisnummers({ rootDir, document: telling });
      log(JSON.stringify({ parkeerHuisnummers: { totaal: telling.totaal, metNummer: telling.metNummer, zonderNummer: telling.zonderNummer, redenen: telling.redenen } }));
    }
  } catch (error) {
    log(JSON.stringify({ parkeerHuisnummers: "niet gelukt", soort: error?.name || "Error" }));
  }

  // De nieuwe werven van de laatste zeven dagen (lib/werven-nieuw.mjs), uit het archief dat hierboven geschreven werd. Laadde
  // de werkenlaag niet, dan blijft het vorige bestand staan; faalt het, dan gaat de verversing door. In de log alleen aantallen.
  try {
    const werven = schrijfWervenNieuw({ rootDir, observedAt, worksLayer: history.layers.works });
    log(JSON.stringify({ wervenNieuw: werven.geschreven ? { nieuw: werven.nieuw, begint: werven.begint } : werven.reden }));
  } catch (error) {
    log(JSON.stringify({ wervenNieuw: "niet gelukt", soort: error?.name || "Error" }));
  }

  await schrijfKaartUitleg({ rootDir, works: worksResult, publicSpace: publicSpaceResult, streetFeatures: streets?.features, fetch: fetchImpl, clock, log });

  // De items per straat zoals de browser ze maakt, plus vergunningen en terrassen, voor de straatbestanden
  // (scripts/build-straat-snapshots.mjs verdeelt ze op het einde van npm run refresh). Faalt dit, dan
  // houden de straatbestanden hun vorige stand.
  await verzamelStraatBronnen({ rootDir, observedAt, worksResult, publicSpaceResult, streetFeatures: streets?.features, fetch: straatFetch, log, werkVorm: nieuweVorm });

  // Bewust geen stap voor het Inzageloket (omgevingsloketinzage.omgeving.vlaanderen.be): robots.txt verbiedt
  // elke bot ("Disallow: /") en een Anubis-botcontrole staat voor elke pagina en voor de API. Die controle
  // omzeilen doen we niet. site/sources/inzage-status.json wordt met de hand bijgehouden (site/inzage-status.js).

  log(JSON.stringify({
    observedAt,
    worksStatus: history.layers.works.status,
    worksCount: history.layers.works.count,
    publicSpaceStatus: history.layers.publicSpace.status,
    publicSpaceCount: history.layers.publicSpace.count,
    changes: history.changes.filter((entry) => entry.observedAt === observedAt).length,
    archivedChanges: dayDocument.events.length,
  }));
  return history;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  refreshLiveHistory({ rootDir }).catch((error) => {
    console.error(error?.message || String(error));
    process.exitCode = 1;
  });
}
