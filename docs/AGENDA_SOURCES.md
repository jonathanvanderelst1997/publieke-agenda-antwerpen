# Automatische bronnen van de publieke agenda

De agenda vult zich uit officiële, publieke bronnen. District en stad zijn twee aparte groepen,
in de data én op de site. Handmatige items in `site/agenda.js` blijven bestaan, maar een item uit een
automatische bron gaat voor.

## Bronnen

| sourceId | Groep | Wat | Hoe |
|---|---|---|---|
| `district-kalender` | district | "Wat beleef je in district Antwerpen?" | publieke portaal-API van antwerpen.be (`page-content-by-uuid/5efb0477b118f7b19c627b69`), hoogstens 2 verzoeken per ronde. Weigert die site (sinds 23-10-2026), dan de districtskalender zoals de eigenaar ze op zijn tik in zijn eigen browser las, via de Brain Gateway (`/v1/publiek/publieke-agenda/districtskalender.json`, `lib/districtskalender-brain.mjs`): alleen een exact adres met huisnummer in het district, of sinds 01-12-2026 een gekend park, plein of buurt uit de vaste lijst (`lib/gekende-plaatsen.mjs`) met haar postcode; elk item met een officiële pagina (ontmoetingscentrum, persbericht van het district of de Burgerbegroting) opnieuw nagekeken op titel, dag en adres. Vraagt een item inschrijving, dan leest de bezoeker hoe (via mail of via de link), krijgt hij de inschrijfpagina als link en dat het niet volzet was toen het nagekeken werd; zonder link of met een pagina die volzet zegt, valt het weg |
| `district-nieuws` | district | nieuwsartikels van district Antwerpen | publiek nieuwskanaal; alleen een tabel (datum/uur/locatie) of een regel "Wanneer:", "Datum:" of een blok "Praktisch" telt, en alleen tussen de artikeldatum en `publishUntil` |
| `district-gipod-evenementen` | district | publieke evenementen en operationele speelstraten op openbaar domein; **levert in de praktijk niets** | GIPOD `INNAME_PUNT`, standaard 365 dagen vooruit; alleen actuele/geplande `Evenement`-records met exact punt in District Antwerpen. Gewone evenementen blijven conservatief; `Speelstraat` telt alleen met concrete districtsstraat en een periode van maximaal 14 dagen. Stad Antwerpen zet in GIPOD alleen markten en ambulante handel; echte evenementen (feest/kermis, sport) staan er alleen van buurgemeenten, buiten het district (meting 10-10-2026: 9.083 rijen in het kader, 0 evenementen in het district). De bron gooit alles buiten het district weg (`outside_district` in `lib/gipod-events.mjs`) en toont dus nooit een evenement van een buurgemeente. Daarom het label "GIPOD-evenementen in het district (stad Antwerpen meldt hier geen evenementen; GIPOD bevat vooral buurgemeenten)"; de bron blijft staan voor als de stad ze toch in GIPOD zet. De bronlink van een item en van de bron is de GIPOD-datasetfiche, nooit de `INNAME_PUNT`-rij (zie "Geen links naar ruwe GIPOD-records" in `docs/WORKS_LIVE_SOURCE_POLICY.md`). |
| `district-asign-evenementen` | district | de evenementendossiers van de stad op straat (parcours, verkeersvrije zones, innames): één punt per evenementdag, met naam, soort, of wat en waar met "naam onbekend" | **afgeleid**, geen eigen verzoeken: de dossiers die de parcoursherkenning al uit A-Sign (laag 22 en 23) haalt, in de stap `refresh:herkenning` (zie onder) |
| `district-foren` | district | foren en kermissen, één punt per periode | A-Sign `MapServer/0` (foor) van geodata.antwerpen.be, één verzoek per ronde; geen sleutel (zie onder) |
| `district-schoolstraten` | district | de schoolstraten met venstertijden, en de start van een proef | `P_Portal/portal_publiek10/MapServer/986` van geodata.antwerpen.be, één verzoek per ronde; geen sleutel (zie onder) |
| `district-projecten` | district | inspraak- en infomomenten, bevragingen en fasen van projecten in de publieke ruimte | de projectpagina's van district Antwerpen via de publieke portaal-API (`contentType=9`), hoogstens 6 verzoeken met 1 s ertussen (zie onder) |
| `stad-districten` | stad | nieuwsartikels van de 9 andere districten | de publieke nieuwskanalen (`lib/district-channels.mjs`), één verzoek per kanaal met 3 s ertussen; dezelfde regels als `district-nieuws`, plus een activiteitentabel en één blok "Titel + datum" (zie onder) |
| `stad-persberichten` | stad | de activiteiten die de stad zelf aankondigt in haar persberichten, in alle districten (met `inDistrict`) | de persruimte van de stad (pers.antwerpen.be): eerst robots.txt, dan de RSS-feed met de tien laatste persberichten en elk persbericht, minstens 5 s ertussen, met de naam `ProjectBrain-bronnenlezer/1.0`; een tweede weg zolang www.antwerpen.be weigert (zie "Persberichten van de stad" onder) |
| `stad-ebesluit-evenementen` | stad | evenementen in de 9 andere districten met een besluit van het college | **afgeleid uit dezelfde zoekronde** als `district-ebesluit-evenementen` (eBesluit), geen extra zoekvragen; een tweede bron zolang www.antwerpen.be weigert (zie "De andere districten" onder) |
| `stad-markten` | stad | de openbare markten van de stad, eerstvolgende marktdag per markt | GIPOD (Digitaal Vlaanderen, OGC API Features, `INNAME_PUNT`), verrijkt met de marktlijst van geodata.antwerpen.be; geen sleutel. De bronlink is de GIPOD-datasetfiche, geen link per rij |
| `stad-koopzondagen` | stad | de komende koopzondagen van de stad | de publieke infopagina https://www.antwerpen.be/info/koopzondagen (HTML, lijst "Koopzondagen in <jaar>"), één verzoek per ronde; geen sleutel |
| `stad-uit` | stad | activiteiten in de 15 postcodes van de stad | UiTdatabank Search API v3 (betalend); **uit zolang er geen sleutel is**: wacht op de beslissing van de eigenaar (sleutel kost geld; zie onder) |
| `mail-district`, `mail-stad` | district / stad | publieke activiteiten uit nieuwsbrieven | mail-signalen van de Brain Gateway; titel en datum worden op de officiële pagina gecontroleerd, uur en plaats alleen overgenomen als ze daar ook staan (zie onder) |
| `awv-werf-supplement` | district | **geen agendapunten**: een aanvulling op de GIPOD-werken (rijstroken, doorgang, snelheidsbeperking, omleidingen, fase en werf van AWV), alleen op exact hetzelfde GIPOD-id | WFS "Werf – Innames" en "Werf – Lokale omleidingen" van het Agentschap Wegen en Verkeer (open data, geen sleutel), één vraag plus de omleidingen in blokken van 100 (zie onder) |

De vaste eigenschappen van elke bron (groep, uitgever, attributie, toegelaten hosts) staan in
`lib/source-feed.mjs`, niet in de data. Een data-refresh kan dus geen nieuwe host of andere groep toevoegen.

## Vooruitkijkhorizon

Er is geen algemene limiet van 7 dagen. Elke gratis bron wordt zo ver vooruit gelezen als zij betrouwbaar en begrensd toelaat:

- GIPOD-evenementen: 365 dagen in de vraag, maar GIPOD publiceert maar zes maanden vooruit (dataset 2b4b3bb7; gemeten op 17-10-2026: de laatste start in het district is 18-04-2027). In de praktijk dus zes maanden.
- GIPOD-markten: 365 dagen queryhorizon, in de praktijk ook zes maanden; per markt alleen de eerstvolgende nog geldige marktdag.
- Districtskalender en districtsnieuws: alle concreet gedateerde toekomstige items binnen hun geldige publicatieperiode.
- eBesluit en openbare vergaderingen: officiële zoek- en kalenderperiodes, zonder 7-dagenafkap.
- Koopzondagen: alle nog komende data die in de officiële jaarlijsten staan.
- UiT blijft optioneel en heeft, indien ooit geactiveerd, een afzonderlijke volumelimiet en coverage-indicatie.

De site en straat-tijdlijn mogen dus alles tonen wat deze bronnen betrouwbaar kennen; niet bekende toekomstige data worden nooit afgeleid of gegokt.

## Stroom

```
npm run refresh:fetch   # fetchers in vaste volgorde (lib/source-registry.mjs) → site/sources/*.json
                        # en site/sources/refresh-status.json
npm run refresh:herkenning  # parcoursherkenning, daarna de afgeleide bron district-asign-evenementen
npm run build:all       # build:sources → site/agenda-feed.js, daarna pagina's, manifest en audit
npm run check           # alles offline: geen klok, geen netwerk
npm run validate:data   # schema's, hosts, limieten en privacyscan over site/sources
npm run sources:health  # één regel per bron; exitcode 1 bij error, verouderd of krimp t.o.v. HEAD
```

`scripts/build-sources.mjs` leest `site/sources/*.json`, valideert elk bestand, voegt samen met
`lib/merge-events.mjs` en schrijft `site/agenda-feed.js`. Dat bestand en de rest van de data-uitvoer staan
in `lib/data-lane-paths.json`: een wijziging die alleen die paden raakt, is een data-wijziging
(`npm run -s check:data-lane`, invoer uit `git diff --name-status -M0`). Code blijft altijd een
eigenaarsbeslissing.

## Krimpgrens: een lege uitkomst wist nooit bestaande data

Een bron die wel antwoordt maar (bijna) niets meer oplevert, is eerder stuk (een andere datumopmaak,
een leeg kanaal) dan leeg. Daarom:

- Elke fetcher (`district-kalender`, `district-nieuws`, `stad-markten`, `stad-koopzondagen`, `stad-uit`) vergelijkt het aantal **komende**
  items (einddatum of datum ≥ vandaag) met de vorige versie. Verdacht is: 0 terwijl er vorige keer meer
  dan 0 waren, of meer dan de helft minder als er vorige keer minstens 4 waren. Dan wordt niets
  weggeschreven: de bron krijgt `fetchStatus: "error"` met `errorCode: "suspicious_drop"` en de vorige
  items blijven staan (`keepPreviousOnError`). Items die gewoon voorbij zijn, tellen nooit als krimp.
- Het nieuwskanaal met 0 artikels is altijd een fout (`no_articles`).
- `npm run sources:health` faalt (exit 1) op elke bron in `error`, en vergelijkt daarnaast zelf elk
  bronbestand met de vastgelegde versie (`git show HEAD:site/sources/<bron>.json`; `--baseline <ref>`
  kiest een andere, `--no-baseline` slaat het over). Zo houdt ook een fetcher die zich vergist geen
  lege agenda tegen de dagelijkse controle aan.
- Een bewuste, grote daling laat de eigenaar toe met `AGENDA_ALLOW_DROP=<sourceId>[,<sourceId>…]`,
  zowel bij het ophalen als bij `sources:health`. De automatische dagelijkse ronde zet dat nooit.
- `stad-districten` heeft bewust geen krimpgrens op het aantal items (`shrinkGuard: false` in
  `lib/source-feed.mjs`; ook `sources:health` vergelijkt haar niet met HEAD): nul komende activiteiten is
  daar normaal. Gezond is: **elk kanaal antwoordde met minstens één artikel**. Faalt één kanaal (fout,
  time-out, 0 artikels), dan blijven alleen de vorige items van dat kanaal staan en krijgt de bron
  `fetchStatus: "error"` met `errorCode: "channel_<code>"` (bijvoorbeeld `channel_http_503`); de andere
  kanalen worden gewoon ververst. Falen alle kanalen, dan blijft alles staan.
- `mail-district` en `mail-stad` hebben bewust geen krimpgrens: haalt de Gateway een item terug (bijvoorbeeld
  omdat het toch privé bleek), dan moet het meteen van de site verdwijnen.

## Tijdelijk onbereikbaar: "stale", geen fout

Antwoordt een bron tijdelijk niet, dan blijven haar vorige items en `retrievedAt` staan, net als bij
elke fout (`fetchStatus: "error"` met de `errorCode`). Tijdelijk betekent: `http_5xx`, `http_429`,
`timeout`, `network_error`, `source_timeout`, `refresh_budget_exhausted` of `body_read_failed`, ook
als `channel_<code>`. Een voorbeeld is de 503 van de districtsraad (`district-vergaderingen`) vanaf
de GitHub-runners in oktober 2026. `sourceHealthOf` in `lib/fetch-util.mjs` noemt zo'n bron:

- **`stale`** zolang de vorige data binnen `maxAgeHours` (48 uur) valt. Dat is een waarschuwing:
  `npm run sources:health` en de job `source-health` blijven groen, de andere bronnen worden gewoon
  ververst;
- **`error`** als de vorige data ouder is dan 48 uur (haar items zijn dan ook van de site), of bij een
  blijvende fout (`suspicious_drop`, `no_list`, `invalid_json` …). Dat blijft rood.

## De site weigert automatische toegang: "geweigerd", een melding

Sinds de nacht van 22 op 23-10-2026 weigert de rand van www.antwerpen.be (Akamai) elke klant die geen
browser is: een 403 met de pagina "Access Denied" en een referentie op errors.edgesuite.net, ook voor
`robots.txt` (op 29-10-2026 nog altijd zo). Een gewone browser komt er wel door. Dat raakt `district-kalender`,
`district-nieuws`, `district-projecten`, `stad-districten` en `stad-koopzondagen`, de handmatige items op
www.antwerpen.be, en de herverificatie van de nieuwsbrieven (zie "Nieuwsbrieven via de Gateway"). Het is een
keuze van de site, geen storing bij ons, en de agenda probeert er niet omheen (geen andere User-Agent, geen
omweg, geen herhaling).

- `fetchWithTimeout` (`lib/fetch-util.mjs`) herkent die pagina en geeft `errorCode: "bron_weigert_automatisch"`
  (ook als `channel_<code>`) in plaats van `http_403`. Een gewone 403 blijft `http_403`. `district-vergaderingen`
  valt bij die code terug op de eBesluit-kalender, zoals bij elke fout op de pagina van antwerpen.be.
- De vorige items blijven staan zoals bij elke fout, en de site toont de komende items van die laatste goede
  lezing tot hun eigen datum voorbij is (zie "Versheid: laatst bekende stand" hieronder). Van 24-10 tot 3-11-2026
  verborg de site ze na 48 uur; zo vielen FURIE!, de inspraakmomenten en de werffasen van het district weg.
- `sourceHealthOf` noemt de bron **`geweigerd`**, hoe oud de vorige data ook is: een melding, geen fout. Geen
  verversing lost dit op, en de agenda blijft volledig voor wat er al bekend was.
- Eén melding per website, in gewone woorden, zonder tijdstippen (`weigeringsMeldingen` in
  `scripts/sources-health.mjs`): "www.antwerpen.be weigert ons sinds 23-10-2026; de agenda toont de laatst bekende
  activiteiten (laatste goede lezing 22-10-2026) tot hun eigen datum voorbij is. …". "Sinds" is de eerste geweigerde
  poging van de reeks: `lastError.since` in het bronbestand en `errorSince` in `refresh-status.json`
  (`keepPreviousOnError`, `errorSinceOf` in `lib/fetch-util.mjs`).
