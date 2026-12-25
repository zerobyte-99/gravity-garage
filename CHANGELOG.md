# Ändringar

## 1.1.0

- Nio nya banor i tre nya världar: Lavaleden och Magmasprånget (Vulkanen), Tempelstigen och Lianravinen (Djungeln), Månbanan och Kometslingan (Rymden) samt stjärnbanorna Glödkärnan, Djungelvrålet och Galaxfinalen. Fartplattor och glidande lådor.
- Helikopter: eget fordon med egen flygmodell, ringar i luften, ballonger, fyra kroppar, fyra rotorer, egna rekord och medaljer. Kan väljas direkt. Ratten blir en styrspak.
- Fler val för bilen: två nya delar i varje grupp, sju färger, fem dekaler, fyra fälgfärger, takprydnader och underljus.
- På små skärmar öppnas färgerna med en knapp bredvid fordonsvalet.
- Sparade framsteg följer med. Lavaleden är öppen direkt för den som klarat de tre första banorna.
- Familjeracet följer värdens fordon. Protokollversion 2: äldre öppna sidor måste laddas om.

Balans: de tre första banorna, de ursprungliga delarna och deras mätare är oförändrade. Nya banor och delar ligger i `content/`.

## 1.0.1

Pekskärmar:

- Ratt till vänster i stället för pilknappar. Dra tummen åt sidan, längre ger skarpare sväng. Ratten går tillbaka när du släpper.
- Kameraknapp till höger med tre vyer: bakom bilen, högt uppifrån och förarvy. C på tangentbord. Valet sparas.
- Tummen kan glida mellan broms och boost, och träffytorna når utanför knapparna.
- Paus, Återställ, Starta om och kameran går att trycka med andra fingret medan en knapp hålls.
- Större pedaler utan tangentbokstäver, och fria från kamerautskärningen i liggande läge.
- Ingen meny vid långtryck under lopp.

Pekskärmslayouten avviker avsiktligt från `reference/touch.jpg`.

MIT-licens tillagd. Tangentbord och mus styr som förut. Fysik, banor och rekordregler är oförändrade.

## 1.0.0 (2026-12-25)

Prototypen är ersatt av det färdiga spelet.

- Egen fordonssimulering i Rapier med fyra fjädrade hjul, massa och tyngdpunkt från monterade delar, raket högt eller lågt, skador, magnetfält vid ravinerna och återställning.
- Tre världar med egna miljöer och väder, hemliga sidovägar, rymdval, Mix-läge, medaljer, uppdrag, upplåsningar, tre byggplatser och säker lokal sparning med migrering av demosparningen.
- Familjerace för två till fyra enheter med rum, serverklocka, kontrollerade portar, återanslutning och resultattavla.
- Hjälp, ljud (syntetiserat), lugnare rörelser, tangentbord och pekskärm, svenska felmeddelanden.
- Strikt TypeScript. Prototypkoden är borttagen ur bygget.

## Avsiktliga balans- och beteendeval

Startvärdena i `content/*.json` är oförändrade. Följande tillägg görs i simuleringen och skyddas av `tests/physics.test.mjs` och `tests/rooms.test.mjs`.

| Val | Vad | Varför |
|---|---|---|
| Drivkraft | Läggs i tyngdpunktens höjd, delas per hjul med markkontakt, tak `massa × g × grepp × 1,6` | Framaxeln avlastades annars och gasen försvann |
| Däckfriktion | Rapiers `frictionSlip = grepp × 2,1`; snö och is använder hjulets snövärde, regn `0,83 × grepp` | Förutsägbart grepp på arkadnivå |
| Rampfot | 4 m mjuk övergång före lutningen 0,21 | Karossen slog i vid skarp kant |
| Boost i luften | 70 % av kraften | Långa flygningar förbi portar och landningszoner |
| Styrhjälp | Nosen hålls inom 34° (låg fart) till 11° (hög fart) från vägens riktning; räcken har högre kolliderare än de ser ut | Barn ska studsa på räcket, inte flyga över det |
| Luftläge | Dämpad rotation, extra upprätning över cirka 18° lutning, styrning längs vägens kurva och bromskudde strax före landning | Hoppen ska gå att landa; tyngdpunkt och rakethöjd märks fortfarande |
| Vält bil | Ingen hjälp när bilen ligger på sidan; då sker återställning | K4 |
| Återställning | Senaste port, minst 55 m före nästa ravin, 20 m/s, +2 s, minst 50 % bränsle | Inget omedelbart nytt fall |
| Hemlig väg | Mjuk sidohjälp in och ut för bil som redan är på rätt sida | Vägen ska gå att ta utan precisionsstyrning |
| Efter nätavbrott | Servern godtar portar som en hastighetskontrollerad position redan passerat, och klienten sänder om det som saknas | Utan detta kunde en förare aldrig gå i mål efter 5 s avbrott |

## Gränssnitt utöver förlagan

- Knappen Familjerace under banvalet och en återställningsknapp i körläget.
- På smala telefoner ligger lackvalen på en egen rad så att varje pekyta blir minst 44 px.
- Delkortens miniatyrer följer vald lack.
