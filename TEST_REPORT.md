# Testrapport för Gravity Garage 1.2.0

Datum: 2026-12-26. Varje avsnitt anger vad som kördes mot den byggda containern.

Mappen `evidence/` (skärmbilder och loggar) ingår inte i det publika repot.

## Tillägg i 1.2.0: plan, svårighetsgrader, verkstad och sex nya banor

Körd 2026-12-26. Proven utanför containern kördes med Node 22.23.4 på värddatorn. Kolumnen "Mot" anger om provet körde mot den ombyggda containern eller mot en lokal server med samma bygge.

| Prov | Mot | Resultat |
|---|---|---|
| verify (246 enhets- och servertester) | lokalt | godkänt |
| e2e: solo, två förare, LAN-adress, fyra förare, nätbrott | lokal server | godkänt |
| ui: layout i åtta storlekar, även plan och verkstad | lokal server | godkänt |
| air: hel flygtur på pekskärm med enbart ratten (helikopter och plan, tre kameravyer), plan på Svår med köpt uppgradering, familjerace med plan, 18 banor i alla tre fordon på Normal, de nya banorna även på Lätt och Svår | lokal server | godkänt |
| quality i Chromium | lokal server | godkänt |
| quality i WebKit | containern | godkänt |
| D1: bygge från ren kopia av det incheckade innehållet | Docker | godkänt: 246 av 246 tester i bygget (start till healthy provades på den körande containern) |
| acceptance | containern | godkänt |

| Krav | Resultat | Bevis |
|---|---|---|
| F1 planet på alla banor, pekskärm och tre vyer | godkänt i emulerad pekskärm, ej kört på telefon | verify, air |
| F2 tre nivåer, alla banor klarbara med guld | godkänt, maskinkörningar | verify (D1, D2) |
| F3 uppgraderingar | godkänt | verify (U1, C1, R1), air |
| F4 utmaningar | godkänt, regelprov och inte spelat för hand | verify (C1, C2) |
| F5 sex nya banor med sidvind och två miljöer | godkänt | verify (V1), air |
| F6 sparfil från 1.1.0, oförändrade varv på Normal | godkänt | verify (S1, L1) |

Guld på Djungelvrålet med bil kräver ett annat startbygge än standardbilen i maskinkörningen (34,6 s mot 34 s), liksom i 1.1.0. Helt uppgraderad bil med boost får i maskinkörning en återställning på Molnpasset på både Lätt och Svår men går i mål. Alla helikopterkroppar och rotorer klarar alla 18 banor på Lätt och Svår, med och utan uppgraderingar, utan återställning.

Inte provat: fysisk telefon eller surfplatta och iPhone. Svårighetsgraderna, priserna i verkstaden och tiderna på de nya banorna är satta från maskinkörningar, inte av barn som spelar.

## Tillägg i 1.1.0: nya banor, helikopter och fler val

Körd mot den ombyggda containern 2026-12-25.

| Prov | Resultat |
|---|---|
| verify (163 enhets- och servertester) | godkänt |
| e2e: solo, två förare, LAN-adress, fyra förare, nätbrott | godkänt |
| ui: layout i åtta storlekar, även helikopter och färgväljaren | godkänt |
| quality i Chromium och WebKit | godkänt |
| acceptance | B3 (alla lacker) och V1 föll först för att provet klickade på låsta val. Efter rättat prov godkända vid omkörning. Övriga godkända i första körningen |
| air (ny): flygtur från tom sparfil, hel flygtur på pekskärm med enbart ratten (två kroppar, tre kameravyer), familjerace i luften med omladdning, alla 12 banor i båda fordonen | godkänt mot containern |

| Krav | Resultat | Bevis |
|---|---|---|
| E1 sparfil från 1.0.1 | godkänt | verify (sparfil skapad med 1.0.1) |
| E2 alla banor går att klara | godkänt, maskinkörningar | verify |
| E3 allt låst går att öppna | godkänt | verify (regelprov, inte spelat för hand) |
| E4 ringarna kräver sidled och höjd | godkänt | verify |
| E5 pekskärm, tangentbord, tre vyer | godkänt i emulerad pekskärm, ej kört på telefon | air |
| E6 värdens fordon, gamla sidor avvisas | godkänt | verify, air |

Bildtiden P1 blev 33,3 ms (median) i den första körningen, med hög last på värddatorn, och 16,7 ms vid omkörning.

Inte provat: fysisk telefon eller surfplatta, iPhone, och D1 från ren kopia till healthy (endast Dockerbygget från en ren kopia). Tiderna på de nya banorna är satta från maskinkörningar, inte av barn som spelar. Raderna nedan gäller 1.0.x.

