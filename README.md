# Gravity Garage
**Bygg en raketbil, en helikopter eller ett plan. Hoppa över ravinerna. Ge mobilen till nästa förare.**

Ett arkadracingspel i 3D för familjen. Du bygger bilen, provkör, ändrar en sak och ser vad som händer. Arton banor i åtta världar, tre svårighetsgrader, uppgraderingar, utmaningar, hemliga vägar, rekord och familjerace för två till fyra enheter på samma nät. Inga konton, inga köp och inga anrop till internet under spel.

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
| Styra | A/D eller piltangenter | ratten till vänster: dra tummen åt sidan |
| Boost | mellanslag, W eller pil upp | **BOOST** |
| Bromsa | S eller pil ned | **BROMS** |
| Ställ fordonet på banan (tidstillägg: 1, 2 eller 3 s) | F | knappen med pil ned |
| Byt kameravy | C | kameraknappen till höger |
| Börja om | R | rundpilen |
| Paus | Escape | paus |

- **Mitt bygge** (rubriken i garaget) öppnar tre byggplatser och **Montera och dekorera**: raketen sätts lågt eller högt, tillbehör fram eller bak. Tryck på del och sedan på ring eller knapp, eller dra delen till ringen.
- **Banval** under Provkör: femton banor i följd, i Molnen, Isen, Natten, Vulkanen, Djungeln, Rymden, Öknen och Godislandet. Överst i banlistan väljer du **Lätt**, **Normal** eller **Svår**. Nästa bana öppnas när du gått i mål på den föregående. Tre stjärnbanor öppnas med kugghjul, uppdrag och guld på de nya banorna. På de nya banorna finns fartplattor och lådor som glider, och i Öknen och Godislandet knuffar sidvinden. Pilar visar åt vilket håll. Efter en målgång kan du också köra **Mix** med nya hinderplaceringar, utan rekord.
- **Belöningar:** gå i mål, samla kristaller (24 totalt ger reservcellen), klara banans uppdrag för en fälgfärg och hitta det gömda kugghjulet i en sidoväg för en ny dekal.
- **Att bygga med:** chassin, hjul, motorer, raketer, vingar, tolv färger, dekaler, fälgar, takprydnader och underljus. Låsta val visar hur de öppnas.
- **Bil, helikopter eller plan:** välj under byggets namn. Helikoptern flyger samma banor genom ringar, förbi ballonger. Den har egna kroppar och rotorer, egna rekord och medaljer. Styr med A/D, höj och sänk med W/S (eller dra ratten uppåt och nedåt), broms med Skift. Flygturer öppnar inte banor, det gör bilen.
- **Plan:** det tredje fordonet. Det flyger samma banor genom ringar som helikoptern, men snabbare, lutar i svängarna och kan aldrig stanna. Egna kroppar, vingar, rekord och medaljer.
- **Svårighetsgrad:** Lätt ger styrhjälp, färre hinder, större ringar, snabbare tankning, 1 s straff och snällare medaljtider. Svår ger fler hinder, mindre ringar, långsam tankning och 3 s straff. Varje nivå har egna rekord.
- **Verkstaden:** tryck på kristallräknaren. Där köper du motor, grepp/styrning och boosttank i tre steg för varje fordon (20, 40 och 60 kristaller) och ser de 17 utmaningarna, som ger fler kristaller.
- Frågetecknet visar hjälpen. Där finns lugnare rörelser och rensning av rekord. Ljudet är avstängt tills du slår på det.

Sparningen ligger i webbläsaren och gäller per adress: `localhost` och datorns IP-adress har var sin sparfil.

## Familjerace

1. Alla öppnar **samma serveradress**, helst `http://DATORNS-IP:3456`.
2. Värden väljer bana, trycker **Familjerace**, skriver sitt namn och väljer **Skapa rum**.
3. Gästerna trycker **Familjerace**, skriver namn och den sexsiffriga rumskoden och väljer **Gå med**.
4. Gästerna trycker **Redo** (man får bygga om först), värden trycker **Starta**.

Värdens fordon och svårighetsgrad gäller för alla i rummet. Uppgraderingar gäller inte i familjeracet, så att alla tävlar på lika villkor. Efter en uppdatering av spelet måste öppna sidor laddas om innan de kan gå med.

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
npm run test:air    # helikoptern och planet, familjerace i luften och banorna i alla fordon
```

Webbläsarproven behöver Chromium (`npx playwright-core install chromium` eller `CHROME_PATH`). `BASE_URL=http://localhost:3456` provar en redan körande container. `LAN_IP` eller `LAN_URL` anger adressen för LAN-provet. `CHROME_ARGS` väljer grafikflaggor; utan den används programvarurendering. Kör endast en server på 3456 åt gången.

Bakgrunderna återskapas med `node scripts/make-backgrounds.mjs` (Isen, Natten) och `node scripts/make-world-backgrounds.mjs` (Vulkanen, Djungeln, Rymden, Öknen, Godislandet). Banorna efter de tre första skrivs av `node scripts/make-tracks.mjs`.

## Dokument

[SPEC.md](SPEC.md) spelregler · [DESIGN.md](DESIGN.md) utseende · [ARCHITECTURE.md](ARCHITECTURE.md) kod · [ASSETS.md](ASSETS.md) grafik, ljud, licenser · [CHANGELOG.md](CHANGELOG.md) ändringar och balans · [ACCEPTANCE.md](ACCEPTANCE.md) krav · [TEST_REPORT.md](TEST_REPORT.md) provresultat. `preview.html` och `reference/` är den godkända förlagan och serveras inte av spelet.

## Licens

Koden är licensierad enligt MIT, se `LICENSE`. Typsnitt och bibliotek behåller sina egna licenser, se `public/licenses/`.
