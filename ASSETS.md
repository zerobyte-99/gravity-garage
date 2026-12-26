# Resurser och produktion

## Ingår i leveransen

Alla sökvägar utgår från roten. Bilder i reference är visuella jämförelser. Ladda endast spelresurser från public eller den byggda koden. Den godkända HTML-filen innehåller sin egen kopia av bakgrund, grafikmotor, CSS och typsnitt.

| Fil eller källa | Format och storlek | Innehåll |
|---|---|---|
| public/art/molnpasset.png | RGB PNG 1672 × 941 | Originalbakgrund skapad för spelet, verkstad och första bana |
| public/art/gg.svg | SVG med viewBox 64 × 44 | Eget GG-märke, också inline i index.html |
| public/fonts/Race.woff2 | WOFF2 Latin | Exo 2, vikt 900 kursiv, logotyp, huvudknappar och fart |
| public/fonts/Body.woff2 | WOFF2 Latin | Barlow 600, etiketter och löptext |
| public/fonts/Speed.woff2 | WOFF2 Latin | Barlow Condensed 800 kursiv, delar och reglage |
| reference/garage.jpg, reference/drive.jpg | JPEG 1366 × 768 | Godkänd start- och körvy |
| reference/upgrades.jpg, reference/touch.jpg | JPEG 390 × 844 och 844 × 390 | Mobil, modifierad bil och körning |
| src/prototype.js | Three.js, CanvasTexture och SVG | Funktioner för geometri, material, miniatyrer, dekaler, gränssnittsikoner och enkla ljud |
| public/licenses | Textfiler | Fontlicenser, Three.js, Rapier och ws. Behåll vid distribution. |

### Befintlig modell

Utgå från funktionerna shell, wheel, engine, rocket, wing, build, platform, road och thumbnail. Bygg modulärt. Håll slitbana, nav, fjädring, drivverk, spegelglas, nummerskyltar, kylflänsar, vingändar och belysta munstycken synliga nära kameran. Ingen färdig bild av bilen ska ersätta 3D-modellen. Vid byte av lack ska kaross, hjulnav, raket och miniatyrer stämma. Cache-nyckeln behöver innehålla lack och variant. Dela geometri, separera rörliga hjul och individuellt lossningsbara delar från fasta grupper. Bygg synlig kompression från hjulens fjädringsdata. Använd mjuka kontaktskuggor.

## Resurser som kodagenten ska färdigställa

Alla rader är leveranskrav. För procedurresurser anger filnamnet föreslagen källmodul och storleken anger mål i världen eller vid rendering. Ingen separat ljud- eller modellfil behövs för en komplett procedurresurs.

