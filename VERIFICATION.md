# Leveranskontroll av byggpaketet

Datum 25 december 2026. Detta är kontrollen av startmaterialet. Kodagenten skapar en separat TEST_REPORT.md för slutprodukten.

| Kontroll | Faktiskt utfall |
|---|---|
| Godkänd referens | Återskapad från ursprunglig källkod och jämförd byte för byte. SHA-256 för preview.html är f73f69cfa9642793802d5efc00c1f173b342bd17abc152a84ed357c63dd4cbe0. |
| Fristående HTML i Chromium | Fullföljt Molnpasset på 16,62 s med 9 av 17 kristaller. Omstart, paus och återgång till garaget verifierade. |
| Mobilinteraktion i prototyp | 390 × 844 och 844 × 390 med emulerad touch. Fem bytta delar bevarades efter omladdning. Två samtidiga pekare aktiverade styrning och boost. |
| Redigerbar version | npm ci, npm run verify och npm run test:ui körda med Node 24.24.0 och Chromium 141 i Linux. Fyra av fyra basprov godkända. |
| Basprov | Banfilernas grundstruktur, 243 kombinationer och startvikt, Rapier-initiering med fyrhjulig kontroll samt HTTP-resurser kontrollerade. |
| Visuellt flöde | Chromium 1366 × 768 samt 390 × 844 växlat till 844 × 390. Start, montering av Monster, körning, styrning, paus och återgång till garage godkända. |
| Isolerad start | Uppackat projekt installerades på nytt. Servern lyssnade på 0.0.0.0:3456 och svarade på localhost. /healthz returnerade HTTP 200. Servern startade också efter npm prune --omit=dev. |
| Distribution | Compose-filen läst som YAML och portmappningen kontrollerad. Docker och dess daemon saknades i byggmiljön. Inget containerprov har gjorts. |
| Enhetstester som återstår | Verklig telefon, LAN mellan två enheter, Safari, GPU-prestanda och spelinnehåll för slutversionen återstår. |

Startprojektets Rapier-test skapar ett fordon och stegar fysikvärlden separat. Den körbara demobilen använder fortsatt förenklad fysik. De två nya banorna finns som data. Familjerace, alternativ fysik och progression är specificerade uppdrag. Inga tester av dessa slutproduktfunktioner har räknats som godkända.