## Avvikelser och begränsningar (överst enligt protokollet)

Inget prov är underkänt. Två prov kan inte godkännas här eftersom de kräver annan hårdvara:

- **D3, ej kört:** ingen separat enhet har använts. Spelet har provats via värddatorns LAN-adress `http://<värdens-IP>:3456` från samma dator, inklusive två förare i samma rum. Det visar att tjänsten och `/ws` svarar på LAN-adressen, men inte att brandvägg och nät släpper igenom en annan enhet.
- **P1, ej kört för telefon:** bildtiden är mätt på dator. Ingen fysisk telefon har testats.

Övrigt att känna till:

- Mobilstorlekar och pekare är emulerade i Chromium och WebKit på datorn. WebKit är Playwrights bygge, inte Safari på en iPhone.
- Dold flik (K5, V2) är simulerad med `visibilitychange`.
- Bildtiden varierar med värddatorns övriga last. Två av de tidigare 60-sekunderskörningarna vid 1920×1080 gav cirka 47 bilder/s (2809 och 2835 bilder, p95 33,4 ms), och en vid 390×844 gav p95 33,3 ms. Senare körningar låg på 60 bilder/s. Alla låg över 30 fps-gränsen.
- V1 bygger på granskning av stillbilder. Flimmer i rörelse kan inte avgöras från dem.
- Går en förare i mål under ett nätavbrott räknas tiden när anslutningen är tillbaka. Vid omladdning under lopp fortsätter föraren från senaste porten.

## Tillägg i 1.0.1: pekskärmsstyrning

Ratt, kameravyer och större träffytor. Proven använder emulerade beröringar i Chromium; ingen fysisk telefon eller surfplatta har testats. verify, e2e (alla fem), ui, quality, WebKit och acceptance kördes om mot 1.0.1. D1 från ren kopia (inklusive tiden till healthy) kördes på 1.0.0. Efter den körningen lades ett skydd mot dubbla tryck till på paus-, återställnings- och kameraknapparna; verify, T1–T5, V2 och ui kördes om. Pekskärmslayouten avviker nu avsiktligt från `reference/touch.jpg` (ratt i stället för pilar), på användarens begäran; jämförelsebilden i `evidence/jamforelse/` visar den gamla layouten. Andra fingrets tryck är inte provat på iPhone.

| Prov | Resultat | Observerat | Evidens |
|---|---|---|---|
| T1 ratt och pedaler i 390×844, 844×390, 320×568, 1024×768 | godkänt | Proportionell styrning, bilen svänger, glid mellan broms och boost, inga överlapp | `evidence/kvalitet/t1-*.png` |
| T2 hållen ratt och boost genom nedräkning och återställning | godkänt | Ligger kvar utan nytt tryck | `logg-acceptans.txt` |
| T3 andra fingret på paus och återställning | godkänt | Fungerar medan boost hålls | `logg-acceptans.txt` |
| T4 kamerautskärning, 47 px simulerad | godkänt | Alla reglage innanför | `logg-acceptans.txt` |
| T5 kameraknappen | godkänt | Tre vyer, valet sparas efter omladdning | `evidence/kvalitet/t5-*.png` |

## Miljö och kommandon

Ubuntu-värd, Docker 29.1.3, Compose 2.40.3, Node 24.24.0, Chrome for Testing 161 med Intel UHD 630 (ANGLE/GL), WebKit 27.2 i `mcr.microsoft.com/playwright:v1.65.1-noble`. Versioner och containeruppgifter: `evidence/version/version.txt`.

| Förkortning | Kommando |
|---|---|
| verify | `npm run verify` (61 enhetstester, typkontroll, produktionsbygge; körs även i Dockerbygget) |
| e2e | `BASE_URL=http://localhost:3456 LAN_URL=http://<värdens-IP>:3456 node tests/e2e.mjs solo\|two\|lan\|four\|break` |
| ui | `BASE_URL=… node tests/ui.mjs` (8 skärmstorlekar) |
| quality | `BASE_URL=… SKIP=WebKit node tests/quality.mjs` |
| acceptance | `BASE_URL=… D5_CONTAINER=$PWD/compose.yaml node tests/acceptance.mjs` |
| matrix | `node tests/matrix.mjs` (18 lopp utan webbläsare) |

Webbläsarproven kördes med `CHROME_PATH` satt till Chromium och `CHROME_ARGS="--use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu"`.

Loggar: `evidence/version/verify.txt`, `evidence/e2e/logg-*.txt`, `evidence/ui/logg.txt`, `evidence/kvalitet/logg-kvalitet.txt`, `evidence/kvalitet/logg-acceptans.txt`, `evidence/kvalitet/resultat-WebKit.json`.

