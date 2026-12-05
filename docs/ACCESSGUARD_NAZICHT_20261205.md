# AccessGuard-nazicht van de publieke agenda (5 december 2026)

Status: **begrensde, automatische controle van de eigen publieke site**. Dit is geen WCAG-, EAA-, beveiligings- of
conformiteitscertificaat. Alleen openbare pagina's, geen login, geen indringende test. Het ruwe scanrapport blijft
buiten deze repository.

## Wat er gemeten is

- **AccessGuard** (`runWebsiteAudit`), op de live site, za 5 december 2026 ±15.05 uur:
  - de startpagina in de diepe stand (pro, 4 pagina's: `/`, `/burgerbegroting/`, `/kalender/`, `/verleden/`);
  - de nieuwe rubriek `/burgerbegroting/` apart (gratis stand, 1 pagina).
- **axe-core** (dezelfde versie als in AccessGuard), regels WCAG 2.0, 2.1 en 2.2, niveau A en AA, op 5 pagina's
  (`/`, `/burgerbegroting/`, `/kalender/`, `/verleden/` en een activiteit), telkens op 1440 px licht, 390 px licht en
  390 px donker. De axe-stap van AccessGuard zelf liep niet volledig (zie "Aan het gereedschap").

## De cijfers

| | Startpagina (4 pagina's) | `/burgerbegroting/` |
|---|---:|---:|
| Totaal (AccessGuard) | 69 | 97 |
| Toegankelijkheid | 97 | 97 |
| Vindbaarheid (SEO) | 97 | 97 |
| Snelheid | 46 | 97 |
| Gsm | 100 | 100 |
| Links | 100 (0 kapot) | 100 (0 kapot) |
| Privacy | 97 | 97 |
| Vertrouwen | 92 | 92 |

Lighthouse (één labmeting, een momentopname): startpagina snelheid 46, toegankelijkheid 97, SEO 100, best practices 100
(LCP 2,3 s, TBT 2,7 s, CLS 1); `/burgerbegroting/` 100, 100, 100, 100. Geen horizontaal scrollen en geen te kleine
tikvlakken (199 nagekeken). `robots.txt` en `sitemap.xml` zijn er.

axe-core vóór het herstel: op de startpagina **1** contrastfout in licht en **84** in donker, op de 4 andere pagina's
**0** in alle drie de standen.

## Meteen hersteld (deze PR)

1. **Contrast "Werven" in licht.** Het label bovenaan het blok "Nieuwe werven deze week" was wit op oranje
   (`#e98217`, 2,73:1). Nu `#a8560b` (5,25:1). Test: `tests/werken-contrast.test.mjs`.
2. **Het blok "Nieuwe werven deze week" in donker.** In donker bleef de achtergrond licht (`#fff9f1`) terwijl de tekst
   licht werd: 84 contrastfouten. Het blok volgt nu de donkere kleuren van de rest van de site, zowel bij een donker
   toestel als bij de keuze "donker" op de site. Na het herstel lokaal: 0 contrastfouten in licht en in donker.
3. **Gestructureerde gegevens op `/burgerbegroting/`** ("No structured data detected"): een `WebPage` in JSON-LD met
   naam, adres, taal en beschrijving. Test: `tests/burgerbegroting.test.mjs`.

## Wat nog openstaat

- **Snelheid van de startpagina (46).** Vooral de rekentijd van JavaScript bij het laden (TBT 2,7 s), ±60 KiB
  ongebruikte JavaScript en verschuivende inhoud (CLS 1). Dit vraagt een aparte, grotere ingreep (scripts later laden,
  vaste hoogtes voor blokken die later vullen); niet in deze PR.
- **Geen Content-Security-Policy.** De site gebruikt inline scripts en externe kaartbronnen; een te strenge regel breekt
  de kaart en de thema-keuze. Eerst inventariseren, dan in `render.yaml` invoeren.
- **Geen privacypagina.** De site verzamelt zelf niets, maar een korte pagina "Privacy" die dat zegt, ontbreekt.
- **12 stijlbestanden** op de startpagina; samenvoegen spaart verzoeken.
- **Leesbaarheid**: AccessGuard vindt de startpagina moeilijk te scannen (lange zinnen in de inleiding).

## Aan het gereedschap (AccessGuard), niet aan de site

- **"No skip link detected" is vals.** Elke pagina heeft een overslaglink ("Ga naar de agenda", "Ga naar de
  Burgerbegroting"), maar AccessGuard herkent alleen het Engelse woord "skip".
- **De axe-stap van AccessGuard faalde** onder `tsx` ("`__name is not defined`" in `page.evaluate`), waardoor de diepe
  browsercontrole maar deels liep ("Deep browser audit partially completed"). axe-core is daarom apart gedraaid.
