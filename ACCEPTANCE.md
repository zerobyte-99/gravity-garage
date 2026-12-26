# Slutprov för Gravity Garage

Detta protokoll avser den färdiga produkten. Startpaketets tester täcker en delmängd. Kodagenten utökar testerna, genomför spelprov och levererar TEST_REPORT.md. En skärmbild verifierar utseende. För fysik, nätverk och sparande krävs också observerbara tillstånd och mätvärden.

## 1. Ren start och distribution

| ID | Prov | Godkänt resultat |
|---|---|---|
| D1 | Från ren projektrot utan dist eller node_modules, kör docker compose config --quiet och docker compose up --build -d. | Inga manuella byggsteg. En tjänst blir healthy inom 60 s efter start. |
| D2 | Kontrollera docker compose ps, GET / och /healthz på http://localhost:3456. | Port 3456 publicerad på alla IPv4-gränssnitt. 200, spelbar klient och JSON med ok=true. Ingen utvecklingsserver. |
| D3 | Öppna värddatorns LAN-IP med port 3456 från separat enhet på samma nät. | Garaget visas, ett lopp kan köras och /ws ansluter till samma värddator. Skriv upp testad adress och enhet. |
| D4 | Blockera andra origin efter installation, hårdladda och spela. Inspektera nätverk och konsol. | Alla modeller, typsnitt, ljud, bilder, WASM och skript fungerar lokalt. Inga 404, nyckelfrågor eller ohanterade undantag. |
| D5 | Starta om containern mitt i ett rum. Ladda om från samma origin. | Begriplig frånkoppling, nytt rum går att skapa, profil och solorekord bevaras. Projektfiler och preview.html serveras inte. |

## 2. Verkstad och körning

| ID | Prov | Godkänt resultat |
|---|---|---|
| B1 | Ny profil, öppna spelet och tryck Provkör. | Orange Volt 07 syns direkt, 743 kg, tre mätare på 7/10, Molnpasset valt. Ett tryck räcker för start. |
| B2 | Iterera programmatiskt över samtliga 243 kombinationer. Kör minst 120 fysiksteg per bygge på plan mark med gas. | 243 unika grundval, fyra stödda hjul, framåtrörelse, ändliga värden och ingen spontan volt. Kontrollera särskilt Monster med Maxi samt Pil utan vinge visuellt. |
| B3 | Prova alla lack, montera hög och låg raket, flytta vikt, släpp fel, ångra och ladda om. | Rätt geometri och miniatyr, ogiltig placering lämnar bygget intakt. Tre sparplatser kan skilja sig och återladdas. |
| B4 | Jämför samma startsträcka med en ändring åt gången. Logga 0–80 km/h, toppfart, sladd på snö och nosvinkel efter identisk luftboost. | Elmotor accelererar snabbare än V6. V8 har högre toppfart. Monster glider mindre än Slicks på snö. Hög raket ger mer nosdyk. Redovisa siffrorna. |
| K1 | Kör samtliga världar med standardbil, därefter med tung och lätt bil. Testa normalfart, full boost och broms på ramper. | Alla banor går att klara med startbilen. Varje ravin kan passeras, ingen flygning hoppar över en obligatorisk port utan registrering. Långsam bil kan falla och återställas. |
| K2 | Håll boost till tomt, släpp och kör över kristall. Håll broms samtidigt. | Bränsle inom 0–100 %, laddtid och återstartströskel enligt SPEC. Ingen obegränsad boost. Broms har företräde. |
| K3 | Kör in i lådor upprepade gånger och testa stötbåge, Titan och avmonterad vinge. | En händelse per träff, synligt splitter, rätt antal träffar till skada, ändrad fordonsrespons och full reparation efter återställning. |
| K4 | Vält, fastna, missa ett hopp och återställ manuellt. | Säker återkomst utan omedelbart nytt fall. +2 s per återställning. Tagna kristaller och förstörda lådor återkommer först vid nytt lopp. |
| K5 | Pausa med gas, styrning och boost aktiva, dölj fliken i fem sekunder. | Tid, ljud och fysik står still i solo. Inga fastnade knappar. Inget tidshopp vid återkomst. |
| K6 | Passera mål, simulera dubbla målhändelser, kör om och avbryt. Testa medaljgräns ±1 ms. | Exakt en belöning per avslutat standardlopp. Fem rekord per bana i rätt ordning. Avbrutet lopp ger ingen belöning. Visa delta mot tidigare tid. |
| K7 | Slutför tre uppdrag, alla hemliga vägar och samla både 23 och 24 kristaller totalt. | Nästa värld, tillbehör, tre färger och dekaler låses upp vid rätt händelse. Ingen dubbel belöning. Samtliga tre sidovägar återansluter säkert. |
| K8 | Generera 100 frön per värld. Upprepa fem identiska frön och kör tre varianter. | Samma frö ger samma placering. Minst en säker fil, inga hinder i raviner. Mix påverkar inte saldon eller ordinarie topplista. |
| K9 | Prova ogiltig profil, nekad lagring, gammal demo och byte av aktivt bygge. | Säker standardbil, tydligt minnesläge och väl avgränsad migrering utan felaktiga rekord. |