| Fil | Format och dimensioner | Instruktion |
|---|---|---|
| public/art/isklyftan.webp | WebP 1920 × 1080 | Separat bakgrund för bana 2. Kontrollera utsnitt i porträtt. |
| public/art/nattreaktorn.webp | WebP 1920 × 1080 | Separat bakgrund för bana 3. Behåll kontrast mot körvägen. |
| src/render/parts.ts | 3D i meter enligt parts.json | 3 chassin, 3 hjulparstyper, 3 motorer, 3 raketpaket och 2 vingformer samt avmonterad vinge. Starta från de 15 valen i källan. |
| src/render/extras.ts | 3D, max 0,85 × 0,38 × 0,56 m per modul | Balansvikt med bandad stålplatta, blå reservcell med tre ljussegment, stötbåge i böjt rör med två fästen. Spegla placering enligt valt fäste. |
| src/render/decals.ts | CanvasTexture 512 × 256, transparent | 07 och VOLT samt tre hemliga motiv i egen vektorstil. Molnvinge, snökristall och delad blixt. Fälgval för uppdrag i #FFB52E, #B5F8FF och #EA72FF. |
| src/render/previews.ts | RGBA 266 × 152 och 512 × 288 | Delar respektive fordon. Samma kamera per kategori, transparent bakgrund, 7 % fri kant. Rendera banval från de faktiska miljöerna i 512 × 288. |
| src/render/course.ts | 3D, meter enligt tracks.json | Körbana, sidovägar, ramper, portbalkar, målflaggor, torn, räcken, ispelare, reaktortuber, lysande landningsfält och skyltar. Rita MÅL och pilar med CanvasTexture 1024 × 256. |
| src/render/pickups.ts | 3D, cirka 2 m diameter | Cyan oktaeder med tunn ring, guldhjul med åtta kuggar och avfasat nav, orange låda 2,5 m med vitt kryss. Tydligt olika silhuetter. |
| src/render/whale.ts | 3D, längd 28 m | Ledad mekanisk rymdval med åtta pansarsegment längs ryggrad, två fenor, stjärtfena och dämpat turkost ljus. Stjärten går i en fördröjd sinusvåg. Passera minst 18 m över körplanet och tydligt vid sidan av spelarens färdriktning. |
| src/render/weather.ts | Shader och instanser, högst 900 partiklar i närbild | Skiktade moln, långsam himmelstoning, snö, regn och lysande damm. Halvera antalet på mobil. Ge fartberoende rörelse. |
| src/render/effects.ts | Instanser och 128 × 128 procedurtextur | Booststråle med vit kärna, dimma, gnistor och kort stiliserad tryckvåg vid hård krasch. Impuls utåt, gravitation och avtagande ljus. Max 32 fragment. |
| src/ui/icons.ts | SVG 24 × 24, 1,9 px linje | Återanvänd paths. Komplettera med byggplats, ångra, montera, spelare, lås, pokal, medalj, kugghjul, väder, retur och återställning. Märk knappar på svenska. |
| src/audio/synth.ts | Web Audio i enhetens samplingsfrekvens | Händelser enligt ljudlistan nedan. Distribuera inga externa ljud utan licens. |

### Bildproduktion

Använd molnpasset.png som färg- och kompositionsreferens. Håll bildens nedre 40 % mörk och horisonten omkring 56 %. Lämna bildcentrum lugnt för bilen. Arbeta i 16:9 med säker mittzon för 9:19.5. Använd originalformer, inga kända figurer, varumärken, texter eller inritade reglage. Generera inga fordon eller vägar i förgrunden. Kontrollera att bilderna inte förvrängs. Vid byte av bildformat uppdateras alla sökvägar och licenslistor.

**Prompt för Isklyftan**

> Wide 16:9 original science fiction racing environment matte painting seen from high above an arctic canyon at blue twilight. Very distant dramatic icy basalt cliffs frame the far sides. A thin ringed planet hangs in the upper right, cool silver edge light and a warm narrow peach sunset in distant mist. Floating research spires with tiny saffron lights on the right, dark indigo left for a readable HUD. Luminous turquoise ice in the middle distance, layered snowy ridgelines, pale aurora arch, precise hard surface architecture and stylized brushwork. Clear quiet center, horizon at 56 percent height, deep navy abyss in the bottom 40 percent. No foreground track, snowflakes, characters, vehicles, interface, lettering, branding or watermark.

**Prompt för Nattreaktorn**

> Panoramic 16:9 original futuristic mountain energy complex, midnight in an extraterrestrial alpine world. A distant ringed planet and thin luminous clouds in the upper right. Elegant fusion towers embedded into violet basalt cliffs at the outer edges, teal industrial beacons and very sparse amber windows. Distant layered mountain silhouettes dissolve into cyan haze, dark cobalt atmosphere, a few warm reflections on the clouds. Crisp stylized painterly hard surface architecture. Clean center for a moving vehicle, dark upper left and lower 40 percent, horizon at 56 percent. No foreground road, whale, rain streaks, vehicles, characters, text, interface, logo or watermark.