## Resultat per prov

| ID | Resultat | Förväntat | Observerat | Kommando | Evidens |
|---|---|---|---|---|---|
| D1 | godkänt | Bygge utan manuella steg, healthy inom 60 s | Ren kopia utan node_modules och dist: 61/61 tester, `up --build -d` klart efter 54 s och healthy 6 s därefter (projektnamn `gg-clean`, basbilden fanns lokalt) | `docker compose config --quiet`, `up --build -d` | `evidence/version/d1-ren-kopia.txt` |
| D2 | godkänt | 3456 på alla IPv4, 200, `ok:true`, ingen utvecklingsserver | `0.0.0.0:3456`, GET / 200, `/healthz` ok på localhost och LAN-IP, Node-server med byggda filer | `docker compose ps`, `curl` | `evidence/version/version.txt` |
| D3 | **ej kört** | Separat enhet på samma nät | Endast LAN-IP från värddatorn (se ovan) | e2e lan | `evidence/e2e/logg-lan.txt`, `lobby-lan-ip.png` |
| D4 | godkänt | Inga externa anrop, 404 eller fel | Andra ursprung blockerade, 9 anrop, 0 externa, hela Molnpasset spelat, inga webbläsarfel | quality | `evidence/kvalitet/logg-kvalitet.txt` |
| D5 | godkänt | Begriplig frånkoppling, nytt rum, sparfil kvar, inga projektfiler | ”Kontakten bröts. Försöker igen…”, nytt rum, profil kvar, `preview.html` och källfiler ger 404 | acceptance | `logg-acceptans.txt`, `efter-omstart.png` |
| B1 | godkänt | Volt 07, 743 kg, 7/10, Molnpasset, ett tryck | Allt stämmer; vikten visas i monteringsläget enligt SPEC | acceptance, verify | `evidence/kvalitet/b1-ny-profil.png` |
| B2 | godkänt | 243 byggen står, rullar, välter inte | 243/243 i 120 fysiksteg; Monster+Maxi och Pil utan vinge granskade | verify, acceptance | `b2-monster-maxi.png`, `b2-pil-utan-vinge.png` |
| B3 | godkänt | Lack, fästen, fel släpp, ångra, tre platser | 5 lacker, raket hög, vikt fram (798 kg), fel släpp avvisas, tre platser kvar efter omladdning | acceptance | `b3-tre-byggen.png`, `logg-acceptans.txt` |
| B4 | godkänt | Se siffrorna nedan | Alla fyra jämförelser går åt rätt håll | `node tests/b4.mjs`, verify | `evidence/fysik/b4.md` |
| K1 | godkänt | Alla banor klaras, kort bil faller och återställs | 18/18 i mål utan återställning (standard, tung, lätt, med och utan boost); broms före ramp ger fall och återställning | verify, matrix | `evidence/fysik/varvmatris.txt` |
| K2 | godkänt | 0–100 %, 10 % tröskel, broms först | Enhetsprov gröna; kristall ger 14 procentenheter | verify | `verify.txt` |
| K3 | godkänt | En händelse per träff, splitter, skada, reparation | Stötbåge, Titan och utan vinge enligt regler; reparation vid återställning; splitter och lossnad vinge syns | verify, acceptance | `v1-krasch.png`, `v1-is-sista-2.png` |
| K4 | godkänt | Säker återkomst, +2 s, inget återskapas | Vält, fastkörd och manuell återställning; alla portar klarar nästa hopp | verify | `verify.txt` |
| K5 | godkänt | Tid, ljud, fysik still; inga fastnade knappar | 3 s paus och 5 s simulerad dold flik utan tidshopp | e2e solo, quality | `logg-solo.txt`, `logg-kvalitet.txt` |
| K6 | godkänt | En belöning, fem rekord, delta, ingen vid avbrott | Dubbla målhändelser och ±1 ms i enhetsprov; avbrutet lopp ändrar inte profilen | verify, acceptance | `verify.txt`, `logg-acceptans.txt` |
| K7 | godkänt | Upplåsningar vid rätt händelse, sidovägar återansluter | Tre sidovägar körda; 23 mot 24 kristaller; världarna låses upp i spel från tom profil | verify, e2e solo | `verify.txt`, `logg-solo.txt` |
| K8 | godkänt | 100 frön, upprepbara, säker fil, inget i raviner, påverkar inget | 100 frön per värld; tre Mix-varianter körda i mål utan ändrat saldo eller rekord | verify, acceptance | `verify.txt`, `logg-acceptans.txt` |
| K9 | godkänt | Säker standardbil, minnesläge, migrering | Trasig profil, nekad lagring och gammal demo hanteras | verify, quality | `logg-kvalitet.txt` |
| N1 | godkänt | 2 och 4 förare, två rum, fel kod, full lobby | Rumsregler i enhetsprov; femte föraren får ”Rummet är fullt. Fyra förare får plats.” | verify, e2e two, four | `logg-four.txt`, `lobby-fyra.png` |
| N2 | godkänt | Startskillnad högst 150 ms, fyra bilar | Största skillnad 38 ms (samma dator), tre andra bilar visas. Att bilarna inte krockar med varandra följer av att varje klient simulerar bara sin egen | acceptance | `fyra-bilar.png`, `logg-acceptans.txt` |
| N3 | godkänt | Gemensam sortering, Ej i mål, omstart, inga solorekord | Resultat med straff och Ej i mål, nytt lopp; LAN-mål går aldrig till belöningskoden (kodgranskning) | verify, e2e two | `logg-two.txt` |
| N4 | godkänt | 5 s fortsätter, 12 s lämnar, värdbyte, tomt rum tas bort | Samma förare efter 5 s, omladdning tillbaka vid port 3, borttagen efter 12 s, värdskapet flyttas, tomt rum raderas | verify, e2e break | `logg-break.txt`, `avbrott-12s.png` |
| N5 | godkänt | Ogiltiga meddelanden ändrar inget | Teleport, fel ordning, annat id, upprepning och skräp avvisas; giltiga tas emot efteråt | verify | `verify.txt` |
| V1 | godkänt | Inga layoutfel, tre olika miljöer, väder, val skymmer inte | Inga layoutfel i 8 storlekar; snö, regn och olika ljus; rymdvalen syns till höger om banan, över horisonten, utan att täcka hinder | ui, acceptance | `evidence/ui/`, `evidence/kvalitet/v1-*.png`, `evidence/jamforelse/` |
| V2 | godkänt | Tangentbord, mus, två pekare, avbrott, fokus, ljud, rörelse | Alla provade i emulering; besked ges även som text | acceptance, quality | `logg-acceptans.txt`, `logg-kvalitet.txt` |
| V3 | godkänt (emulerat) | Chromium och WebKit, svensk text, tyst start | Båda motorerna; 0 ljudnoder vid tyst start; ingen musik. Fysisk telefon: **ej kört** | quality (WebKit i container) | `resultat-WebKit.json`, `webkit-*.png` |
| P1 | **ej kört** (telefon) | 60 fps dator, minst 30 fps telefon | Dator, 60 s: 1920×1080 median 16,7 / p95 16,8 ms; emulerad 390×844 median 16,7 / p95 16,7 ms (Intel UHD 630). Telefon ej mätt | acceptance | `logg-acceptans.txt` |
| P2 | godkänt | 20 omstarter och 10 världsbyten utan tillväxt | Geometrier 210, texturer 8, ljudnoder 5, timers 0, socketar 0 både först och sist; 60 bildanrop/s | acceptance, quality | `logg-acceptans.txt` |