## 3. Familjerace

- **N1** Kör 2 och 4 oberoende webbläsarkontexter. Skapa två rum samtidigt. Pröva fel kod, full lobby och inträde efter start. Endast rätt deltagare syns, enbart värden kan starta, och alla måste vara redo. En femte klient får begripligt fel.
- **N2** Logga faktisk starttid relativt serverklockan. På lokalt nät utan extra fördröjning ska startskillnaden vara högst 150 ms. Bekräfta att fyra fordon syns och kan passera varandra. En förares krasch påverkar bara den egna bilen.
- **N3** Låt två förare gå i mål med olika straff. Kontrollera gemensam sortering, sista tidsfrist, Ej i mål och omstart. Inga dubbla resultat, utdelningar eller solorekord.
- **N4** Bryt nät i 5 s och 12 s. Vid kort avbrott fortsätter samma förare med bibehållen tid. Vid långt avbrott lämnar föraren loppet. Prova värdbyte och återanvändning av tom lobby. Ingen kvarlämnad timer efter stängning.
- **N5** Simulera försenade, upprepade och ogiltiga meddelanden i enhetstest. En felaktig position, en port i fel ordning eller en annan förares id får inte ändra rummets resultat. Servern ska fortsätta ta emot giltiga meddelanden.

## 4. Visuell och praktisk kontroll

Spara bilder från garage, delval, montering, ramp i fart, resultat och lobby. Jämför startbil och mobilbygge mot rätt bilder i reference. Kontrollera minst följande CSS-storlekar.

| Mått | Fokus |
|---|---|
| 320 × 568 och 390 × 844 | Alla delkort och Provkör nås, inga klippta etiketter, fästpunkter kan väljas utan drag |
| 844 × 390 och 915 × 412 | Två samtidiga fingrar, inga knappar under kamerautskärning eller hemindikator, fartmätare utanför bilen |
| 768 × 1024 och 1024 × 768 | Rotation under körning och öppna paneler utan tappat bygge eller fast styrning |
| 1366 × 768 och 1920 × 1080 | Komposition, skärpa, mjuka skuggor, hela modellen, läsbar HUD och mus/tangentbord |

- **V1** Granska skärmbilder i verklig storlek. Inga tomma kort, emojis som ikoner, osynliga val, överlappande etiketter, blinkande ytor, felvända hjul eller extrem kameraklippning. Alla tre miljöerna känns olika och har synligt väder eller ljusskifte. Rymdvalen skymmer aldrig nästa hinder.
- **V2** Spela med tangentbord, mus och två pekare. Prova avbruten pekare, hantering av fokus, ljud av och på, reducerad rörelse och återgång från bakgrundsläge. Inget viktigt besked får enbart ges av färg eller ljud.
- **V3** Kontrollera minst Chromium och WebKit eller Safari om tillgängliga. Fysisk telefon och webbläsaremulering ska redovisas separat. Verifiera svensk text, musikfri ljudbild och att tyst start förblir tyst.
- **P1** Mät 60 s aktiv körning med hårdvaruacceleration efter uppvärmning. Sikta på 60 fps på normal dator och minst 30 fps på en representativ telefon. Redovisa modell, upplösning, median och p95 för bildtid. Vid utfall under 30 fps under flera sekunder, minska effektkostnad och testa om.
- **P2** Starta om 20 gånger och byt värld 10 gånger. Kontrollera antal texturer, geometrier, aktiva ljudnoder, timers och socketar före och efter. Ingen monotont växande mängd efter uppvärmning. Endast en aktiv körloop.

## Redovisning

Använd en rad per ID med resultat, förväntat och observerat beteende, kommando, miljö och evidensfil. Markera godkänt, underkänt eller ej kört. Ange blockerande avvikelser överst. Bifoga bilder i evidence/ och faktiska loggar utan sessionsbevis. Avsluta med omstart från en ren kopia och en sista spelomgång. Lämna det verifierade bygget igång.

## Tillägg 1.1.0

- E1 En sparfil från 1.0.1 läses utan förluster och nästa nya bana är öppen.
- E2 Alla banor går att klara med bil (alla grundbyggen och nya delar) och helikopter.
- E3 Allt låst går att öppna genom att spela.
- E4 Ringarna kräver både sidstyrning och höjdstyrning.
- E5 Helikoptern går att flyga med pekskärm och tangentbord i alla tre kameravyer.
- E6 Värdens fordon gäller i familjeracet; sidor från förra versionen avvisas.

## Tillägg 1.2.0

- F1 Planet går att välja, bygga och flyga på alla banor med tangentbord och pekskärm, i alla tre kameravyer.
- F2 Lätt, Normal och Svår går att välja, skiljer sig mätbart och har egna rekord. Alla banor går att klara på alla nivåer med alla fordon, och guld går att ta.
- F3 Uppgraderingar köps för kristaller, märks i körningen, sparas, och gäller inte i familjeracet.
- F4 Utmaningarna betalar en gång och alla går att klara.
- F5 De sex nya banorna har sidvind och två nya miljöer.
- F6 En sparfil från 1.1.0 läses utan förluster och Normal ger samma varvtider som förut.