- De verversing zet die zin in het artefact (`melding.txt`, `npm run sources:health -- --melding`); de job
  `source-health` geeft hem door als job-output `melding` (een `::warning`, geen `BRON`-regel, geen rode run), en de
  job `alarm` zet hem één keer in een eigen issue "Melding: publieke agenda" (samen met de lijst "Huisnummer
  ontbreekt", zie hieronder). Elke regel komt daar maar één keer; een andere zin (een andere website, of een nieuwe
  reeks) wel.
- Eén proef per verversing (sinds 5-11-2026, `weigeringOnthouden` in `lib/fetch-util.mjs`, in `refreshAll` van
  `scripts/refresh-fetch.mjs`): de eerste weigering van een site is de proef van de dag. Elk later verzoek naar
  dezelfde site in dezelfde verversing gaat niet meer de deur uit en faalt meteen met `bron_weigert_automatisch`.
  Vroeger kreeg www.antwerpen.be elke ochtend een dozijn verzoeken die allemaal geweigerd werden (het nieuws van de
  negen andere districten alleen al negen). Voor de bronnen verandert er niets: dezelfde foutcode, de vorige stand
  blijft. De logregel `{"geweigerd":"www.antwerpen.be","nietVerstuurd":N}` zegt hoeveel verzoeken er niet vertrokken.
  Een andere site (eBesluit, geodata, GIPOD) gaat gewoon door, en een gewone 403 zonder de weigeringspagina sluit
  niets af. De volgende verversing proeft opnieuw; lukt dat, dan leest alles weer.
- Een handmatig item op zo'n pagina blijft "onbereikbaar", nu met `httpStatus: 403` in plaats van `null`
  (`scripts/check-manual-sources.mjs`).
- Toegang terug vraagt iets van de stad: de agenda (User-Agent `publieke-agenda-antwerpen/1.0`)
  toelaten, of dezelfde gegevens als open data.

## Een falende bron: intern wel, voor bezoekers niet

Besluit van de eigenaar (18-10-2026): "niemand moet weten als er iets faalt, de momentopname blijft wel
goed". De site toont daarom nergens dat een bron, een laag of een live aanvraag faalt of oud is: ze toont gewoon
de laatste goede stand. Een echte lege toestand blijft leeg (geen verzonnen 0, geen "rustig", geen "niets
gepland"), zonder uitleg waarom. `tests/bron-waarschuwing.test.mjs` houdt de zinnen van vroeger buiten
`site/`.

Op de agenda:

- geen bronwaarschuwing bovenaan (de melding `#agenda-source-warning` van #191 en `site/bron-waarschuwing.js`
  zijn weg, op de voorpagina en op de plekpagina);
- de bronnenlijst ("Bronnen en volledige vooruitblik") zegt bij zo'n bron gewoon "ververst op …" met het moment
  van haar laatste goede stand, zonder "mislukt", "onbereikbaar" of "verouderd";
- de zin "Officiële broncontrole …" in datzelfde blok (`#agenda-refresh-note`, `refreshNoteText` in
  `site/agenda.js`) telt de punten van zo'n bron niet: ze noemt alleen verlopen punten en echte bronconflicten, en
  is dezelfde of een bron nu faalt of niet (vroeger stond er "punten met bronconflict of verouderde bron", en met
  eBesluit falend waren dat precies de punten van eBesluit);
- laadt de gezamenlijke straatfilter (`site/agenda-view.js`) niet, dan blijft de gewone agenda, zonder zin
  erover.

Buiten de agendabronnen (live lagen, radar, historiek, kaart):

- de zin onder een straat (`standZin` in `site/straat-snapshot.js`): lukt live nakijken niet, dan "Stand van de
  verversing van 05:22."; lukt het deels, of laden de straatassen voor de straal niet, dan "Live nagekeken: …" met
  wat wel lukte. Vroeger: "Live nakijken lukte nu niet …", "Rond de straat kon nu niet live geladen worden …",
  "De straal rond de straat kon nu niet geladen worden …";
- de momentopname van een straat (`site/straat/<id>.json`) blijft staan als een live laag faalt, ook als de bezoeker
  "Alle lijsten, bronnen en instellingen" openklapt en de lijsten van het hele district dan laden en falen (nakijkronde
  3 van 18-10-2026: de parkeerverboden, werfzones en evenementen van de straat vielen toen stil weg uit de weekzin,
  de tegels en de lijst). Per laag zijn er twee bronnen, de straat en het district; `kiesLaag` in `site/live-lagen.js`
  kiest: een gelukte lijst van het hele district, anders de laag van de straat (de momentopname of het gelukte live
  kader), anders wat er wel is. Alleen een gelukte live laag vervangt de momentopname; een die (deels) faalt, vervangt of
  leegt ze nooit, en de zin eronder blijft "Stand van de verversing van …" (`tests/momentopname-live-laag.test.mjs`,
  `tests/e2e/snelheid.e2e.mjs`). Wat een laag mist, vraagt elke lijst van het district en elk kader van een straat aan
  `mislukteOnderdelen` in `site/live-lagen.js` (per laag haar bronnen); nakijkronde 4 van 18-10-2026: de werkenlijst
  van het district ging door als volledig zonder districtsgrens of straatassen (een werk viel dan weg uit de straat), en
  het kader van een straat zonder GIPOD-hinder ook (de ernstige hinder verdween). Nu zijn beide deels geladen
  (`werkenMislukt` in `site/works-live.js`: zonder grens, straatassen of hinder). Een mislukt onderdeel dat niet in
  `ONDERDELEN` staat, of een bron die de laag niet kent, valt nooit weg (vroeger maakte "parkeerverboden en innames"
  een week zonder nagekeken publieke ruimte "Rustig"). Kiest de bezoeker een andere plek, dan haalt de plekpagina de
  lagen van de vorige straat in één keer weg (`zetStraatStand` in `site/place-view.js`): weg van de straat, zonder
  stand, of een laag zonder bruikbare stand;
- een plek groter dan één straat (nakijkronde 5 van 18-10-2026). Een laag van de plekpagina draagt haar dekking: het
  gebied dat ze nakeek (`dektGebied` in `site/live-lagen.js`), en `live.gebied` is het gebied dat de bezoeker koos (de
  plek, met de straal rond een straat). Een lijst van het hele district dekt elk gebied; de momentopname van een
  straat alleen die straat; het live kader van een straat de straal waarmee het gevraagd is. Een laag die het gebied
  niet dekt, houdt haar items maar is deels geladen (alle onderdelen in `live.failed`, `kiesLaag`): met een straal en
  een live kader dat faalt (A-Sign, GIPOD, de districtsgrens of de straatassen) staat er dus nooit "Rustig" en geen 0
  voor "in en rond jouw straat" (vroeger zei de momentopname van de straat alleen dat voor het hele gebied, met tegels
  op 0), en zolang het kader nog onderweg is, zegt de weekzin dat er nog geladen wordt (vroeger al "Rustig", met een
  spinner). Laden de straatassen voor de straal niet (`view.straalStand`), dan ligt niets rond de straat vast: dan
  ook geen 0 bij evenementen en inspraak. Een wijk of postcode laadt de lijsten van het district live; faalt er één
  (helemaal of deels), dan krijgt ze de momentopname van al haar straten (`laadGebied` en `lagenUitGebied` in
  `site/straat-snapshot.js`, elk item één keer), zoals een straat de hare (vroeger verdwenen dan alle werken,
  parkeerverboden en vergunningen van een wijk, met "–" naast echte getallen). Een straat zonder stand in dat gebied
  (`alleenLive`, of een bestand dat niet laadt) maakt die momentopname deels geladen. Een item zonder eigen punt hangt
  aan een wijk via zijn straten; zonder straatassen via de wijken per straat in `site/geo/straten.json` (dezelfde regel
  als `streetWijkMap`). De momentopname van de straten binnen een straal toont de plekpagina niet: een straatbestand
  heeft geen punt of vorm (privacy), dus de straal is er niet op toe te passen
  (`tests/gebied-momentopname.test.mjs`, `tests/e2e/snelheid.e2e.mjs`);
- de plekpagina: geen melding "… konden nu niet geladen worden. Dit overzicht is onvolledig." boven de tegels of
  in de lege staat (`onvolledigMelding` in `site/live-lagen.js` is weg). Intern blijft `live.failed`: een laag
  die niet laadde, maakt de weekzin nooit "rustig" en een tegel nooit een valse 0 (een streepje). De lege staat
  zegt dan "niets gevonden" (`legeStaatTekst`, `legeDagLabel`, `legeTijdlijnTekst` in `site/place-core.js`), niet
  "Niet alles laadde", "zijn niet (volledig) geladen" of "In wat wel geladen is". De weekzin (`dezeWeek`) noemt wat
  gevonden is; is er niets gevonden en geen betrouwbare stand (live noch in de momentopname), dan valt ze weg
  (nakijkronde 3: het grijze label "Onbekend" met "niets gevonden." verraadde dat een laag faalde; bij gezonde
  bronnen staat er "Rustig" of "Let op"). Alleen wat de bezoeker zelf koos (een soort die uit staat en daarom niet
  geladen is), zegt de zin erbij, en zolang een laag nog onderweg is, zegt de zin dat ze nog geladen wordt.
  Nakijkronde 3 (18-10-2026): ook de chips en de tegel "vergunningen". Laadde een laag van "Werken & verkeer"
  (GIPOD, of een deel van A-Sign: dan meldt de publieke ruimte `[]` met mislukte onderdelen) of van "Vergunningen"
  (omgevingsdossiers, terrassen) niet, dan staat er op de chip geen getal in plaats van 0 (`chipGetal` in
  `site/place-core.js`); laadden de omgevingsdossiers niet, dan toont de tegel "vergunningen" een streepje.
  `site/permits-live.js` meldt daarvoor een mislukking in `live.failed` (`meldLiveLaag`, onderdeel "vergunningen"),
  zoals de andere live lagen. Wat wel geteld is, blijft staan, een echte 0 ook;
- de "Volledige vooruitblik" (in het ingeklapte blok "Bronnen en volledige vooruitblik", op de voorpagina en de
  plekpagina, `vooruitblikTellers` in `site/week-pulse.js`): laadden de werken of de publieke ruimte niet, dan staat er
  een streepje in plaats van "0 werken starten", "0 eindigen", "0 maatregelen starten" of "0 werken met ernstige
  hinder" (de stand per laag volgt `laagStand` in `site/live-lagen.js`, zoals "Alles per straat");
- de buurtinfo (`site/buurt-info.js`, `radarToestand` in `site/buurt-info-core.js`): is een bronlaag niet actueel
  of de radar ouder dan 26 uur, dan dezelfde zin en dezelfde getallen als anders; zonder radar is het blok leeg.
  Vroeger: "Niet alle bronlagen zijn actueel. Getallen worden niet als volledig voorgesteld.", "De radar is ouder
  dan 26 uur …", "Het wijzigingsoverzicht kon niet worden geladen …";
- de district-radar en de straatfiches op de voorpagina (`radarRegels` in `site/street-overview.js`): een laag
  die niet ververst raakte, toont de laatste goede stand; zonder bruikbare historiek staat er "—" zonder uitleg, en
  "Geen operationele wijzigingen" staat er alleen als alle lagen nagekeken zijn. Laadt de straatas niet, dan is
  dit deel leeg. Vroeger: "history verouderd", "na gezonde history-refresh", "Straatfiche tijdelijk niet
  beschikbaar";
- de lijsten van het district (werken, innames, vergunningen, terrassen): laadt een lijst niet, dan is ze leeg,
  zonder "0" en zonder notitie; laadt een aanvulling niet (de districtsgrens, de GIPOD-hinder, A-Sign, de
  AWV-werfdata, of die is ouder dan 3 dagen), dan valt haar zin weg en blijft de rest. Vroeger o.a. "De AWV-werfdata
  is ouder dan 3 dagen …", "… kon nu niet geladen worden", "Hinderbron tijdelijk niet geladen", "Werken tijdelijk
  niet geladen", "Terrassen niet geladen", "Omgevingsdossiers tijdelijk niet geladen". Ook de regel met de
  aantallen telt alleen wat laadde (`publiekeRuimteKop` in `site/public-space-live.js`, `werkenMeta` in
  `site/works-live.js`): geen "0 parkeerverboden · 0 innames" voor een A-Sign-laag die niet laadde, geen "0 met
  gekoppelde hinder", "0 met A-Sign supplement" of "0 met AWV-werfdata" voor een aanvulling die niet laadde, en
  zonder enige A-Sign-laag geen "0 maatregelen" en geen "A-Sign, geladen …";
- een laag die niet laadde, "laadt" niet eeuwig: onder de buurtkaart staat dan geen "werken en hinder worden
  geladen…" (`kaartStatusZin` in `site/neighborhood-map.js` kijkt ook naar `live.failed`), en bij "Alles per
  straat" op de voorpagina geen "Live werken en maatregelen worden nog opgehaald." en geen "0 straten met actuele
  of geplande informatie" (`overzichtTekst` in `site/street-overview.js`); de district-radar toont dan "—" in
  plaats van "0 straten met ernstige hinder";
- een werkkaart (`site/kaart-uitleg.js`) zegt niet meer "gevolgen voor het verkeer nu niet opgehaald" of "de
  straat kon nu niet bepaald worden"; de historiek van een werk (`site/werk-historiek.js`) toont niets als het
  archief niet laadt of onbruikbaar is;
- de buurtkaart: laden de wijkgrenzen niet, dan geen zin erover; laadt de kaart niet, dan blijft de knop "Toon de
  kaart" (vroeger "Kaart niet beschikbaar · opnieuw proberen").

Intern blijft alles:

- de bronstatus in het bronbestand, in `site/sources/refresh-status.json` en in de feed (`fetchStatus`,
  `errorCode`, `retrievedAt`), en `sourceFreshness` in de browser (`site/agenda-refresh.js`);
- de status van de live lagen in de historiek en de radar (`status` per laag), en `live.failed` in de browser;
- `npm run sources:health`, de job `source-health` en de alarmen naar de eigenaar: faalt `source-health`, dan vult
  de job `alarm` in `.github/workflows/refresh.yml` het open alarm-issue "Alarm: agendaverversing of live versheid
  faalt" aan (of opent het, als er geen open is), net als bij een falende verversing, datatak of live versheid. Dat
  gebeurt bij een geplande run én bij een dispatch (behalve een proefrun met aanleiding "test"): de echte
  ochtendverversing start de Gateway met `workflow_dispatch`, en de late cron slaat dan refresh en `source-health`
  over (`al-vers`). Alleen bij de cron kwam er bij een rode bronstatus dus nooit een issue (15 tot 18 oktober 2026,
  eBesluit rood). Het alarm loopt alleen vanaf de standaardtak (`github.ref == 'refs/heads/main'`): een handmatige
  run vanaf een andere tak faalt bewust (stap "Alleen vanaf main") en opent of vult geen alarm-issue. Zonder melding
  op de site is dat het signaal voor de eigenaar. De reactie noemt welke bron of laag faalt, met haar foutcode
  (nakijkronde 5 van 18-10-2026: elke rode bronstatus gaf dezelfde reactie, en een nieuwe falende bron viel niet op
  naast de eBesluit-fout die elke ochtend rood stond): de stap "Elke bron gezond" geeft haar regels die met `BRON`
  beginnen door als job-output `bron` (en zet ze in de samenvatting van de run), en de job `alarm` zet ze via `env`
  in een codeblok in de reactie. Alleen vaste codes, bron-ID's en tijdstippen, tot veilige tekens beperkt (geen
  `@`, backtick, haken of `<` `>`) en hoogstens 30 regels (`tests/refresh-workflow.test.mjs`);
