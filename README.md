# Gravity Garage
**Bygg en raketbil. Hoppa över tre raviner. Ge mobilen till nästa förare.**

Ett arkadracingspel i 3D för familjen. Du bygger bilen, provkör, ändrar en sak och ser vad som händer. Tre världar, hemliga vägar, rekord och familjerace för två till fyra enheter på samma nät. Inga konton, inga köp och inga anrop till internet under spel.

![Garaget](reference/garage.jpg)

## Starta

Från projektroten, med Docker och Compose v2 installerade:

```sh
docker compose up --build -d
docker compose ps          # tjänsten garage ska bli healthy
```

- På samma dator: [http://localhost:3456](http://localhost:3456)
- Från mobil eller surfplatta på samma nät: `http://DATORNS-IP:3456`, till exempel `http://192.168.1.42:3456`. Visa datorns adress med `hostname -I` (Linux) eller `ipconfig` (Windows).

Servern lyssnar på `0.0.0.0:3456`. Når mobilen inte fram, tillåt inkommande TCP 3456 på det privata nätet. Gästnät kan isolera enheter från varandra. Ingen portvidarebefordran ska användas.

Stoppa spelet med `docker compose down` i projektroten.

## Så spelar du

Bilen gasar själv. Byt delar med korten längst ner, dra bilen för att titta runt och tryck **Provkör**.

| | Dator | Mobil |
|---|---|---|
| Styra | A/D eller piltangenter | pilknapparna |
| Boost | mellanslag, W eller pil upp | **BOOST** |
| Bromsa | S eller pil ned | **BROMS** |
| Ställ bilen på banan (+2 s) | F | knappen med pil ned |
| Börja om | R | rundpilen |
| Paus | Escape | paus |

- **Mitt bygge** (rubriken i garaget) öppnar tre byggplatser och **Montera och dekorera**: raketen sätts lågt eller högt, tillbehör fram eller bak. Tryck på del och sedan på ring eller knapp, eller dra delen till ringen.
- **Banval** under Provkör: Molnpasset, Isklyftan (snö och is) och Nattreaktorn (regn). Varje värld öppnas när du gått i mål i den föregående. Efter en målgång kan du också köra **Mix** med nya hinderplaceringar, utan rekord.
- **Belöningar:** gå i mål, samla kristaller (24 totalt ger reservcellen), klara banans uppdrag för en fälgfärg och hitta det gömda kugghjulet i en sidoväg för en ny dekal.
- Frågetecknet visar hjälpen. Där finns lugnare rörelser och rensning av rekord. Ljudet är avstängt tills du slår på det.

Sparningen ligger i webbläsaren och gäller per adress: `localhost` och datorns IP-adress har var sin sparfil.

## Familjerace

1. Alla öppnar **samma serveradress**, helst `http://DATORNS-IP:3456`.
2. Värden väljer bana, trycker **Familjerace**, skriver sitt namn och väljer **Skapa rum**.
3. Gästerna trycker **Familjerace**, skriver namn och den sexsiffriga rumskoden och väljer **Gå med**.
4. Gästerna trycker **Redo** (man får bygga om först), värden trycker **Starta**.

Bilarna krockar inte med varandra. När första bilen går i mål har övriga 45 sekunder. Tappar någon nätet i högst 10 sekunder fortsätter samma förare.

## Utveckling och prov

Node 24 och npm:

```sh
npm ci
npm run verify      # typkontroll, produktionsbygge, enhets- och servertester
npm start           # spelet på 0.0.0.0:3456
npm run test:ui     # alla skärmar vid åtta upplösningar
npm run test:e2e    # hela progressionen och familjerace med 2 och 4 klienter
npm run test:quality
```

Webbläsarproven behöver Chromium (`npx playwright-core install chromium` eller `CHROME_PATH`). `BASE_URL=http://localhost:3456` provar en redan körande container. `LAN_IP` eller `LAN_URL` anger adressen för LAN-provet. `CHROME_ARGS` väljer grafikflaggor; utan den används programvarurendering. Kör endast en server på 3456 åt gången.

Bakgrunderna för bana 2 och 3 återskapas med `node scripts/make-backgrounds.mjs`.

## Dokument

[SPEC.md](SPEC.md) spelregler · [DESIGN.md](DESIGN.md) utseende · [ARCHITECTURE.md](ARCHITECTURE.md) kod · [ASSETS.md](ASSETS.md) grafik, ljud, licenser · [CHANGELOG.md](CHANGELOG.md) ändringar och balans · [ACCEPTANCE.md](ACCEPTANCE.md) krav · [TEST_REPORT.md](TEST_REPORT.md) provresultat. `preview.html` och `reference/` är den godkända förlagan och serveras inte av spelet.
[SPEC.md](SPEC.md) spelregler · [DESIGN.md](DESIGN.md) utseende · [ARCHITECTURE.md](ARCHITECTURE.md) kod · [ASSETS.md](ASSETS.md) grafik, ljud, licenser · [CHANGELOG.md](CHANGELOG.md) ändringar och balans · [ACCEPTANCE.md](ACCEPTANCE.md) krav · [TEST_REPORT.md](TEST_REPORT.md) provresultat. `preview.html` och `reference/` är den godkända förlagan och serveras inte av spelet.

## Licens

Koden är licensierad enligt MIT, se `LICENSE`. Typsnitt och bibliotek behåller sina egna licenser, se `public/licenses/`.