**Utan bildverktyg.** Skapa bakgrunder med en egen deterministisk generator i scripts/. Använd Canvas eller SVG i 1920 × 1080. Rita fem bergslager med brus i avtagande amplitud, separata ljusa bergssidor, atmosfäriskt perspektiv, en klippt planet med elliptiska ringar, avlägsna master och molnbankar med genomskinlighet. Isvärlden får fasetter, norrsken och varma basljus. Nattvärlden får koncentriska reaktorringar och ljuspunkter. Exportera WebP eller använd en renderad CanvasTexture. Väder, val och allt som kan kollidera hör till den levande scenen. Generera aldrig resurser via en tjänst under spel.

### Ljudlista

| Händelse | Recept |
|---|---|
| Val, montering och fel | 70 ms uppåtgående ton, 140 ms tvåstegs metallklick respektive låg dubbelpuls |
| Motor och däck | Låg triangel 50–145 Hz kopplad till varvtal. Svagt filtrerat brus vid sladd. Elmotor får mjuk sinusöverton. |
| Boost och tom tank | Bandpassfiltrerat brus med 80 ms anslag och 160 ms avtoning. Kort låg ton en gång vid tom tank. |
| Kristall och hemlighet | Två ljusa toner 880/1320 Hz, treklang för nytt kugghjul |
| Start, landning och krasch | Tre korta pulser och högre startsignal. Dämpad bas vid landning. Kort brus och lågfrekvent svep vid krasch. |
| Väder och val | Svag vind och regn i bakgrunden. En kort mjuk valton med panorering vid överflygning. |
| Mål och rekord | Fyra toner på 650 ms. Lägg till en kort överstämma vid nytt rekord. |

Skapa eller återuppta ljudkontexten efter en användargest. Börja tyst vid första besök. Spara användarens val. Begränsa mastervolym, stoppa loopar vid paus och bakgrundsläge. Upprepa aldrig en engångseffekt varje bildruta. Alla viktiga ljud ska också märkas visuellt.

### Leveranskontroll

Skapa en lista i slutprojektet med faktiskt filnamn, ursprung, licens och eventuellt verktyg eller frö för varje tillagd extern resurs. Behåll originalens licenstexter. Kontrollera att alla hänvisningar fungerar i produktionsbygget på ett skiftlägeskänsligt filsystem.

## Faktiska resurser i 1.0.0

Inga externa resurser har lagts till utöver npm-paketen i tabellen. Allt övrigt fanns i startpaketet eller är skapat i projektet.

| Fil | Ursprung | Licens eller frö |
|---|---|---|
| public/art/molnpasset.png, public/art/gg.svg | startpaketet | levererade för spelet |
| public/art/isklyftan.webp | `scripts/make-backgrounds.mjs`, egen procedurmålning | frö 2026 |
| public/art/nattreaktorn.webp | `scripts/make-backgrounds.mjs`, egen procedurmålning | frö 4711 |
| public/art/vulkanen.webp, djungeln.webp, rymden.webp, oknen.webp, godislandet.webp | `scripts/make-world-backgrounds.mjs`, egen procedurmålning | frö 1313, 808, 2112, 4141, 777 |
| Helikopter, plan, öken- och godislandskap, ringar, ballonger, takprydnader, nya delar | egna procedurmodeller i `src/render/` | ingen extern grafik |
| public/fonts/*.woff2 | startpaketet (Exo 2, Barlow, Barlow Condensed) | SIL OFL, se public/licenses |
| src/render/*.ts | egna 3D-modeller, dekaler, väder och effekter i kod | projektets |
| src/ui/icons.ts | egna SVG-ikoner | projektets |
| src/audio/synth.ts | Web Audio-syntes, inga ljudfiler | projektets |
| three 0.180.0 | npm | MIT, public/licenses/three.txt |
| @dimforge/rapier3d-compat 0.21.0 | npm | Apache-2.0, public/licenses/rapier3d-compat.txt |
| ws 8.23.4 | npm, endast server | MIT, public/licenses/ws.txt |
| vite, typescript, playwright-core, @types/* | npm, endast bygge och prov | respektive paket |

`src/prototype.js` från startpaketet är borttagen; dess geometri har förts över till `src/render/`. `preview.html` innehåller fortfarande originalet.