- ook voor de live lagen (nakijkronde 3 van 18-10-2026; vroeger was de zin op de site daar het enige signaal): de
  historiek (`site/history/live-layers.json`: `works`, de GIPOD-werken, en `publicSpace`, de publieke ruimte; ook de
  bron van de radar) en de straatbestanden (`site/straat-index.json`: werken, publiekeRuimte, vergunningen, terrassen,
  evenementen). Dezelfde
  regel als bij een agendabron (`liveLaagGezondheid` in `lib/live-history.mjs`): een laag die niet ververst raakte,
  houdt haar vorige goede stand, en zolang die niet ouder is dan 48 uur is dat een waarschuwing (`::warning title=Live
  laag stale` in de job `source-health`, "Live laag stale" of "Straatbestanden" in `npm run sources:health`). Geen
  goede stand (`error` zonder `sinds` of `lastSuccessAt`), een goede stand van meer dan 48 uur of een onbekende status
  is rood: de job `source-health` faalt (regel `BRON live-historiek …` of `BRON straatbestanden …`) en de job `alarm`
  vult het alarm-issue aan. De job `refresh` geeft daarvoor de status per laag, zonder items, mee in het artefact
  (`live-lagen.json`, stap "Stand van de live lagen"); ontbreekt dat bestand, dan faalt `source-health` dicht. Elke
  laag hierboven moet erin staan: ontbrak de historiek of `site/straat-index.json` in de verversing, of staat een laag
  er niet in, dan is `source-health` ook rood (regel `BRON … ontbreekt in de stand van de live lagen`, nakijkronde 3
  van 18-10-2026: vroeger bleef ze dan groen) en vult de job `alarm` het alarm-issue aan;
- de versheidsregel hieronder: een bron die niet ververst raakt, houdt haar komende items tot hun eigen datum
  (laatst bekende stand); `sources:health` en het alarm melden de bron wel.

Ook als de hele agenda meer dan 48 uur niet ververst is, zegt de site dat niet meer (nakijkronde 2 van
18-10-2026): geen melding "De agenda wordt even niet ververst … We werken eraan.", geen oranje pil "Laatst
bijgewerkt", geen badge "Laatst bevestigd …" en geen "… omdat de verversing achterloopt" in de zin over de
broncontrole. De kop toont "Bijgewerkt …" met het tijdstip van de momentopname, en de bronitems blijven 14 dagen
zichtbaar (`graceStale`, intern). Zo eindigen ook dan op een gsm de plek en "Dit weekend" boven 600 px (P6, P8;
met de melding waren dat 573/691/845 px en 791 px). De eigenaar krijgt het signaal via de job `freshness` en het
alarm-issue. Wat niets met een bron te maken heeft, blijft: "Export niet beschikbaar" (het agendabestand maken in
de browser), "Opslaan lukte niet" (een straat bewaren in de browser) en "Locatie niet beschikbaar" (de locatie van
het toestel).

De eBesluit-kalender (terugval van `district-vergaderingen`, 13 maandpagina's) pauzeert 250 ms tussen
de pagina's en probeert een maand bij 5xx, 429, time-out of netwerkfout nog twee keer opnieuw (na 2
en 5 seconden).

## De reden van een fout in het bronbestand (`lastError`)

Bij elke fout bewaart een fetcher de vorige, geverifieerde items (`keepPreviousOnError` in
`lib/fetch-util.mjs`). Het bronbestand zegt sindsdien ook waarom en sinds wanneer:

```json
"fetchStatus": "error",
"lastSuccessAt": "2026-10-12T03:21:58.546Z",
"lastError": { "code": "search_http_500", "at": "2026-10-19T03:21:00.000Z" }
```

- `lastError.code` is de vaste foutcode van de laatste poging (`http_500`, `search_incomplete`,
  `search_window_ignored`, `no_decisions`, `timeout`, `source_timeout`, `bron_weigert_automatisch`,
  `suspicious_drop` …), `lastError.at` het moment van die poging;
  dezelfde code staat als `errorCode` in `refresh-status.json`;
- bij eBesluit (`district-ebesluit`, `district-ebesluit-evenementen`) draagt de code een vaste fase
  (`metFase` in `lib/ebesluit-discovery.mjs`): `search_<code>` als een zoekpagina faalde, `detail_<code>` als
  de detailpagina van een agendapunt faalde, bv. `search_http_500` of `detail_http_500` (vroeger zei `http_500`
  bij `district-ebesluit` niet welk van de twee). Een code die al een fase heeft (`search_incomplete`) of die
  van het tijdsbudget is (`source_timeout`, `refresh_budget_exhausted`), blijft zoals ze is.
  `isTransientErrorCode` (`lib/fetch-util.mjs`) en de job `source-health` kijken door de fase heen:
  `search_http_500` is tijdelijk zoals `http_500`, `detail_http_404` blijvend; de melding toont de hele code;
  `lastSuccessAt` is de laatste geslaagde verversing (gelijk aan de bewaarde `retrievedAt`). Zo staat in de
  repo welke fout er is en sinds wanneer, ook als de logs van de verversing niet te lezen zijn.
- Alleen een foutcode (`[a-z0-9_]`, hoogstens 60 tekens) en twee tijdstippen: nooit een URL, een zoekterm of
  andere vrije tekst. `validateSourceDocument` (`lib/source-feed.mjs`, ook `npm run validate:data`) aanvaardt
  de twee velden alleen samen en alleen bij `fetchStatus: "error"`; een bestand zonder blijft geldig.
- Een geslaagde verversing schrijft het bestand opnieuw zonder deze velden.
- Intern: de feed (`scripts/build-sources.mjs`) neemt ze niet over en de site toont ze nergens (besluit van
  18-10-2026, zie hierboven). `refresh-status.json` houdt zoals voorheen `errorCode` per bron.

## eBesluit: kleinere zoekpagina's bij een serverfout