## B4 i siffror

| Bygge | 0–80 km/h (s) | Toppfart (km/h) | Sidoglid på snö, 1 s (m) | Nosvinkel efter 1 s luftboost (°) |
|---|---|---|---|---|
| Standard (V6) | 1,77 | 135,4 | 2,25 | -14,4 |
| Elmotor | 1,47 | 128,7 | 2,25 | -14,0 |
| V8 | 1,67 | 153,0 | 2,26 | -13,4 |
| Monsterhjul | 1,87 | 135,4 | 1,76 | -14,4 |
| Slicks | 1,70 | 135,4 | 3,21 | -14,4 |
| Låg raket | 1,77 | 135,4 | 2,25 | -14,4 |
| Hög raket | 1,77 | 135,4 | 2,25 | -29,7 |

Elmotorn når 80 km/h 0,30 s före V6. V8 har 17,6 km/h högre toppfart. Monsterhjul glider 1,76 m mot 3,21 m för Slicks på snö. Hög raket ger −29,7° nosvinkel mot −14,4° för låg.

## Avslutande omstart (1.0.0)

Bygget verifierades från en ren kopia (D1), därefter byggdes och startades den riktiga containern om från projektroten. e2e solo och hela acceptance-skriptet kördes mot den slutliga containern.

e2e two, lan, four och break, ui, quality och WebKit kördes mot bygget närmast före. Efter dem ändrades endast banornas utseende (rymdvalens bana, valvbågarna i Nattreaktorn och vägytornas glans); verify och D1 gjordes om efter ändringen. Containern lämnas igång.