eBesluit levert tot 500 rijen per zoekpagina (`EBESLUIT_PAGE_SIZE`). Sinds 12/13 oktober 2026 faalden
`district-ebesluit` en `district-ebesluit-evenementen` elke nacht met HTTP 500 (#180, #186); bij de
evenementenbron kan dat alleen het zoeken zijn, want haar detailronde vangt haar eigen fouten op. Daarom
(`lib/ebesluit-discovery.mjs`):

- geeft een zoekpagina na de bestaande herkansing (`getHtml`, één keer na 1,5 s) nog een 5xx, dan wordt
  **hetzelfde venster** opnieuw doorzocht met pagina's van 100 en daarna 50 rijen
  (`EBESLUIT_FALLBACK_PAGE_SIZES`). De rijen van een mislukte poging tellen niet;
- elke poging blijft binnen 20 pagina's (`EBESLUIT_MAX_PAGES`, dus 2.000 rijen bij 100 en 1.000 bij 50): meer
  treffers maken het venster onvolledig, en dan splitst het bestaande kwartaal-/maandpad zoals voorheen.
  Het tijdsbudget van de bron (6 en 4 minuten) blijft gelden;
- weigert eBesluit een grootte, dan begint elk volgend venster van **dezelfde run van die bron** meteen bij de
  kleinere: over alle zoektermen en, bij `district-ebesluit`, over beide jaren (`pageSizeChoice`). De geweigerde
  pagina van 500 wordt zo per run maar één keer gevraagd (met de herkansing: 2 verzoeken), niet per zoekterm en
  jaar (vroeger 8 keer bij `district-ebesluit` en 6 keer bij de evenementen, en zo ging het tijdsbudget op). De
  keuze gaat alleen naar kleinere pagina's en leeft alleen in die run: geen bestand, de volgende run begint weer
  bij 500;
- pas als ook pagina's van 50 falen, is het venster onvolledig, met de foutcode erbij. Faalt zo ook een
  kalendermaand (het kleinste venster), dan stopt de zoekronde meteen met die code (bv. `search_http_500`): ze kan
  niet meer volledig worden, en verder vragen belast een server in storing. Bij een aanhoudende 500 zijn dat
  10 verzoeken voor `district-ebesluit` en 8 voor `district-ebesluit-evenementen`;
- fail-closed blijft: een onvolledige zoekronde wordt nooit als volledig aanvaard (#186); de bron krijgt
  `fetchStatus: "error"` met de vorige items en `lastError`.

## eBesluit: de kalender als `/zoeken` onbruikbaar is

`/zoeken` was na #201 nog altijd stuk, op twee manieren na elkaar: van 13-10-2026 tot 26-10-2026 gaf het bij
elke vraag HTTP 500 (ook zonder parameters en in een gewone browser, en ook met pagina's van 50), en sinds
26-10-2026 antwoordt het weer met 200 maar **negeert het het venster op zittingsdatum**: "markt" in oktober 2026
gaf op 29-10-2026 "227.724 resultaten gevonden" met rijen uit 2008 tot 2013 bovenaan, en het formulier in het
antwoord liet `meetingDateStart` en `meetingDateEnd` leeg (ook met dd/mm/jjjj, zoals het formulier van de site).
Elk venster meldde dan meer treffers dan het kon doorlopen; `district-ebesluit` eindigde met `source_timeout` na
zijn 6 minuten en `district-ebesluit-evenementen` met `search_incomplete`, elke nacht sinds 12-10-2026. De
maandlijst `/zittingen/lijst?month=&year=` en de zittingspagina's werkten de hele tijd. Daarom
(`searchKeyword` in `lib/ebesluit-discovery.mjs`, `lib/ebesluit-kalender.mjs`):

- **Onbruikbaar** is `/zoeken` als het na de kleinere pagina's hierboven nog een 5xx geeft (`search_http_5xx`), of
  als de eerste zoekpagina zelf toont dat het venster genegeerd is (`vensterGenegeerd`): van de rijen met een
  zittingsdatum ligt de meerderheid buiten het gevraagde venster, en minstens 3 (`VENSTER_GENEGEERD_MIN_RIJEN`).
  Dan heet de fout `search_window_ignored`, en wordt het venster niet meer in kwartalen en maanden opgesplitst
  (dat hielp niets: elk venster gaf dezelfde rijen). Elke andere fout (een 404, het tijdsbudget, een onvolledige
  zoekronde) gaat niet langs de kalender.
- **Dan de kalender:** dezelfde rijen als de zoekfunctie, uit de maandlijst en de zittingspagina's van het
  college, het districtscollege en de districtsraad van district Antwerpen (`KALENDER_ORGANEN`), tot 14 dagen na
  vandaag (daarna staat er nog geen agenda), met de zoekterm in de titel. Ook in het meervoud of enkelvoud
  (`trefwoordVormen` in `lib/ebesluit-kalender.mjs`): `/zoeken` vond voor "speelstraat" ook de besluiten over
  "speelstraten", en die titel bevat "speelstraat" niet (straat -> straten, foor -> foren, evenementen ->
  evenement). De detailronde daarna is dezelfde als voordien. `coverage.route` is `"kalender"`, en de logregel van
  `district-ebesluit` zegt `"route":"kalender"`.
- **Eén keer per run:** de eerste zoekterm die het merkt, zet het in de stand van de run (`pageSizeChoice`, dezelfde
  stand als de paginagrootte van #201); elke volgende zoekterm en, bij `district-ebesluit`, ook het volgende jaar
  gaan meteen naar de kalender. Elke maandlijst en elke zitting wordt per run hoogstens één keer gehaald (een
  gedeelde cache), met 500 ms ertussen (`KALENDER_PAUZE_MS`), en `getHtml` herkanst een 5xx één keer. De volgende
  run probeert `/zoeken` opnieuw: werkt het weer, dan is de kalender vanzelf uit beeld.
- **Faalt ook de kalender**, dan faalt de bron met de fout van `/zoeken` (`search_http_500` of
  `search_window_ignored`), zoals voordien: de vorige items blijven, met `lastError`. Het tijdsbudget blijft
  `source_timeout`.
- **Gemeten op 29-10-2026** (droge runs vanaf een gewone verbinding, met het tijdsbudget van de verversing):
  `district-ebesluit` 1 zoekpagina, 12 maandlijsten en 125 zittingen (twee 503's, herkanst) en 8 agendapunten in
  122 tot 131 s van de 360 s, met precies dezelfde 9 items en 6 onderdrukkingen (3 besluiten) als de laatste
  geslaagde run via `/zoeken` op 12-10-2026; `district-ebesluit-evenementen` 1 zoekpagina, 4 maandlijsten, 32
  zittingen en 20 agendapunten in 60 s van de 240 s: 45 besluiten, 6 agendapunten. Die meting was nog zonder de
  meervoudsvormen: toen vond de kalender geen enkel besluit over speelstraten (zoals 2026_DCAN_00020 van
  12-01-2026), dus dat het ook dezelfde drie besluiten waren als op 12-10, staat niet vast. De items en
  onderdrukkingen raakt dat niet (een speelstratenbesluit wordt geen item, `civicCalendarFromDecision`); het aantal
  besluiten in `contentVersion` en `playStreetAttachments` wel.

## eBesluit: bladeren verschuift, dus in helften (7-11-2026)

Sinds `sections=OTHER` (#235, 3-11-2026) houdt `/zoeken` zich weer aan het venster op zittingsdatum. Maar een maand
"markt" past dan niet in één pagina van 500: oktober 2026 gaf 1.220 treffers. En bladeren over pagina's is niet
betrouwbaar: de volgorde verschilt per vraag. Op 7-11-2026 stond de laatste rij van pagina 2 op pagina 3 nog eens,
dus bleven er 1.219 unieke rijen over voor 1.220 gemelde, en de zoekronde terecht onvolledig. Zo eindigde
`district-ebesluit` vanaf 4-11-2026 elke nacht met `search_incomplete` (de vorige items bleven staan).

Nu (`searchWindowGesplitst` in `lib/ebesluit-discovery.mjs`): na het jaar en het kwartaal wordt elke maand gezocht,
en meldt eBesluit voor dat venster meer treffers dan één pagina houdt, dan wordt het niet doorbladerd maar in twee
helften van hele dagen gezocht (`halveerVenster`), tot elk deel in één pagina past of één dag is. Een venster dat
in één pagina paste en toch onvolledig is (of geen teller heeft), splitst niet en blijft onvolledig (fail-closed).
Een serverfout stopt zoals altijd. Ook `district-ebesluit-evenementen` zoekt zijn maanden zo.

Gemeten op 7-11-2026 (droog, vanaf een gewone verbinding): 2026 en 2027 volledig, "markt" 11.990 rijen over 93
zoekpagina's, 167 verzoeken in 81 s van de 360 s, met dezelfde 4 besluiten en 9 items als de laatste geslaagde run.

## Tijdsbudget: een trage bron houdt de verversing niet tegen

De job `refresh` stopt hard na 20 minuten; dan gaat er niets door, ook niet de gezonde bronnen.
Daarom draait `scripts/refresh-fetch.mjs` elke fetcher binnen een tijdsbudget:

- standaard 3 minuten per fetcher (`SOURCE_BUDGET_MS`), `district-ebesluit` 6 minuten en `awv-werf-supplement`
  60 seconden (`budgetMs` in `lib/source-registry.mjs`), alle fetchers samen hoogstens 12 minuten (`REFRESH_BUDGET_MS`), de live
  historiek daarna hoogstens 3 minuten (`LIVE_HISTORY_BUDGET_MS`);
- na het budget faalt elk verzoek van die fetcher meteen (`FetchError("source_timeout")`); hij eindigt
  via zijn gewone foutpad. De bron krijgt `fetchStatus: "error"` met `errorCode: "source_timeout"` en
  haar vorige items en `retrievedAt` blijven staan. Een fetcher die niet meer aan de beurt komt omdat
  het totaalbudget op is, krijgt `errorCode: "refresh_budget_exhausted"`, ook met zijn vorige data;
- er verandert niets aan de versheids- en validatieregels: `validate:data --max-age-hours 26` en
  `sources:health` beoordelen zo'n bron zoals elke andere bron in `error`.

## Groepen (scope)

- **District Antwerpen**: postcodes 2000, 2018, 2020, 2030, 2050 en 2060. Standaard aan.
- **Stad Antwerpen**: daarbovenop 2040, 2100, 2140, 2150, 2170, 2180, 2600, 2610 en 2660. Een aparte
  groep met een eigen keuze "in district Antwerpen" of "andere districten".
- Een UiT-item is altijd `stad`, met `inDistrict` volgens de postcode, bevestigd met de officiële
  districtsgrens (`lib/district-antwerpen-grens.geojson`) als er coördinaten zijn. Spreken postcode en
  coördinaten elkaar tegen, dan wordt het item niet weggeschreven.
- Een samengevoegd item is `district` zodra een districtsbron bijdraagt.
- Handmatige bronnen in `site/agenda-refresh.js` hebben elk een `scope`.

## Samenvoegen en ontdubbelen

- Sleutel: genormaliseerde titel + datum + uur (`HH:MM`, anders `unknown`).
- Ook samen: dezelfde datum en hetzelfde uur met dezelfde detailpagina op www.antwerpen.be, of een titel
  (minstens 8 tekens) die volledig in de andere staat.
- Ook samen: een item dat zelf zegt over welk item van een andere bron het gaat (`sameAs`, een lijst ids).
  `district-asign-evenementen` zet dat veld, berekend met de echte vorm van het dossier (zie onder), en
  `stad-persberichten` voor een activiteit die een andere bron al heeft (zie "Persberichten van de stad");
  het geldt ook bij een andere postcodelijst en gaat niet mee naar de site.
- Nooit samen (buiten `sameAs`): twee items met verschillende, niet-lege postcodelijsten.
- Voorrang: `district-kalender` > `district-nieuws` > `district-vergaderingen` > `district-gipod-evenementen` >
  `stad-persberichten` > `stad-districten` > `stad-markten` > `stad-koopzondagen` > `district-ebesluit` > `district-asign-evenementen` >
  `district-ebesluit-evenementen` > `stad-uit` > `mail-district` > `mail-stad` > de rest (alfabetisch) > handmatig.
- Een samengevoegd item neemt `fasen` en `straten` over van een bron die ze heeft (de kalender kent het uur,
  het dossier de fasen en de straten). De feed (`site/agenda-feed.js`) draagt die twee velden niet: de site
  leest ze niet, en de voorpagina laadt de feed bij elk bezoek. Ze blijven in het bronbestand.
- Zegt het primaire item zelf (`sameAs`) dat het over een ander punt gaat, dan beslaat het samengevoegde
  item de ruimste periode van die twee: een dossier van één dag bij een festival van drie dagen uit een
  besluit verliest zo geen dagen. Een bijdrager die naar het primaire item wijst, rekt het niet op (één dag
  uit een dossier van weken maakt van een opening in de kalender geen evenement van weken).
- Het samengevoegde item houdt de velden van de bron met voorrang en toont **alle** bronlinks.
- Vervangt een feed-item een handmatig item, dan staat de hand-id in `supersedes`: de site verbergt het. Zijn
  eventpagina blijft staan (het verleden van de agenda, `docs/AGENDA_VERLEDEN.md`): de build wist geen eventpagina
  meer.

## Versheid

- **Laatst bekende stand** (besluit van de eigenaar van 3-11-2026: "ik wil terug alles werkend en erop hebben").
  Elke automatische bron is 48 uur vers (`maxAgeHours`). Werd een bron gelezen en staat een item er niet meer in,
  dan is het weg: het bronbestand heeft het niet meer (een afgelasting). Kon een bron NIET opnieuw gelezen worden
  (geweigerd, time-out, 403, een fout, of de verversing liep niet), dan blijft haar bestand de items van de laatste
  goede lezing houden (`keepPreviousOnError`, met `lastSuccessAt`), en blijft elk komend item daarvan zichtbaar tot en
  met zijn eigen laatste dag (`endDate`, anders `date`), zoals een handmatig item. Voorbije items vallen weg zoals
  altijd. Intern heet zo'n item `lastKnown: true` met `lastGoodReadAt` (`site/agenda-refresh.js`); de site toont dat
  niet aan bezoekers (besluit van 18-10-2026), `sources:health` en het alarm melden de bron wel. Alleen een bronitem
  zonder leesbaar moment van lezing blijft dicht (`stale_source`). De bronbestanden staan in de repo: de laatste goede
  lezing overleeft elke herstart.
- Handmatige items op datum blijven zichtbaar tot en met hun laatste dag (`endDate`, anders `date`, in
  `Europe/Brussels`) en verdwijnen de dag erna, zonder herbevestiging. Alleen een handmatig item met een
  vaste classificatie uit een regel (een lopende werf zonder harde einddatum) volgt nog de provenance-SLA van
  2 dagen.
- De gratie van 14 dagen (`graceStale`) geldt alleen voor bronitems, en alleen als de laatste verversing ouder is
  dan 48 uur. Sinds de laatst bekende stand raakt ze alleen nog een bronitem zonder leesbaar moment van lezing.
- Per bron toont de site "ververst op …" (het moment van de laatste goede stand, ook als de laatste
  ophaalpoging faalde), in het oranje "leeg sinds …" of "nog niet actief".

## Leeg: antwoordt wel, levert niets

Een bron die 3 kalenderdagen op rij 0 items levert, of alleen items die voorbij zijn, krijgt
`contentStatus: "leeg"` in `site/sources/refresh-status.json` (`scripts/stale-policy.mjs`). Dat is een
waarschuwing (oranje), geen fout: de verversing blijft groen. De teller telt kalenderdagen vanaf de
eerste verversing zonder komend item, geen verversingen: valt een ochtend uit, dan is een bron al na 2
echte verversingen "leeg".

- `scripts/refresh-fetch.mjs` schrijft per actieve bron `upcomingCount` (wat vandaag nog loopt of komt),
  `emptySince` (de eerste dag van de huidige reeks dagen zonder komend item, overgenomen van de vorige
  status) en `contentStatus` ("ok" of "leeg"). Komt er weer iets, dan valt `emptySince` weg.
- `npm run sources:health` toont zo'n bron als `leeg` met `emptySince=…`, met exitcode 0; op een
  GitHub-runner komt er een `::warning` "Bron leeg" bij.
- De site toont bij de bron "leeg sinds …: geen komende items" in plaats van "ververst op …".
- Een status van vóór deze velden blijft geldig; de teller begint bij de eerste verversing met deze code.

## Datum in de titel (`district-nieuws`)

Buurtacties zoals Herfstklaar staan als nieuwsartikel in het kanaal van district Antwerpen, zonder tabel
of "Wanneer:"-regel. De datum staat alleen in de titel: "Maak je straat Herfstklaar op 23, 24 of 25
oktober". Daarom leest `district-nieuws` (optie `titleDates`) als **laatste redmiddel** een expliciete dag
of lijst dagen met maand na "op" in de titel. Dat gebeurt alleen als tabel, tekstregel en blok niets
geven.

- Opeenvolgende dagen worden één periode (23 t/m 25 oktober). "of" en "en" tellen allebei.
- Nooit voor inschrijvingen, aanvragen, deadlines, bevragingen ("tot", "voor <datum>", "uiterlijk",
  "inschrijven", "aanvraag", "bevraging") of werken (`WORKS_TITLE`).
- Altijd alleen datums tussen de artikeldatum en `publishUntil`.
- Plaats: "district Antwerpen, locatie via de officiële bron"; uur: "Info".
- Gemeten op 5-10-2026: van 113 artikels leverde dit precies één nieuw item op (Herfstklaar). Herfstklaar,
  Lenteklaar en dergelijke vallen onder "Buurt & straat".

Zo komen Herfstklaar en dergelijke vanzelf binnen; een handmatig item is dan niet nodig.

## Handmatige items: automatische controle van hun bron

Zie de README ("Handmatige items: zichtbaar tot en met de einddatum"). `scripts/check-manual-sources.mjs`
draait in `npm run refresh`, na `build:sources`. Het kijkt de bron-URL na van elk zichtbaar handmatig item:
hoogstens 3 doorverwijzingen (alleen https), 1 seconde tussen de pagina's, zonder cookies. De
controlewoorden zijn de begindatum van elk item, plus `check.mustContain` van de bron in
`site/agenda-refresh.js`. `check: false` betekent: niet woordelijk te bevestigen. Het script laat de
verversing nooit vallen; lukt het niet, dan blijft het vorige `manual-check.json` staan.

## De andere districten (`stad-districten`)

- Kanalen: Berchem, Berendrecht-Zandvliet-Lillo, Borgerhout, Borsbeek (district sinds 2025), Deurne,
  Ekeren, Hoboken, Merksem en Wilrijk. Kanaal-id, slug, postcode en URL staan vast in
  `lib/district-channels.mjs`. Geen van die districten heeft een eigen "Wat beleef je"-pagina; hun
  agendapagina's tonen alleen een UiT-widget.
- `GET https://www.antwerpen.be/api/portaal/channel/<id>?contentType=10&start=0&limit=25`, één per kanaal,
  3 seconden ertussen, 20 seconden time-out per verzoek.
- Gelezen wordt alleen: id, slug, titel, publicatiedatum, `publishUntil` en de tekst- en tabelblokken.
  Personeelsvelden (`creator`, `assignee`, `lockOwner`) worden meteen weggegooid, afbeeldingen nooit
  overgenomen (foto's, video en grafisch werk vragen schriftelijke toestemming van de stad).
- Bovenop de regels van `district-nieuws` (tabel met datum/uur/locatie, "Wanneer:", "Datum:", "Praktisch"):
  - **Activiteitentabel**: een tabel met een datumkolom ("Datum…", "Wanneer") én een kolom "Activiteit…"
    of "Wat": elke rij is een eigen activiteit. De titel komt uit die cel (bij een link: de linktekst).
    Een rij zonder leesbare datum ("Tot oktober") valt weg; een link wordt alleen `infoUrl` als hij op
    www.antwerpen.be staat zonder querystring.
  - **Eén blok**: als niets anders een datum geeft, precies één blok `<p><strong>Titel</strong><br>datum …`
    (meestal "Meer info" onderaan), gelezen met `readBlock`/`parseBlock` van de districtskalender. Twee
    blokken met een datum is dubbelzinnig; een blok met als titel "Praktische info", "Info" of "Meer info"
    wordt geweigerd.
  - Artikels over werken, omleidingen, heraanleg of proefopstellingen worden overgeslagen.
- Altijd: alleen datums tussen de artikeldatum en `publishUntil`; wat al voorbij is, blijft niet staan.
- Noemt het artikel zelf geen plaats, dan wordt de plaats "District X, locatie via de officiële bron" met de
  postcode van dat district. Een artikel dat in meer dan één kanaal staat, gaat over de hele stad: dan
  "Stad Antwerpen, locatie via de officiële bron" zonder postcode.
- `inDistrict` is `true` alleen als de postcodes van het item bij district Antwerpen horen.
- Gemeten op 28-09-2026: 152 artikels, 25 komende activiteiten in de 9 kanalen samen.

## Persberichten van de stad (`stad-persberichten`)

Sinds 23-10-2026 weigert www.antwerpen.be elke automatische lezer: de districtskalender, het districtsnieuws en het
nieuws van de andere districten komen niet meer binnen. De persruimte van de stad (pers.antwerpen.be) laat lezen wel
toe: robots.txt verbiedt alleen in- en uitschrijven, en er is een RSS-feed met de tien laatste persberichten. Een
persbericht noemt vaak zelf de activiteiten die het aankondigt, per district met een dag, een uur en een adres (het
persbericht over Sinterklaas van 16-11-2026). Code: `lib/stad-persberichten.mjs` (lezen, puur) en
`scripts/fetch-sources-stad-persberichten.mjs` (ophalen).

- **Lezen, beleefd en eerlijk.** Elke ronde eerst robots.txt. Verbiedt het de feed (of alles), of is het niet te
  lezen, dan wordt er niets gelezen en blijft de vorige stand (`robots_verbiedt`, `robots_http_<code>`). Daarna de feed
  en elk persbericht uit de feed dat robots.txt toelaat: zo een twaalftal verzoeken per ronde, minstens 5 s ertussen (een
  grotere `Crawl-delay` gaat voor), altijd met dezelfde naam `ProjectBrain-bronnenlezer/1.0 (persoonlijke lezer voor
  een gebruiker)`. Alleen de persruimte zelf: een omleiding of link naar elders (www.antwerpen.be) wordt nooit gevolgd.
  Een weigering stopt het lezen; er wordt niets omzeild.
- **De feed toont alleen de tien laatste.** Een activiteit uit een ouder persbericht blijft staan tot haar laatste dag
  voorbij is. Een persbericht dat nog in de feed staat, wordt elke ronde opnieuw gelezen, zodat een wijziging (volzet)
  meekomt. Lukt één persbericht niet, dan blijven alleen zijn vorige activiteiten staan (`bericht_<code>`).
- **Een activiteit, bij twijfel niets.** Per stuk (de blokken onder één kop, meestal een district; zonder kop het hele
  persbericht) hoogstens één activiteit, alleen met:
  - precies één korte regel die met een datum begint ("Zaterdag 28 november van 14 tot 16.30 uur"), met één dag of één
    aaneengesloten periode ("zaterdag 5 en zondag 6 december"). Twee datumregels, een andere dag in een andere korte
    regel (een inschrijvingsdatum), een dag vóór het persbericht of een weekdag die niet klopt: niets;
  - een plaats: een regel met een straat en een huisnummer, of "Waar:"/"Locatie:"/"Plaats:"/"Adres:", of
    "<plek>, <district>". Zonder huisnummer zoekt de verversing het nummer daarna zelf in de open data van de stad (zie
    "Altijd het huisnummer"). Geen plaats (een stoepbezoek aan huis): niets;
  - een district dat vaststaat, uit de kop, de plaats of de straat (de straatas in `site/geo/`), zonder tegenspraak;
  - een uur, of een woord dat zegt dat het een activiteit voor het publiek is (feest, voorstelling, markt, stoet ...).
  Het uur komt uit de datumregel of de enige korte regel met een uur; meer uren ("om 10.30 uur en 14 uur") blijven in
  `timeText`. De titel is die van het persbericht, met de kop erbij als het er meer dan één aankondigt ("... (Berchem)").
  De info zegt alleen waar het vandaan komt, of je moet inschrijven en of het volzet is; de link is de eerste link voor
  meer informatie die niet naar de persruimte gaat, zonder vraag of anker.
- **Nooit.** Een persbericht over een zitting van raad of college (eBesluit heeft die al), over een beleidsbeslissing,
  een investering of een controle, of dat een partij noemt (`lib/politiek.mjs`, dezelfde lijst als de kalenderfeeds):
  niets van N-VA en geen andere politiek. Een blok met een perscontact, een verantwoordelijke, een mailadres of een
  telefoonnummer wordt overgeslagen vóór er iets uit gelezen wordt; een titel, kop of plaats met een mandaat (schepen,
  burgemeester, gedeputeerde ...) of het woord verhuis geeft geen activiteit. De inleiding en de auteur worden nooit
  overgenomen.
- **De provincie.** Een activiteit van de provincie (het woord provincie of provinciaal, of een link naar
  provincieantwerpen.be) komt er alleen op met een link en als het persbericht zegt of je moet inschrijven; is ze
  volzet, dan niet. Een andere activiteit die volzet is, komt er wel op, met "Volzet volgens het persbericht.".
  Nagekeken wordt wat het persbericht zegt: de kalender van de provincie zelf verbiedt robots.txt (`/nl/kalender`).
- **Geen dubbel.** Staat dezelfde activiteit al in een andere bron (overlappende dag, en hetzelfde adres, of in hetzelfde
  district hetzelfde uur of dezelfde straat met een gedeeld inhoudswoord zoals "Sint"), dan krijgt het item `sameAs` met
  de id daarvan: de feed toont één punt, met beide bronnen. Met voorrang vóór `stad-districten` (dat zolang
  www.antwerpen.be weigert vaak alleen "District X, locatie via de officiële bron" heeft) en na de bronnen van district
  Antwerpen zelf. Staat ze al als handmatig item op de site, of in een nieuwer persbericht, dan valt ze weg.
- Groep `stad`, met `inDistrict` per activiteit; geen krimpgrens (nul aankondigingen is normaal). Het bronbestand
  ontstaat bij de eerste verversing; `node scripts/fetch-sources-stad-persberichten.mjs --dry-run` leest zonder te
  schrijven en toont per activiteit dag, uur, district en titel.

## Markten (`stad-markten`)

- Eén verzoek naar GIPOD:
  `https://geo.api.vlaanderen.be/GIPOD/ogc/features/v1/collections/INNAME_PUNT/items` met
  `filter=Type='Evenement' AND PublicDomainOccupancyTypes LIKE 'Markt%' AND Owner LIKE 'Stad Antwerpen%'`
  (`filter-lang=cql-text`), het venster nu tot 365 dagen later en de bbox van de stad.
- Optioneel een tweede verzoek, 2 seconden later: de marktlijst van de stad
  (`geodata.antwerpen.be/arcgissql/rest/services/P_Portal/portal_publiek3/MapServer/202`). Haar `id` is
  de GIPOD-`Reference` (MA1, MA5 …) en geeft district en postcode. Faalt ze, dan gaan de markten zonder
  postcode door.
- Weg: parkeerrijen (`*_P`, "Parkeervoorziening …"), elke rij met "Ambulante handel", geannuleerde rijen,
  een eigenaar die niet "Stad Antwerpen" is, en een markt waarvan marktlijst en coördinaten elkaar
  tegenspreken over district Antwerpen.
- Titel zoals "Gemengde markt Kioskplaats"; `Start`/`End` staan in UTC en worden Brusselse tijd;
  `inDistrict` komt uit de coördinaten en de officiële districtsgrens (`pointInDistrict`).
- Per markt alleen de **eerstvolgende** marktdag die nog niet voorbij is, zodat de markten de stadsgroep
  niet overspoelen. Gemeten op 28-09-2026: 23 markten, waarvan 8 in district Antwerpen.
- De bronvermelding van een markt is de GIPOD-datasetfiche, geen link per rij: "Bron: GIPOD (Digitaal
  Vlaanderen)" met https://metadata.vlaanderen.be/srv/api/records/2b4b3bb7-cadc-41a0-b5ae-796a84a20b52. Een
  `INNAME_PUNT`-rij toont `ContactOrganisations` (naam, e-mail, telefoon van een contactpersoon) met één
  klik; op 17-10-2026 was dat veld bij 0 van de 26 marktrijen gevuld, maar dat hangt af van wat de beheerder
  invult. De rij-id blijft alleen in de code (de controle op `feature.id`); het GIPOD-id staat in
  `externalId`. Voor bezoekers linkt een markt naar de marktpagina van de stad (`infoUrl`), ook in de .ics.
  `allowedHosts` van de bron is `www.antwerpen.be` en `metadata.vlaanderen.be`: een ruwe rij komt niet meer
  door de validatie. Een bronbestand van vóór deze regel zet `build:sources` om (`zonderRuweGipodBron` in
  `lib/source-feed.mjs`); de verversing schrijft het opnieuw.
- Licentie: Modellicentie Gratis Hergebruik v1.0, met bronvermelding.

## Koopzondagen (`stad-koopzondagen`)

- Eén `GET https://www.antwerpen.be/info/koopzondagen` per ronde (`accept: text/html`, geen redirects,
  20 seconden time-out, hoogstens 2 MB), zonder herhaling: de lijst verandert een paar keer per jaar.
- Waarom HTML en niet de portaal-API (`page-content-by-uuid`) zoals de districtskalender: dit is een
  infopagina van de nieuwe generatie zonder portaal-id van 24 hextekens; een API-adres raden levert niets
  zekers op. De gerenderde HTML is wat de stad publiceert.
- Gelezen wordt alleen de `<ul>` direct na de kop "Koopzondagen in <jaar>" (er mogen er meer zijn, zoals
  rond de jaarwissel). Scripts worden eerst weggeknipt (de Next.js-payload herhaalt de lijst ge-escapet);
  het contactblok onderaan de pagina wordt nooit gelezen. De ruwe HTML wordt nergens bewaard.
- Een regel telt alleen als hij volledig "<dag> <maand> <jaar>" is, optioneel met ": <korte context>"
  (Pasen, zomersolden, Allerheiligen …). Het jaar moet dat van de kop zijn en de dag een zondag. Een uur,
  een ander jaar, een andere weekdag of een dubbele datum: niet publiceren.
- Titel "Koopzondag", met de context tussen haakjes ("Koopzondag (Allerheiligen)"); uur "Info"; plaats
  "Toeristisch centrum Antwerpen", zoals de pagina het gebied noemt. Die zone ligt volledig in district
  Antwerpen, over de postcodes 2000 (kaaien, centrum, Eilandje) en 2018 (Pelikaanstraat, Quellinstraat,
  Britselei): daarom `postcodes: ["2000", "2018"]` en `inDistrict: true`. Groep `stad`. Zonder postcodes
  zou de samenvoeging een "Koopzondag" van een ander district (bijvoorbeeld Deurne, 2100) of een UiT-item
  in Wilrijk met deze koopzondag samenvoegen, en er als hoofditem zelfs `inDistrict: true` van maken; een
  UiT-item met alleen 2000 blijft nu een apart item (dubbel is beter dan een verkeerd district).
- Infotekst, voor elke datum dezelfde en neutraal: "Koopzondag in het toeristische stadscentrum volgens
  de lijst van stad Antwerpen. Openingsuren verschillen per winkel." Geen juridische uitleg over wie
  wanneer open mag: die staat op de officiële pagina (die nieuwe regelgeving aankondigt).
- Alleen komende koopzondagen (datum ≥ vandaag, Brusselse tijd). Na de laatste koopzondag van het jaar is
  0 items gezond: voorbije data tellen nooit als krimp.
- De kop verdraagt een harde spatie (letterlijk of als `&nbsp;`) en een dubbelpunt voor of na `</strong>`.
- Fouten: geen 200 of geen HTML → `error` met de HTTP-code of `not_html`; een body die halverwege wegvalt
  → `body_read_failed`; meer dan 2 MB (geteld in tekens, na het lezen) → `too_large`; geen lijst meer op
  de pagina (andere opmaak) → `error` met `no_list`. In al die gevallen blijven de vorige items staan.
  Een lijst die ineens (bijna) niets meer oplevert, valt onder de gewone krimpgrens (`suspicious_drop`).
- Gemeten op 28-09-2026: 15 koopzondagen in 2026, waarvan 6 komende (4 oktober t/m 27 december).
- Licentie: open data van stad Antwerpen (Vlaamse gratis open data licentie), met bronvermelding.

## Foren, schoolstraten en projecten van het district

Drie gratis bronnen zonder sleutel, elk met een eigen fetcher in `npm run refresh`. Faalt er één (geen
antwoord, geen 200, geen JSON, een lege of afgekapte laag), dan blijven haar vorige items staan en meldt
`refresh-status.json` de foutcode; een grote daling valt onder de gewone krimpgrens. Een bron die nog
nooit opgehaald is, meldt `npm run sources:health` als "nog niet opgehaald".

- **Foren** (`district-foren`, `lib/asign-foren.mjs`): de rijen van district Antwerpen uit A-Sign laag 0.
  Eén punt per periode (`periode1`–`periode3`), niet per dag. De periodetekst gaat voor op `begindatum` en
  `einddatum`: in oktober 2026 stond de einddatum van de Winterkermis op 2026-01-03 voor "4 december – 3
  januari". Het jaar komt van `begindatum` en rolt door over de jaargrens (`lib/periode-tekst.mjs`).
  Alleen de velden id, niveau, locatie, district, periode1-3, naam, begindatum en einddatum worden
  opgevraagd. Plaats en postcode komen uit de straatas (`site/geo/straten.json`).
- **Schoolstraten** (`district-schoolstraten`, `lib/schoolstraten.mjs`): per schoolstraat in het district
  één punt "Schoolstraat <straat>" over het lopende schooljaar (1 september tot 30 juni; in juli en
  augustus het volgende), met de venstertijden per weekdag. Thema "Werken", zodat de straatfiche het bij
  "Werken & verkeer" toont. Een proefopstelling krijgt een agendapunt op haar startdag, en een schoolstraat
  die definitief wordt een agendapunt op die dag. De foren vragen vlak ervoor aan dezelfde host
  (geodata.antwerpen.be), dus de fetcher wacht eerst 1 s: hoogstens 1 verzoek per seconde per host.
  Een datumveld dat geen geldige dag is (bv. een epoch buiten het bereik van `Date`), telt bij foren en
  schoolstraten als leeg; de verversing crasht er niet op.
- **Projecten** (`district-projecten`, `lib/district-projecten.mjs`): projectpagina's (heraanleg,
  vergroening, schoolstraten, speelterreinen …) uit het kanaal van district Antwerpen. Een blok
  "Inspraakmoment" of "Infomoment" met een regel `datum:` (plus `tijdstip:` en `locatie:`) wordt een
  agendapunt; een blok "Bevraging" met "tot (en met) <dag>" een deadline; een tabel met een fase- of
  zonekolom en een periodekolom (of start en einde) geeft één werkenpunt per fase. Vage periodes ("augustus
  2026 - begin 2027") worden de ruimste dagen en krijgen "(data bij benadering)"; "Start: 3 augustus 2026"
  in het blok "Fase 2" maakt de start exact. Deze bron vervangt de handmatige heraanleg-items die in
  `site/agenda.js` stonden.
  - Privacy: de kanaalrespons bevat personeelsvelden (`creator`, `assignee`, `lockOwner`) en namen en
    nummers van aannemers. `projectPage()` houdt alleen titel, tags, `publishUntil` en de tekst van tekst-
    en tabelblokken over; blokken "Meer info", "Contact" en "Samenstelling" worden overgeslagen, en de
    pagina's over de districtsraad, subsidies en reglementen zijn geen projecten. Plaatsen en zones houden
    hun huisnummer (regel van de eigenaar van 26 oktober 2026: altijd het exacte adres, ook "Proefmeir 24 2000
    Antwerpen" en reeksen als "135-137"), maar verliezen telefoonnummers, e-mailadressen, een zin om te bellen of
    te mailen en een busnummer ("34 bus 2": één appartement) (`zonderContact`). De id van een fase komt nog uit de
    zone zonder huisnummer (`zonderHuisnummers`), zodat de historiek geen nieuwe fase ziet. Er komt geen vrije
    tekst van de pagina in een item, buiten datum, uur, plaats, fase en zone.

## Speelstraten via GIPOD

De operationele agenda gebruikt GIPOD als tweede officiële bron naast eBesluit. Een GIPOD-record telt alleen als speelstraat wanneer:

- `Type = Evenement`;
- `PublicDomainOccupancyTypes` expliciet `Speelstraat` bevat;
- status `Concreet gepland` of `Lopende` is;
- het GIPOD-punt exact binnen District Antwerpen valt;
- de beschrijving een concrete locatie bevat met postcode 2000, 2018, 2020, 2030, 2050 of 2060 en een straatnaam;
- de totale periode maximaal 14 dagen duurt.

Contactorganisaties, aanvragers en andere bronvelden worden niet overgenomen. Een langer of niet concreet record wordt niet gepubliceerd. Deze GIPOD-laag geeft operationele straat + periode; eBesluit blijft de juridische bron voor de volledige goedkeuringslijst en eventuele weigeringen.

Stand 17 oktober 2026: GIPOD heeft 44 speelstraten in Vlaanderen, maar geen enkele van stad Antwerpen of in het district; deze regel levert dus niets. De stad zet haar speelstraten wel in een publieke kaartlaag `Feniks_speelstraat` (ArcGIS Online van Stad Antwerpen: per speelstraat een dossiernummer, begin- en einddatum, status en het vlak, geen namen; 8 speelstraten van 31 oktober 2026 tot 1 januari 2027, waarvan 2 in het district). Die laag staat niet op het open-dataportaal en vermeldt geen licentie: ze wordt pas ingelezen als de eigenaar dat beslist (zie de brongrens Speelstraten in `docs/COVERAGE_MATRIX.md`, met het bouwplan). Een evenementendossier in A-Sign met het woord "speelstraat" wordt al een agendapunt via `district-asign-evenementen`.

## AWV-werfdata (`awv-werf-supplement`, geen agendabron)

Een aanvulling op de GIPOD-werkenlaag, geen bron van agendapunten (`lib/awv-werf.mjs`,
`scripts/fetch-sources-awv-werf.mjs`, `site/works-awv-supplement.js`). De bron staat in `lib/source-feed.mjs`
met `aanvulling: true`: ze heeft haar eigen itemvorm, `build:sources` slaat het bestand over (het komt nooit in
`agenda-feed.js`) en ze krijgt wel haar eigen regel in `refresh-status.json`, met de gewone telling "leeg".

- Vraag: `awv:Werf_Innames` op https://opendata.apps.mow.vlaanderen.be/opendata-geoserver/awv/wfs, in het kader
  van het district (Lambert 72), totdatum vanaf vandaag, status `InUitvoering`, `ConcreetGepland` of
  `ConcreetVoorUitvoering`, met een vaste lijst velden (nooit `Omschrijving`, `URL` of `Buffer_publicatie`).
  De server rekent terug in EPSG:3857 (in WGS84 rondt hij af op 3 decimalen); de fetcher zet om met de exacte
  formule (minder dan 1 cm verschil met pyproj).
- Daarna `awv:Werf_Lokale_omleidingen` op `Inname_ID`, in blokken van hoogstens 100 (200 gaf HTTP 414), met
  hoogstens 2 vragen tegelijk; alleen voor wie een omleiding geldt, niet de lijn.
- Alleen innames met een GIPOD-id waarvan de lijn de exacte districtsgrens raakt. Een inname zonder einddatum
  valt weg. Eén item per GIPOD-id, met `date` (vroegste van) en `endDate` (laatste tot).
- Tekst alleen via een woordenlijst; de fase alleen als "Fase 2" of een maandnaam; de soort werk alleen uit de
  vaste lijst van 23 AWV-categorieën (`AWV_SOORTEN`). De afdeling is Antwerpen, Lantis, TO (tunnelorganisatie) of
  anders "AWV".
- Faalt gesloten: een fout, een afgekapt antwoord (`numberMatched` groter dan wat er kwam, of 2.000 innames),
  ongeldige JSON of een ongeldig bestand, en 0 innames terwijl de vorige ronde er meer dan 20 had
  (`suspicious_drop`; `AGENDA_ALLOW_DROP=awv-werf-supplement` laat een bewuste daling toe). Het vorige bestand
  blijft dan staan. De site toont een bestand ouder dan 3 dagen niet meer.
- Proefverversing van 17 oktober 2026: 174 innames in het kader, 118 bewaard, 118 aanvullingen van 19 werven,
  28 lokale omleidingen, 89 KB, 19 seconden.

## Evenementen uit eBesluit (`district-ebesluit-evenementen`)

Collegebesluiten noemen een evenement bij naam, met dag, uren, plaats, opbouw en afbouw. De fetcher
`scripts/fetch-sources-ebesluit-evenementen.mjs` (code in `lib/ebesluit-evenementen.mjs`) draait als
laatste in `npm run refresh:fetch`, gratis en zonder AI:

- **Zoeken:** eigen zoektermen "Evenementen", "muziekactiviteit", "Districtsfonds", "Intrede", "Halloween"
  en "feestelijkheden" (de raadskalender van `district-ebesluit` verandert niet), op zittingsdatum van 60
  dagen terug tot 120 dagen vooruit, met `searchKeyword()` uit `lib/ebesluit-discovery.mjs`. Hoogstens
  1 verzoek per seconde, met de User-Agent van `lib/fetch-util.mjs` en een `Referer`.
- **Welke besluiten:** "Evenementen - <naam>. Organisatie - Goedkeuring" (college of districtscollege),
  "Toelating muziekactiviteit - <organisator>, voor <evenement>, <adres>" en "Districtsfonds: beleef je
  buurt!" van district Antwerpen, ook als "Bekrachtiging". De rest valt weg op de titel.
- **Aanpassingen en intrekkingen:** een "Aanpassing data", rechtzetting of intrekking noemt het oudere
  besluit (`vervangt`: "met kenmerk <code>" of "het besluit van <dag> (jaarnummer N)" in Artikel 1). Een
  intrekking of een nieuwe datum maakt het oude geen agendapunt meer, ook als de nieuwe dagen niet te lezen
  zijn (`wijziging: "data"`). Een rechtzetting van iets anders (bv. het geluidsniveau) laat de oude dagen
  staan. Dezelfde regel geldt voor een jonger besluit van dezelfde soort met dezelfde naam en plaats.
- **Lezen:** alleen nieuwe ids (hoogstens 100 per verversing en 150 s; de rest volgt de volgende ochtend),
  met vaste zinpatronen: Artikel 1 ("keurt de organisatie door … van het evenement … op … in … goed"),
  "vindt plaats op …", "zal doorgaan van … tot en met …", "van … uur tot … uur", "De opbouw start op … en
  de afbouw eindigt op …" en de vaste tabel van het Districtsfonds. Niet gepubliceerd: alleen naam en
  zittingsdatum uit de titel.
- **Uitvoer:** `site/sources/evenement-besluiten.json` met alle gelezen besluiten (ook buiten het
  district): de cache per id en de invoer voor de koppelstap "besluit" in de parcoursherkenning. En
  `site/sources/district-ebesluit-evenementen.json` met agendapunten voor goedgekeurde besluiten met een
  plaats in het district (postcode 2000, 2018, 2020, 2030, 2050 of 2060, een straat van het district of
  een gebied zoals Linkeroever). Een muziekactiviteit alleen met een organisator met rechtsvorm of een
  publieke instelling (stad, district, provincie, autonoom gemeentebedrijf, FOMU): een feest van een
  privépersoon hoort niet in de agenda.
- **Privacy:** het blok "Samenstelling" wordt weggeknipt vóór er iets gelezen wordt; een organisator of
  aanvrager alleen met rechtsvorm (vzw, bv, nv, …) of als publieke instelling; nooit een
  ondernemingsnummer, IBAN of het adres van de aanvrager (zijn zetel, zijn woonplaats in de betaaltabel).
  De plaats van het evenement staat er met haar huisnummer (regel van de eigenaar van 26 oktober 2026, leesversie
  3), nooit met een busnummer; de naam nooit met een adres: een muziektitel zonder postcode ("Feest, Proefstraat
  12. District Antwerpen") geeft naam "Feest" en plaats "Proefstraat 12, District Antwerpen". Uit de tabel van
  het Districtsfonds komen alleen straten met het huisnummer erachter, postcodes en gebieden, nooit een ander
  woord (die cel noemt soms ontwerpers of bewoners bij naam), in de volgorde van de cel (de hoofdplaatsen eerst).
  Een besluit dat met leesversie 2 gelezen was (de plaats zonder nummer), wordt opnieuw gelezen; tot dat lukt,
  blijft het oude besluit met zijn agendapunt staan, en het bestand houdt leesversie 2 tot alles opnieuw gelezen
  is. Elk gelezen besluit draagt zijn eigen `leesversie`: een besluit dat al opnieuw gelezen is, wordt niet nog
  eens gelezen, ook als één pagina blijvend faalt (dan alleen die ene). `validate:data` controleert het bestand.
- **Eén ongeldig besluit legt de bron niet stil:** een besluit dat de vorm- of privacycontrole niet haalt,
  wordt opgekuist (zonder naam, organisator en plaats blijft het in de cache, maar wordt het geen
  agendapunt) of valt weg; de rest wordt gewoon geschreven. Een "@" in een naam wordt "at".
- **Zoekfunctie onbruikbaar** (een blijvende 5xx, of het venster genegeerd): dan zoekt de bron via de kalender,
  zie "eBesluit: de kalender als `/zoeken` onbruikbaar is". Dat geldt ook voor `district-ebesluit`.
- **Fout bij het zoeken:** faalt ook de kalender, dan blijven beide bestanden zoals ze waren,
  `fetchStatus: "error"` met de fout van `/zoeken`. Een kapotte detailpagina houdt de rest niet tegen en
  komt de volgende keer opnieuw aan de beurt.
- Gemeten op 10-10-2026: 60 besluiten, 36 gelezen in 42 tot 45 s, 8 komende agendapunten (onder meer de
  Antwerp Marathon op 18 oktober, met opbouw vanaf 12 en afbouw tot 21 oktober).
- **Eigen fetcher:** deze bron heeft een eigen script en een eigen budget (4 min), in plaats van
  `scripts/fetch-sources-ebesluit.mjs` uit te breiden. Zo blijven de raadskalender (`district-ebesluit`) en
  haar zoektermen ongewijzigd, en houdt een fout of traagheid hier de raadskalender niet tegen.
- **Ontdubbelen met A-Sign:** een besluit dat `district-asign-evenementen` aan een dossier koppelt (zie
  "Koppelen met een besluit" onder), wordt één agendapunt met beide bronnen (`sameAs`), over de ruimste
  periode van de twee. Een besluit zonder overeenkomend dossier blijft een eigen agendapunt. De koppelstap
  "besluit" in de parcoursherkenning zelf (P3b) is er nog niet.

### De andere districten (`stad-ebesluit-evenementen`, sinds 11-11-2026)

Zolang www.antwerpen.be automatische lezers weigert (sinds 23-10-2026), komen er geen nieuwe activiteiten van de negen
andere districten meer binnen via `stad-districten`. Dezelfde zoekronde van eBesluit levert ook besluiten van het
college van burgemeester en schepenen over evenementen in die districten (in oktober 2026 onder meer de Jaarmarkt van
Hoboken, de Reuzenstoet in Borgerhout en De Grote Schijn in het Rivierenhof). Die worden nu een tweede bron, in de groep
`stad`:

- **Welke besluiten:** dezelfde soorten en regels als hierboven (goedgekeurd, gelezen, met dag(en), naam en plaats; een
  muziekactiviteit alleen met een organisator met rechtsvorm of een publieke instelling), maar met een plaats in een
  ander district van de stad (`inAnderDistrict` in `lib/ebesluit-evenementen.mjs`): een postcode van de stad buiten
  district Antwerpen, of de naam van een ander district (Berchem, Borgerhout, Deurne, Merksem, Ekeren, Wilrijk, Hoboken,
  Berendrecht, Zandvliet, Lillo, Borsbeek, Spoor Oost). Een postcode of naam van een buurgemeente (Mortsel, Edegem,
  Schoten, Zwijndrecht) telt niet.
- **Alleen het college:** een besluit van een ander districtscollege wordt niet gelezen: de vorm van die pagina's is
  niet nagekeken. Een collegebesluit met een ander district in de titel wordt nu wel gelezen (vroeger alleen wat in het
  district kon liggen); dat zijn er een handvol per maand, binnen dezelfde grenzen (100 pagina's, 150 s, 1 per seconde).
- **Uitvoer:** `site/sources/stad-ebesluit-evenementen.json`, ids `stad-ebesluit-ev-<code>-<dag>`, `inDistrict: false`.
  Een fout bij het zoeken houdt beide bronbestanden (en `evenement-besluiten.json`) zoals ze waren.
- **Geen extra zoekvragen:** dezelfde fetcher (`scripts/fetch-sources-ebesluit-evenementen.mjs`, `sourceIds` in
  `lib/source-registry.mjs`). Het bestand ontstaat bij de eerste verversing (`bootstrapOptional`).
- Gemeten op 11-11-2026 met de gewone User-Agent: 46 besluiten, 1 komend agendapunt in een ander district (De Grote
  Schijn 2026, Rivierenhof, tot 22 november); in district Antwerpen 11.

## Evenementen op straat uit A-Sign (`district-asign-evenementen`)

Op straat lopen veel meer evenementen dan er in de kalenders staan: de evenementendossiers van de stad
(A-Sign, laag 22 en 23). Deze bron maakt er agendapunten van, gratis en zonder AI
(`lib/asign-evenementen-agenda.mjs`):

- **Afgeleid, geen eigen verzoeken:** de bron draait in `npm run refresh:herkenning`, na de
  parcoursherkenning (`lib/parcours-herkenning-refresh.mjs`), met de dossiers die die stap al ophaalt en
  verrijkt (vorm, straten, gebied). Ze staat in `AFGELEIDE_BRONNEN` in `lib/source-registry.mjs`, niet bij
  de fetchers.
- **Bronstatus:** die stap zet de regel van de bron in `refresh-status.json` (`lib/afgeleide-bronstatus.mjs`),
  en `scripts/refresh-fetch.mjs` neemt die regel 's anderendaags over tot de stap ze bijwerkt. Zo zien
  `sources:health`, de job source-health en de site de bron zoals elke andere: een tijdelijke fout (een 503
  van A-Sign of de straatas) is "stale", een waarschuwing; een blijvende fout of een krimp is een fout, met
  de errorCode erbij. Zonder regel (vóór de eerste ronde met deze stap) leest `sources:health` het bestand
  zelf ("nog niet afgeleid", "verouderd" na 48 uur: een melding).
- **Het vorige bestand blijft byte voor byte staan** (en de regel zegt "error") als de straatas niet
  antwoordt (zonder straten zouden de titels "in district Antwerpen" zeggen en zouden dossiers ten onrechte
  samenvallen), als de herkenning faalt (A-Sign plat of gekrompen), bij elke andere fout, en bij een
  plotse krimp (`suspiciousDrop`: meer dan de helft minder komende agendapunten, of nul). Een krimp gaat
  wel door als het vorige bestand al meer dan 3 dagen oud is (dan is ze echt) of met `AGENDA_ALLOW_DROP`.
  `sources:health` vergelijkt deze bron daarom niet nog eens met HEAD (`shrinkGuard: false`).
- **Welke dossiers:** binnen de districtsgrens (`lib/district-antwerpen-grens.geojson`), niet geweigerd of
  afgelast, met een evenementdag van vandaag tot en met 60 dagen vooruit. Een dossier dat het district
  alleen aan de rand raakt (minder dan 20 % van de route binnen de grens, zoals een loop in Ekeren die even
  over de grens gaat), hoort bij een ander district en staat niet in de districtslijst; een handfiche
  beslist zelf (`binnenDistrict`, met de hand nagekeken). Een aanvraag die nog niet goedgekeurd is, telt
  mee; de tekst zegt dat dan, met de dag van de laatste wijziging in A-Sign ("laatst gewijzigd op …:
  aanvraag nog niet goedgekeurd"). Niet de dag van de verversing: dan zou elk item elke ochtend veranderen.
- **Eén agendapunt per evenementdag.** Opbouw en afbraak zijn geen eigen agendapunten: ze staan in het
  veld `fasen` en in één zin ("Opbouw vanaf …, afbraak tot …"). De naam van een fase komt uit faseNaam
  van A-Sign, een vrij in te vullen veld: alleen een vaste vorm ("Evenement", "Opbouw", "Afbraak",
  "Opname periode 2"), "Opname", een district of een straat van het item (`veiligeFase` in
  `site/witte-lijst.js`; de controle van het bronbestand weigert elke andere naam). Een dossier met meer dan 7 evenementdagen
  (een installatie van weken) krijgt één agendapunt per doorlopende reeks. De dagen van een handfiche gaan
  voor op die uit A-Sign. Een dossier zonder fase "Evenement" (alleen opbouw, of filmopnames met
  "Opname periode …") of met een evenementfase van meer dan 62 dagen (een constructie of plaatshouder
  van een jaar) is geen evenement en krijgt geen agendapunt.
- **Titel**, in deze volgorde: de naam uit de handfiche; de automatische naam (bij "zeker" de naam, bij
  "waarschijnlijk" "Vermoedelijk <naam>"); de naam uit een gekoppeld besluit van eBesluit (zie hierboven);
  de soort ("Studentenactiviteit in de Kerkstraat"); anders wat en waar, zonder belofte: "Evenement in de
  Kerkstraat: lus van 3,3 km, naam onbekend" (de vorm uit A-Sign: een lus of route met haar getekende
  lengte als het dossier één lijn heeft of lijnen die een keten vormen zonder dat een ervan zelf een lus
  is, anders een parcours door N straten, of een verkeersvrije zone). Losse lijnen, of lussen vanaf één
  punt (twee afstanden van een loop), zijn geen route van hun som; ook de kaart zegt dan "N
  parcourslijnen, samen ongeveer X km" (`eenRoute` in `lib/parcours-herkenning.mjs`). De tekst zegt
  waarom er geen naam is (bij een handfiche wat er nagekeken is) en dat een besluit meestal 2 tot 6 weken
  vooraf komt; een naam wordt nooit verzonnen of op een gok gekoppeld. Tot 12 oktober 2026 heette dat "—
  naam volgt": 12 van de 68 punten, waarvan er 3 wel een bron hadden (een besluit dat na de
  ochtendverversing verscheen, "Praalwagens" in de innamebeschrijving, en een naam die alleen in besluiten
  over een bestek en standplaatsen staat; die laatste kreeg een handfiche).
  Een soort die de herkenning alleen vermoedt (uit de plek, de periode en vroegere dossiers) staat er als
  "Vermoedelijk een studentenactiviteit in de Kerkstraat", met de zin "Soort vermoed via …; niet
  bevestigd." Alleen het trefwoord in het dossier zelf (speelstraat) heet "De soort staat in het dossier".
  Een tunnel is nooit "de straat" van een evenement, en de straat in de titel ligt op de route (begint een
  parcours aan een kruispunt, dan niet de dwarsstraat). Uren in dezelfde volgorde: de handfiche, dan het
  besluit (alleen op zijn dagen), dan de automatische fiche; een beginuur alleen bij een eenduidige reeks.
  Geeft de handfiche geen reeks, dan het beginuur uit het besluit als de fiche dat uur zelf noemt (de
  Marathon: "start om 9 uur" en 9 uur in het besluit).
- **Koppelen met een besluit** (eBesluit, P3a): een gemeenschappelijke evenementdag en de straat van het
  besluit. Een besluit over één vaste plek (Districtsfonds, muziekactiviteit) hoort bij hoogstens één
  dossier, en alleen als die straat de eigen plek van het dossier is (het begin, het einde of een inname):
  een stoet die de straat van een buurtfeest kruist, krijgt die naam niet. Een evenementbesluit (College)
  hoort bij de dossiers met hun eigen plek in die straat (startzone en parcours worden één agendapunt),
  anders bij het enige dossier waarvan de route erdoor loopt. Zijn er meer kandidaten, dan alleen het ene
  dossier dat zelf al een naam draagt die op die van het besluit lijkt (de Marathon: het parcours met de
  handfiche "TREK Antwerp Marathon", niet de zone in het Eilandje die ook langs de Rijnkaai loopt); anders
  geen naam. Zonder plaats: dezelfde opbouw- en afbouwdag bij precies één dossier. De plaats uit het besluit
  komt vooraan in de plaats van het agendapunt.
- **Twee dossiers, één evenement:** dossiers op dezelfde dag met dezelfde titel (alleen als die een eigen
  naam of een straat noemt), hetzelfde besluit of hetzelfde punt uit de kalender worden één agendapunt; de
  beste titel wint (hand, zeker, besluit, vermoeden, soort, vermoede soort, zonder naam) en de tekst noemt
  het andere dossier. Komen zo dagen samen (de dagen van een festival uit een besluit), dan beslaat het
  agendapunt de ruimste periode.
- **Straten:** `stratenVanParcours()` uit `site/parcours-straten.js` op de parcoursvormen en apart op de
  verkeersvrije zones, plus de straat waar het begint. Ze staan in het veld `straten` (hoogstens 60) en
  kort in de plaats ("Meir, Groenplaats, Schoenmarkt en 35 andere straten").
- **In de districtslijst** alleen een dossier met een naam, met een soort én een straat (of een wijk), of
  met een parcours of een verkeersvrije zone over minstens 2 straten. Een soort zonder plek
  ("Studentenactiviteit in district Antwerpen") zegt niets over een straat. De plekpagina blijft alle
  dossiers tonen (live uit A-Sign).
  Op de site valt een dossier zonder herkenbare soort onder "Buurt & straat" (`site/event-types.js`).
- **Speelstraten:** het trefwoord "speelstraat" in het dossier zelf geeft "Speelstraat in de …". Tot en met
  10 oktober 2026 staat er geen enkele speelstraat in A-Sign.
- **Ontdubbelen** met de districtskalender en het districtsnieuws: zelfde dag, en een straat van het
  dossier in de plaats of de titel van dat agendapunt, of een punt (uit `site/geo/locaties.json`) hoogstens
  250 m van de route of een inname, of dezelfde eigen naam. Het agendapunt krijgt dan `sameAs`, en
  `lib/merge-events.mjs` maakt er één item met twee bronnen van (bv. het Linkeroever Criterium). Twee eigen
  namen die niet op elkaar lijken, of twee soorten die botsen (een studentenactiviteit naast een
  wielerwedstrijd), worden nooit samengevoegd. Twee dossiers met dezelfde titel op dezelfde dag (een
  parcours en een zone van hetzelfde evenement) worden één agendapunt.
- **Geen koppeling met zichzelf:** de kaartjes op de kaart koppelen nooit aan een agendapunt dat alleen uit
  deze bron komt (`GEEN_KOPPELBRON` in `lib/kaart-uitleg-refresh.mjs`, `alleenUitDossiers()` in
  `site/place-core.js`): dat is geen tweede bron, en het kan van een buurdossier zijn.
- Na de nakijkronde gemeten op 11 oktober 2026 (Brussel), met dezelfde opgenomen brondata voor de vorige
  en de nieuwe code: 315 dossiers in het district, 2 aan de rand (de EkeRun en een dossier in Borgerhout),
  64 in de lijst (6 met naam, 46 met soort, 12 "naam volgt"), 66 agendapunten; de lijst gaat van 754 naar
  815 items (+61, was +66). Weg: 7 agendapunten "Studentenactiviteit in district Antwerpen" en de EkeRun als
  districtsitem. De Marathon is één item (A-Sign en eBesluit) om 9 uur, met de Rijnkaai vooraan. Valt de
  straatas uit (503), dan blijft het bestand byte voor byte staan en zegt de regel "stale" (de vorige code
  schreef 36 in plaats van 72 agendapunten, met "ok"). De feed groeit met 8,1 kB gzip in plaats van 13,7 kB.
- Gemeten op 10 oktober 2026 (proefverversing in een wegwerpkopie, vóór de nakijkronde): 323 dossiers in het district, 38
  zonder echte evenementfase, 212 niet in de lijst (klein en zonder naam of soort), 73 in de lijst (9 met
  naam, 52 met soort, 12 "naam volgt", 33 nog niet goedgekeurd), 74 agendapunten. 7 ervan worden één item
  met een punt uit een andere bron: de districtskalender of het districtsnieuws (het Linkeroever
  Criterium, Halloween bij CO Nova, FURIE!, Noorderlicht), eBesluit (de Heropening Anselmostraat en de
  Marathon) of, via dezelfde pagina, het nieuws van een ander district (de EkeRun). De lijst gaat van 755 naar 822
  items. De stap duurt een paar seconden bovenop de herkenning.
- **Privacy:** de omschrijving van een inname gaat nooit letterlijk mee (alleen het trefwoord
  "speelstraat"); de beheerder en de aanvrager worden niet eens opgehaald; de plaats zijn straatnamen van de
  straatas (A-Sign geeft een evenementendossier geen adres; `validate:data` weigert een nummer in die straten). Een
  huisnummer in de naam, de soort, de uren of de reden van een fiche blijft staan (regel van de eigenaar van 26
  oktober 2026: bij een evenement altijd het exacte adres); een organisator alleen met een rechtsvorm of als
  publieke instelling, en nooit met een adres; alleen postcodes van het district.

## Buurtkaart: wijken en coördinaten (geen agendabron)

- `site/geo/wijken.geo.json`: de 67 wijken van stad Antwerpen uit de laag `wijken_omgevingsinformatie`
  (geodata.antwerpen.be, `P_Portal/portal_publiek2/MapServer/97`), door de server vereenvoudigd
  (`maxAllowableOffset` 0,00005°) en afgerond op 5 decimalen (±88 KB). De site gebruikt de 24 wijken van
  district Antwerpen (`ANT01`–`ANT25`). Open data van stad Antwerpen, gratis hergebruik met bronvermelding.
  Handmatig te vernieuwen met `npm run geo:wijken`; niet in de dagelijkse ronde.
- `site/geo/locaties.json`: punt per locatietekst van een komend agendapunt, gemaakt door
  `npm run geo:refresh` (onderdeel van `npm run refresh`, na `build:sources`). Bron: Geolocation-API van
  Digitaal Vlaanderen (Basisregisters Vlaanderen, Modellicentie Gratis Hergebruik v1.0).
  - Alleen de publieke locatietekst gaat naar de API, hoogstens 150 verzoeken en 2 minuten per ronde.
  - Aanvaard wordt alleen een adres of straat in een postcode van de stad, waarvan de straatnaam en het
    huisnummer letterlijk in de locatietekst staan. Zonder postcodecontrole (straat over twee postcodes)
    alleen als de straatnaam in het antwoord onder één postcode voorkomt.
  - Niet gevonden: in `misses`, na 14 dagen opnieuw geprobeerd. Locaties van voorbije items vallen weg.
  - Faalt de API, dan blijft het vorige bestand staan en faalt de ronde niet.
  - `npm run validate:data` controleert vorm, punten binnen de stad en de privacyscan; het pad staat in
    `lib/data-lane-paths.json`.
- In de browser wordt nooit gegeocodeerd. Werken gebruiken hun eigen GIPOD-punt; items zonder punt maar met een
  officiële straat (parkeren, vergunningen) vallen in een wijk via de straatas.

## Attributie

- District: "Bron: district Antwerpen – bron stad Antwerpen (Vlaamse gratis open data licentie)".
- Andere districten: "Bron: districten van stad Antwerpen – bron stad Antwerpen (Vlaamse gratis open data
  licentie)".
- Koopzondagen: "Bron: stad Antwerpen, koopzondagen (Vlaamse gratis open data licentie)", met een link
  naar https://www.antwerpen.be/info/koopzondagen.
- Markten: "Bron: GIPOD, Digitaal Vlaanderen, en marktlijst stad Antwerpen (Modellicentie Gratis
  Hergebruik v1.0)", met een link naar de officiële datasetfiche van GIPOD op metadata.vlaanderen.be (niet
  meer naar de OGC API). De bronlink van een marktdag op de eventpagina en in de agenda is dezelfde fiche,
  met de tekst "Bron: GIPOD (Digitaal Vlaanderen)".
- Op de site staat bij elke gratis stadsbron haar eigen bronvermelding; op een eventpagina die van de bron
  met voorrang.
- AWV-werfdata (aanvulling op een werk): "Bron: Agentschap Wegen en Verkeer (AWV), open data Werf, bijgewerkt op …"
  met de datum van de jongste wijziging in de data en een link naar de metadatafiche, zoals het gebruiksrecht van
  AWV vraagt; de tekst "Volgens AWV-werfdata" laat geen goedkeuring door AWV vermoeden.
- Stad: "Bron: UiTinVlaanderen.be" met een link naar https://www.uitinvlaanderen.be, en per UiT-item
  "Bron: uitinvlaanderen.be" met een link naar de eigen UiT-pagina.
- Eén UiT-sleutel geldt voor één website: UiT-items verschijnen alleen op
  https://mijn-publieke-agenda-voor-district.onrender.com. Op een andere host staat er een link naar die site.
  UiT-items krijgen geen eigen eventpagina en staan niet in de sitemap.

## UiT: uit zonder sleutel

Stand 17 oktober 2026: wacht op de beslissing van de eigenaar (sleutel kost geld). De Search API antwoordt
zonder sleutel 401, ook op de testomgeving. Testsleutels zijn gratis maar werken alleen op de testomgeving.
Voor de echte gegevens rekent publiq 125 euro per jaar (Basic plan, één website) of een prijs op maat; leden
van het UiTnetwerk krijgen misschien een gratis integratie. Er verandert niets in de code: de eigenaar zet
`UITDATABANK_CLIENT_ID` als hij beslist.

- `UITDATABANK_CLIENT_ID` (header `x-client-id`) of, als terugval, `UITDATABANK_API_KEY` (header `x-api-key`).
- Zonder sleutel: "UiT uit: geen sleutel", `site/sources/stad-uit.json` blijft byte-identiek en
  `refresh-status.json` zegt `skipped_no_key`. Er wordt nooit een lege lijst over bestaande data geschreven.
- `UITDATABANK_SEARCH_BASE` met `search-test` erin: er wordt alleen geteld (`test_only`), niets naar `site/`.
- Venster: vandaag tot en met 30 dagen later, één item per subEvent. Geannuleerde, uitgestelde en
  onbeschikbare activiteiten vallen weg.
- Omvang (gemeten 28-09-2026 op uitinvlaanderen.be, Antwerpen + deelgemeenten): 825 activiteiten vandaag,
  1.508 in 14 dagen, 1.900 in 30 dagen. Een kleiner venster lost een limiet dus niet op.
- Limiet: hoogstens 1.500 items in `stad-uit.json` (de andere bronnen: 600). Past niet alles, dan wordt
  **alleen op een daggrens** afgekapt: alle items t/m de laatste dag die er volledig in past, nooit een
  halve dag. `coverage` in het bronbestand (`until`, `candidateCount`, `capped`) en `capped`/`coverageUntil`
  in `refresh-status.json` zeggen tot wanneer de stadsgroep volledig is. De site toont dan bij de bron
  "volledig t/m …: N van M activiteiten in 30 dagen; meer op UiTinVlaanderen" met een link naar
  https://www.uitinvlaanderen.be/agenda/alle/antwerpen.
- Paginagewicht, nagemeten met 1.900 synthetische events (3.799 kandidaten, 1.457 weggeschreven):
  `agenda-feed.js` 1,5 MB onverpakt; `npm run check` blijft groen.

## Altijd het huisnummer, nooit tegengehouden

Regel van de eigenaar (26-10-2026, herhaald op 4-11-2026): bij een activiteit altijd het exacte adres, met huisnummer.
Een activiteit wordt daarvoor nooit tegengehouden (`lib/vaste-adressen.mjs`):

1. **Aanvullen uit de lijst.** `site/sources/vaste-adressen.json` noemt vaste plekken met hun officiële adres en de
   pagina die het noemt (de eigenaar van de plek, het district, of de open data van de stad op geodata.antwerpen.be).
   `build:sources` zet het adres bij elk bronitem waarvan de locatie met zo'n naam begint en nog geen huisnummer heeft
   (`metVastAdres`). Wat het adres al zegt, valt weg: "De Groene Waterman" met alleen de straat en de postcode (een
   lezing van vóór de huisnummerregel van #218) wordt de plek met straat, nummer en postcode. Een bron die zelf een
   adres in velden geeft (UiT: straat, postcode, gemeente), zet dat al in de locatie.
2. **Vanzelf aanvullen uit de open data van de stad** (wens van de eigenaar van 16-11-2026, issue #262;
   `lib/huisnummer-uit-bron.mjs`, `npm run refresh:huisnummers`, in `npm run refresh` meteen na het ophalen). Staat een
   komende activiteit dan nog in een gebouw zonder huisnummer, dan zoekt de verversing de naam van de plek (het deel
   vóór de eerste komma, zonder "in <district>") letterlijk op in de open data van stad Antwerpen op
   geodata.antwerpen.be: sporthallen, cultuur-, erfgoed- en jeugdlocaties, concertzalen, bibliotheken en de zaalzoeker
   (Gratis Open Data Licentie, "bron stad Antwerpen"). Alleen als die naam daar precies één adres heeft, met een
   huisnummer, een officiële straat van de stad (`site/geo/straten-stad.json`) en een postcode die de activiteit zelf
   niet tegenspreekt, komt het adres in `site/sources/huisnummers-auto.json`; `build:sources` zet het dan achter de
   plek, zoals een adres uit de vaste lijst (die gaat voor). Een naam die alleen zo begint ("Sporthal X 2" voor
   "Sporthal X") telt niet. Bij twijfel (twee adressen, geen huisnummer, een andere postcode, een straat die de stad
   niet kent) vult het niets in: de plek komt dan onder `nagekeken`, en de melding hieronder zegt wat er ontbreekt.
   - Lezen: alleen van geodata.antwerpen.be (`magLezen`), met de gewone naam van de agenda, na robots.txt (die site
     heeft er geen), één verzoek per laag met een pauze ertussen, en alleen als er iets te zoeken is. Sites die
     automatisch lezen weigeren (www.antwerpen.be, api.basisregisters.vlaanderen.be, visit.antwerpen.be,
     www.districtantwerpen.be) worden nooit gevraagd; een weigering stopt het lezen. Faalt een laag, dan blijft het
     vorige bestand staan (een onvolledige lezing kan een tweede adres missen) en loopt de verversing gewoon door.
   - Een gevonden adres blijft in het bestand zolang de activiteit komt; daarna valt het vanzelf weg.
3. **Anders gewoon publiceren, en melden.** Heeft een komende activiteit dan nog geen huisnummer en is de plek een
   gebouw (geen straat, plein, markt, park, kaai of buurt; `plaatsSoort`, met de straatnamen en wijken van
   `site/geo/`), dan staat ze gewoon op de site, en komt ze op de lijst "Huisnummer ontbreekt"
   (`ontbrekendeHuisnummers`, `huisnummerMeldingen` in `scripts/sources-health.mjs`), met na de bron wat de open data
   van de stad niet gaf ("(stad-districten; niet in de open data van de stad)"). Die regels gaan met de melding
   over websites die ons weigeren mee in `melding.txt` (`npm run sources:health -- --melding`), de job-output `melding`
   van `source-health` en het issue "Melding: publieke agenda". Elke regel komt daar maar één keer: de job `alarm` zet
   alleen regels die nog nergens in het issue staan in een nieuwe reactie.
4. **Met de hand aanvullen.** Een plek op de lijst krijgt haar adres door een regel in `vaste-adressen.json` (naam, de
   namen waaraan ze herkend wordt, het adres en de officiële pagina). Openbare ruimte (markten, schoolstraten, werven,
   pleinen, kaaien, wijken) heeft geen huisnummer en komt niet op de lijst; een bron zonder plaats ("locatie via de
   officiële bron") ook niet. Een officiële straatnaam met "en" erin ("Plantin en Moretuslei") blijft één straat, en
   "<plek> in <district of wijk>" ("Rivierenhof in Deurne", een wijk van de stad) is een plek in dat gebied (issue
   #262: zulke routes, kaaien en wijken kwamen ten onrechte op de lijst).

## Een tweede bron zolang www.antwerpen.be weigert

Nagekeken op 3-11-2026, met de gewone User-Agent van de agenda en zonder iets te omzeilen:

- **Al actief, niet op www.antwerpen.be:** eBesluit (`district-vergaderingen` valt terug op de eBesluit-kalender;
  `district-ebesluit-evenementen`: activiteiten met een besluit van het district), GIPOD (markten, evenementen,
  speelstraten), A-Sign (evenementen op straat, foren) en de AWV-werfdata. Die blijven gewoon nieuwe items brengen.
- **UiTdatabank (publiq), de echte tweede bron voor activiteiten van stad en district:** de ophaler staat klaar
  (`scripts/fetch-sources-uit.mjs`, zie hierboven), zonder sleutel antwoordt de Search API 401. Wat de eigenaar moet
  doen: op het publiq-platform (platform.publiq.be, aanmelden met zijn UiTiD) een integratie "Search API" voor deze
  website aanvragen (Basic plan voor één website, of een gratis integratie vragen als lid van het UiTnetwerk), en de
  client-ID van de productieomgeving als Actions-variabele `UITDATABANK_CLIENT_ID` in deze repo zetten. Daarna vult de
  volgende verversing `stad-uit` (hoogstens 1.500 activiteiten in 30 dagen, alleen op de canonieke site).
- **Niet bruikbaar:** visit.antwerpen.be en www.districtantwerpen.be weigeren ons op dezelfde manier (403);
  het open-dataportaal van de stad (portaal-stadantwerpen.opendata.arcgis.com) heeft markten, foren en schoolstraten
  (die lezen we al), geen activiteitenkalender; de lagen van Slim naar Antwerpen op geodata.antwerpen.be hebben werven
  en omleidingen, geen activiteiten; www.slimnaarantwerpen.be en nova.antwerpen.be antwoorden wel, maar hebben geen
  gestructureerde agenda (geen iCal, geen schema.org Event).
- **Nieuwsbrieven en uitnodigingen in zijn mailbox:** de route bestaat (zie hieronder), maar de herverificatie op de
  officiële pagina lukt niet zolang www.antwerpen.be weigert, en de Gateway leverde nog geen enkel signaal. Een signaal
  zonder publieke bevestiging gaat nooit live (een uitnodiging kan besloten zijn).
- **De echte oplossing vraagt iets van de stad:** de agenda (User-Agent `publieke-agenda-antwerpen/1.0`) toelaten op
  www.antwerpen.be, of dezelfde kalender als open data publiceren.

Opnieuw nagekeken op 5-11-2026 (zelfde regels: gewone User-Agent, robots.txt gevolgd, niets omzeild):

- **Wat de officiële open bronnen de komende 30 dagen (5-11 t/m 5-12-2026) in district Antwerpen kennen**, met echte
  leesvragen: GIPOD 1.086 werken en grondwerken die lopen of beginnen (464 beginnen in die 30 dagen; volgens eigenaar
  343 Fluvius, 289 stad of district, 209 telecom, 183 Vlaamse overheid, Lantis, Infrabel of Aquafin, 39 water-link,
  6 De Lijn, 17 andere); A-Sign 2.727 dossiers met een parkeerverbod (1.643 beginnen in die 30 dagen) en 51 innames
  van openbaar domein; eBesluit 4 openbare vergaderingen van districtsraad en raadscommissies. GIPOD-evenementen:
  1.490 rijen, waarvan 1.479 markten of handel, 5 buiten het district en 6 geen uitdrukkelijk evenement, dus 0
  agendapunten (zoals hierboven).
  Fluvius en De Lijn hebben dus geen eigen bron nodig: hun werken staan al in GIPOD en dus in de werkenlaag.
- **De Lijn** heeft wel een eigen open-data-API met omleidingen en storingen (data.delijn.be, gratis sleutel via
  selfservice, Open Data Commons Attribution). Die vraagt een sleutel die de eigenaar zelf aanvraagt; er is nog geen
  ophaler voor.
- **Koopzondagen:** de wet van 20 juli 2026 (Belgisch Staatsblad 3 augustus 2026) schafte de verplichte wekelijkse
  rustdag af. Het college stelde vast dat de afwijkingen op de rustdag van 2026 (besluit van 5 december 2025)
  daarmee van rechtswege vervallen (eBesluit, besluit 2026_CBS_07405). Er komt dus geen nieuwe jaarlijst van
  afwijkingen meer om als tweede bron te lezen; de lijst "Koopzondagen" op www.antwerpen.be is een stadslijst zonder
  open-data-tegenhanger.
- **eBesluit** vraagt de verwijzer van de site zelf (`Referer: https://ebesluit.antwerpen.be/`): zonder die kop
  geeft een detail- of maandpagina een lege 403, met die kop een gewone 200. Alle eBesluit-bronnen sturen hem al mee
  (`getHtml` in `lib/ebesluit-discovery.mjs`, `lib/ebesluit-meetings.mjs`).
- **Nieuwsbrief van het district:** sinds 3-11-2026 komt hij weer binnen, maar hij linkt naar één pagina op
  www.antwerpen.be. Die kan niet nagekeken worden, dus komt er niets van op de agenda (zie hieronder).
- **UiTdatabank:** ongewijzigd. Productie kost 125 euro per jaar (excl. btw); de testomgeving is gratis maar heeft
  geen echte gegevens. Gebruik is alleen niet-commercieel, met "UiTinVlaanderen" als bron bij elk item.

Op 16-11-2026: de persruimte van de stad (pers.antwerpen.be) laat automatisch lezen toe en heeft een feed met de tien
laatste persberichten. Nieuw actief: `stad-persberichten` (zie "Persberichten van de stad" hierboven).

Opnieuw nagekeken op 11-11-2026 (zelfde regels; eerst robots.txt, daarna alleen lezen).

- **Nieuw actief:** `stad-ebesluit-evenementen` (zie "De andere districten" hierboven).
- **Nog altijd geweigerd (403 "Access Denied"):** www.antwerpen.be (ook `robots.txt`), visit.antwerpen.be en
  www.antwerpenmorgen.be; www.districtantwerpen.be stuurt door naar www.antwerpen.be.
- **Werkt, maar niet zonder toestemming:** de agenda van de bibliotheken (antwerpen.bibliotheek.be) staat open in
  `robots.txt` en elke activiteit heeft een schema.org Event met datum en adres, maar de gebruiksvoorwaarden verbieden
  hergebruik van de gegevens zonder schriftelijke toestemming van Cultuurconnect of de bibliotheek. Niet ingebouwd.
  UiTinVlaanderen laat de activiteitenpagina's toe in `robots.txt`, maar de gegevens zijn van publiq (betalende Search
  API); niet ingebouwd.
- **Verboden in robots.txt:** de webversie van de nieuwsbrieven (nieuwsbrief.antwerpen.be: `Disallow: /`) en de kalender
  van de provincie (www.provincieantwerpen.be: `Disallow: /nl/kalender`).
- **Werkt, levert weinig:** De Grote Verbinding (Lantis, degroteverbinding.be) heeft een JSON-lijst van komende
  "doe mee"-momenten (7 op 11-11-2026, vooral jobevents en doorlopend aanbod), zonder gedocumenteerde API;
  burgerbegroting.be noemt alleen de jaarfasen. Niet ingebouwd.
- **Geen activiteitenkalender:** het open-dataportaal van de stad (zoektermen evenement, activiteit, agenda,
  koopzondag, inspraak), data.europa.eu en de Vlaamse catalogus.

## Nieuwsbrieven via de Gateway

- `GET https://project-brain-gateway.onrender.com/v1/publiek/publieke-agenda/mail-signalen.json`
  (overschrijfbaar met `MAIL_SIGNALEN_URL`). De Gateway levert alleen titel, datum, plaats, groep en de
  officiële URL; nooit mailinhoud, afzenders of adressen.
- De hele payload wordt geweigerd bij één fout: schema, https, hosts (www.antwerpen.be, burgerbegroting.be,
  www.burgerbegroting.be, www.uitinvlaanderen.be), geen query of fragment, geen `@`, geen trackinghosts,
  hoogstens 200 items en 64 KB.
- Vóór elk verzoek vallen weg: een titel die zichzelf privé noemt ("persoonlijke uitnodiging", "privé",
  "besloten", "vertrouwelijk", "genodigden", "niet doorsturen"; `private_marker`) en een te algemene titel
  (minder dan 12 tekens of minder dan 2 woorden, zoals "Opening" of "Receptie"; `title_too_generic`).
  Dat is een tweede slot naast de Gateway, die als eerste beslist of iets publiek is.
- Elk item wordt opnieuw opgehaald (hoogstens 3 redirects, alleen naar toegelaten hosts, HTTP 200) en
  alleen weggeschreven als de titel als geheel (woordgrens, niet midden in een langer woord) en de
  startdatum op de pagina zelf staan. De startdatum telt in dezelfde vormen als in de paginapoort van de
  Mac (`src/publieke-agenda/datums.ts` in de Gateway): "17 oktober", "17 okt.", "17/10", "2026-10-17",
  "17.10.2026", en als begin van een reeks "3 tot 25 oktober" of "3 t.e.m. vr 25/10". Tot 12 oktober 2026
  las deze kant de afgekorte maand, de datum met punten en het begin van een reeks niet, en viel een signaal
  dat de Mac terecht doorliet hier alsnog weg (`date_not_on_page`).
- Uur, einduur, einddatum en plaats komen **alleen** uit het signaal als ze ook op die officiële pagina
  staan (een plaats als geheel of elk deel tussen komma's). Anders wordt het uur "Info" en de plaats
  "locatie via de officiële bron", zonder postcodes. Een plaats of uur uit een privémail kan zo nooit op
  de site belanden, ook niet als de Gateway zich vergist.
- 404 (niet uitgerold) of 401/403 (nog niet publiek): `disabled`. 503 of een snapshot ouder dan 3 dagen:
  eerder aanvaarde items blijven tot hun datum voorbij is, zolang de pagina ze bevestigt
  (`upstream_stale`). Andere fouten: `error`, vorige items blijven. Andere bronnen worden nooit aangeraakt.
- **Stand op 29-10-2026: de twee lanen waren nog nooit gevuld.** `mail-district` en `mail-stad` bestaan sinds
  28-09-2026 en hadden in geen enkele verversing een item: de Gateway leverde elke keer 0 signalen
  (`"signals":0` in de logregel `{"source":"mail",…}` van de verversing). `emptySince: 2026-10-10` in
  `refresh-status.json` is dus niet de dag waarop de lanen stilvielen, maar de dag waarop de teller "leeg"
  begon (#157, zie "Leeg: antwoordt wel, levert niets"). De nul komt niet van deze kant: aan de kant van de Mac
  haalde nog geen enkele mail de poorten van de Gateway (een nieuwsbrief van een toegelaten afzender, met een
  link naar een publieke pagina die zelf een komende activiteit bevestigt). Daar moet het opgelost worden, niet
  hier.
- Sinds 23-10-2026 weigert www.antwerpen.be automatische toegang (zie "De site weigert automatische toegang").
  Een signaal met een link naar www.antwerpen.be haalt hier dan de herverificatie niet (reden
  `bron_weigert_automatisch` in `reasons`), ook als de Gateway het levert.
- Na een herstart van de Gateway geeft de route even 503 (`mail_signalen_unavailable`) tot de companion het
  bestand opnieuw brengt (binnen het uur); hier is dat `upstream_stale`, geen fout.

## Privacy

Deze repo is publiek. Wat nooit in `site/sources` of `site/agenda-feed.js` komt:

- mailinhoud, namen van privépersonen, e-mailadressen, telefoonnummers, rekeningnummers;
- CMS-personeelsvelden (`creator`, `assignee`, `lockOwner`) en afbeeldingen;
- van UiT: `creator`, `contributors`, `contactPoint`, `bookingInfo`, `organizer`, `image`, `mediaObject`
  (alleen een vaste whitelist wordt gelezen);
- een URL met querystring of fragment, of een getraceerde nieuwsbrieflink.

`npm run validate:data` weigert elke tekst met `@`, een telefoonnummer, een IBAN of een `?` in een URL,
en elke verboden sleutel. `npm run lint` weigert elk bestand onder `site/` met `nieuwsbrief.antwerpen.be/t/`,
`createsend`, `cmail` of `/t/j-`.
