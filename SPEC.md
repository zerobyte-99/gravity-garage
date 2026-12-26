# Gravity Garage • Spelregler 1.0

## Första minuten

Visa en färdig orange Volt 07 på plattformen. Spelaren kan köra direkt. Ett tryck på Hjul öppnar Terräng, Monster och Slicks. Monster höjer bilen, förbättrar greppet på snö och väger mer. Tryck på Provkör. Efter sista hoppet kan spelaren byta tillbaka och jämföra tid, insamlade kristaller och landningar med föregående försök.

Samtliga avsnitt nedan ingår i leveransen. Prioritera styrning, begriplig byggmekanik och omedelbar omstart i varje iteration. Håll innehållet till tre världar, tre byggplatser i sparfilen och högst fyra samtidiga förare. Offentlig matchmaking, konton, köp, chatt, fri terrängkörning och en generell baneditor ligger utanför uppdraget.

## 1. Navigering och tillstånd

| Läge | Ingång och beteende | Utgång |
|---|---|---|
| Start | Läs lokal profil, validera, ladda garage och körkontroller. Visa faktisk laddning om det tar över 0,5 s. | Garage eller tydlig återhämtning vid fel |
| Garage | Roterbar 3D-bil, aktuell plats, färg, egenskaper, fem delkort och banval. Placera Familjerace under banvalet. | Delval, byggen, hjälp, bana, lobby eller Provkör |
| Delval | Markera monterad variant. Visa vikt, egenskapsförändring och kort effekt. Tryck för att montera. | Åter till garage. Escape eller tryck utanför avbryter förhandsval. |
| Byggen | Öppnas via Mitt bygge. Tre lokala platser med namn och miniatyr. Kopiera, välj eller återställ med bekräftelse före överskrivning. | Valt bygge sparas automatiskt |
| Banval | Vald värld, rekord, medaljgränser, uppdrag, hittad hemlighet och låsvillkor. Välj standard, mix eller Familjerace. | Garage med nytt val eller lobby |
| Förberedelse | Ladda enbart vald bana. Visa uppgift kort och räkna 3, 2, 1, KÖR. Blockera drivkraft till startsignal. | Körning |
| Körning | Visa tid, fart, bränsle, kristaller, distans, paus och omstart. | Paus, återställning eller resultat |
| Paus solo | Frys fysik, ljud och tid. Töm alla nedtryckta kommandon. | Fortsätt via kort nedräkning, börja om eller garage |
| Resultat | Visa tid inklusive straff, föregående bästa, differens, kristaller, medalj, rena landningar, uppdrag och nya upplåsningar. | Kör igen med samma bygge och bana eller Bygg om |
| Lobby och familjerace | Se avsnitt 6. | Resultattavla, nytt lopp eller lämna |

Tillbaka stänger översta panelen. Fokus återgår till öppningsknappen. Behåll val vid skärmrotation. Solo går i paus om fliken döljs. Vid förlorad grafik, erbjud nytt försök och återgå till sparat bygge. Om en banresurs saknas ska spelaren kunna återgå till garaget och försöka igen.

## 2. Verkstad

Grundbilens id:n är sprint, terrain, v6, twin, sport. Färgindex 0. Alla grunddelar är tillgängliga från start. Exakta namn, massor, mått och krafter finns i [content/parts.json](content/parts.json). Använd samma data för grafik, simulering, jämförelse och nätverksvalidering.

| Grupp | Val och konsekvens |
|---|---|
| Chassi | Sprint är balanserat. Titan tar en extra hård träff innan något lossnar. Pil är lättare och smalare. |
| Hjul | Fyra lika hjul per val. Terräng är allround. Monster ger mest fjädringsväg och snögrepp. Slicks rullar lättast på torr väg. |
| Motor | V6 är jämn. V8 har högst slutfart. Elmotor ger snabbast start. |
| Raket | Dubbel är standard. Jätte ger högst kraft under kortast tid. Trippel räcker längst. Hela paketets kraft anges i filen. |
| Vinge | Sport är balanserad. Maxi ger mer marktryck. Utan sparar vikt. Ta bort vingens bild och visa ett begripligt tomt fäste när den är av. |

Det finns 3⁵ = 243 grundkombinationer före lack och monteringsval. Bilens lokala axlar i fysiken är +Y upp, +X höger, −Z fram. Hjulens centrum ligger vid x = ±1,395 m och z = −1,66 respektive +1,59 m. Rita rätt radie och speglade hjulpar.

**Flyttbara fästen.** Öppna Montera från Mitt bygge. Visa fästpunkter på bilen och två tydliga val under modellen. Dra eller välj del och mål med två tryck. Flytta raketpaketet mellan låg och hög bakre position, med kraftlinjen 0,10 respektive 0,48 m över chassits referenscentrum och z = +1,70 m. Använd låg som startval. Anpassa synliga konsoler och vingens höjd så att inget skär igenom. Räkna moment från verklig fästpunkt. En hög raket ska ge ett mätbart nosdyk vid boost i luften.

Ett tillbehör åt gången får sitta på främre eller bakre fästet, vid x = 0, y = +0,12 och z = ±1,10 m relativt referenscentrum. Tillåt även tomt fäste. Balansvikten påverkar tyngdpunkten, reservcellen ger 35 % mer kapacitet och stötbågen absorberar första hårda träffen på sin sida. Ogiltigt släpp återgår till föregående position. Ångra återställer senaste ändringen, inklusive lack. Spara efter varje giltig ändring. Visa massan i monteringsläget. Standardbilen väger 743 kg.

**Mätare.** Utgå från prototypens tre segmenterade staplar, 7/10 för standardbilen. Använd samma ordning som i deldata. Baspoäng är 7 plus bidragen nedan. Begränsa till 1–10. De är jämförelsevärden. Simulera i SI-enheter.

| Värde | Chassi | Hjul | Motor | Raket | Vinge |
|---|---|---|---|---|---|
| Fart | 0,−1,+1 | 0,−1,+1 | 0,+1,0 | 0,0,0 | 0,−1,+1 |
| Grepp | 0,+1,−1 | 0,+2,−1 | 0,0,0 | 0,0,0 | 0,+1,−1 |
| Boost | 0,−1,0 | 0,0,0 | 0,0,+1 | 0,+2,−1 | 0,0,0 |

Visa faktisk vikt, motorgräns, boosttid och grepp på vald yta i detaljvyn. Där syns även tillbehörens inverkan. Det gör att ett längre men svagare raketpaket går att förstå.

## 3. Körning och fysik

- Automatisk gas. A/D eller vänster/höger styr proportionellt med kort upptrappning. S eller pil ned bromsar. Mellanslag, W eller pil upp aktiverar boost. R startar om solo, Escape pausar. Alla kommandon finns med stora pekytor. Släpp fångade pekare vid avbrott. Broms har företräde. Motstridiga riktningar ger neutral styrning.
- Använd Rapier med fast steg 1/60 s och gravitation 9,81 m/s². En dynamisk kaross med sammansatta kolliderare och fyra fjädrade hjul. Begränsa styrutslag från cirka 28° vid låg fart till 9° vid toppfart. Ge mjuk hjälp att följa vägens riktning när styrningen släpps. Behåll spelaren i kontroll över sidled och luftrotation. Använd dynamiska kontakter på ramper och vid landning.
- Startvärden för fjädring är 0,42 m vilolängd och ±0,20 m slag. Monster får ±0,28 m. Kalibrera kraft och dämpning per massa. Fördela motorkraften på drivhjul med markkontakt. Trappa av motorn de sista 10 % före fartgränsen. Luftmotstånd är 0,5 × 1,225 × drag × 2,1 × fart². Vingkraft är downforce × fart² i bilens lokala nedriktning. Sänk effektivt rullmotstånd med 20 % för Slicks på torr väg. Sikta på 0–100 km/h på 2–3,5 s med standardbil.
- Starta med full boost. Knapptryck förbrukar proportionellt mot delens sekunder. Applicera en framåtriktad kraft på fästet även i luften. Begränsa till 65 m/s. Efter 0,5 s utan boost laddas 14 procentenheter/s. Tom tank kräver släppt knapp och minst 10 % före ny start. Kristall ger 14 procentenheter direkt, högst 100 %.
- En ren landning kräver att alla hjul får kontakt inom 0,35 s efter första kontakt, bilen har mindre än 20° lutning mot banan och ingen hård träff inträffar under denna tid. Räkna högst en gång per ravin. Visa en kort landningssignal. Snabb luftrotation dämpas försiktigt. Behåll effekten av tyngdpunkt och raketplacering.
- Lådträff spräcker lådan, ger gnistor och cirka 35 % fartförlust. Hård träff är karosskontakt över 8 m/s i normalriktningen, eller en lådträff i över 25 m/s. Högst en registrering per händelse med 0,6 s spärr. Andra hårda träffen lossar vingen, tredje för Titan. Saknas vinge, slå ut en raketkåpa och minska kraften med 20 %. Ta bort motsvarande massa och effekt. Låt högst en del lossna fram till återställning. Inga permanenta skador. Begränsa splitter till 32 bitar och 1,2 s.
- Missat hopp, mer än 5 m under vägbanan, välte i 1,5 s eller stillastående utanför banan i 3 s ger automatisk återställning. Erbjud även en manuell återställning. Återställ till senaste passerade port på säker mark med 20 m/s längs banan, reparerad bil och minst 50 % bränsle. Vid för kort ansats flyttas återstarten bakåt till minst 55 m före hoppet. Startpunkten är reserv. Lägg på 2 s och behåll förbrukade objekt. Ingen loop av omedelbara krascher.
- Slutporten kräver alla föregående portar i ordning. Avsluta på första giltiga korsning. Tid i hela millisekunder från körsignal till mål plus straff. Visa hundradelar med svenskt kommatecken. Paus räknas bort i solo. Omstart nollställer hela försöket och ger ingen utdelning.

## 4. Banor, hemligheter och variation

[content/tracks.json](content/tracks.json) är källan för alla placeringar. Längs vägen ökar s i meter och världens z = −s. Med curve = [a,b,c,d] ges vägens mitt av a·sin(b·s) + c·sin(d·s). Placeringar [s,x] ligger x meter åt höger från mitten. Bredden är 21 m mellan ytterkanterna. Bygg sammanhängande körbar yta och räcken. För varje gap [a,b] stiger de föregående 24 m med lutning 0,21. Vid a slutar rampen och vid b börjar plan landningsyta. Inga osynliga golv i hålen. Portar mäter passage även ovanför balken. Ge balkarna tillräcklig fri höjd och undvik kollision med dekoration.

**Landningshjälp.** En fysisk ramp på den här höjden ger för långa hopp vid hög fart. Lägg ett synligt magnetfält vid varje landning. Vid framåtfart v över 28 m/s, mät vertikal utgångshastighet u och höjd h över landningsplanet vid avstamp. Sikta på flygtid T = 46/v sekunder. Extra nedåtriktad acceleration är max(0, 2·(h + u·T)/T² − 9,81), högst 60 m/s². Applicera genom masscentrum fram till första markkontakt eller passage 58 m efter avstamp. Låt kraften påverka farten fysiskt, aldrig flytta bilen direkt till en koordinat. Lämna rotationsfrihet. Använd svagare horisontell boost i luften vid behov. Verifiera särskilt att standardbilen kan styra in på första hemliga vägen efter landning. Vid låg fart ska det gå att missa hoppet.

 Varje värld har 17 kristaller, 10 lådor, tre hopp och ett separat gömt kugghjul.

| Bana | Miljö och uppdrag | Hemlig väg |
|---|---|---|
| Molnpasset, 560 m | Klar himmel, varm solkant. Gör tre rena landningar i ett lopp. | En öppning i vänstra räcket vid 185 m leder ut till ett serviceplan. |
| Isklyftan, 640 m | Snö, sval skymning. Is vid 180–274 och 388–458 m. Samla minst 10 kristaller utan att nudda ett räcke. | Höger om ispelaren vid 254 m. |
| Nattreaktorn, 720 m | Regn, ljusspår och mekanisk rymdval. Kör i mål och använd högst 2,0 s boost totalt. | Bakom vänster ljusskärm vid 262 m. |

Hemlig väg är en kort, säker sidobåge. Förgrena 18 m före secret och anslut 18 m efter. På Molnpasset kan infarten vidgas inåt mot x = −4 så att spelaren hinner välja vägen vid landningen. Lägg kugghjulet 4 m längre ut än angiven x, bakom visuell skärm. Modellera öppningar i räcken och hjälpstyrning. Förläng berörd checkpoint genom båda vägarna. Visa en diskret färgsignal. Belöna en gång per bana med ett nytt dekalmönster. På snö och is används hjulens snow-värde, på regnvåt väg 0,83 × grip. Minska partiklar vid låg prestanda utan att ändra friktion.

**Mix** blir tillgängligt efter första målgången i en värld. Generera ett nytt synligt sexsiffrigt frö. Använd xorshift32 med angivet frö, 0 ersätts av 1. Förskjut lådor och markkristaller mellan filerna −5, 0 och +5 m i listordning. Lämna hopp, portar och hemlighet intakta. Håll mittfilen fri från lådor sista 45 m före ramp och första 20 m efter landning. Håll minst en säker fil öppen. Avvisa hinder närmare en kristall än 4 m i båda riktningarna. Efter 20 misslyckade förslag använd en verifierad reservplacering. Kör igen behåller frö. Ny mix byter frö. Visa tid och antal men skriv inga rekord eller belöningar i Mix. Låt solljus, stjärnor och väder övergå mellan två ljuslägen under färden. Friktionen ska vara förutsägbar. Rymdvalen flyger över sista ravinen utan att kollidera eller blockera vyn.

## 5. Sparande och belöningar

Bara avslutade standardlopp solo räknas för permanent progression. Första målgång öppnar nästa värld. Över bronsgränsen ges en målgångsmarkering och ett nytt tidsmål. medalSeconds är mål för guld, silver och brons i den ordningen, inklusive gränstiden. Lagra fem bästa tider per bana med byggögonblicksbild. Vid lika tid vinner fler kristaller, därefter tidigare körning. Spara även den senaste tiden för jämförelse.

En kristall kan plockas en gång per försök. Vid mål adderas antalet till saldot exakt en gång per runId. Inget dras av vid upplåsning. Molnpasset ger balansvikt, 24 totalt ger reservcell och Isklyftan ger stötbåge. Uppdrag ger varsin särskild fälgfärg. Visa ny del och hur den monteras. Allt går att klara med startutrustning. Inga slumpköp. Lokal lista kan rensas separat med bekräftelse.

## 6. Familjerace på samma nät

Två till fyra enheter tävlar i realtid på samma standardbana med sina egna byggen. Inga kollisioner mellan förare. Alla ser mjukt interpolerade, halvtransparenta motståndare, placering och korta namn. Varje spelare har egna lådor och kristaller. Ingen betald tjänst eller inloggning.

1. Värden väljer upplåst bana, Skapa rum och får en sexsiffrig kod. Övriga öppnar spelet på samma värddator, väljer Gå med och skriver koden. Gäster får köra värdens bana oavsett egen progression. Föreslå Förare 1–4, tillåt 1–12 bokstäver, siffror, bindestreck eller blanksteg.
2. Visa alla deltagare och redo-status. Ändrat bygge tar bort redo. Värden startar när alla är redo. Lås bana och byggen. Gemensam nedräkning börjar först när samtliga har laddat.
3. Tid och portar kontrolleras av servern. Sortera i mål efter tid inklusive straff, sedan kristaller och delad plats vid exakt lika. Efter första målgång finns 45 s för övriga, högst 180 s totalt. Övriga markeras Ej i mål. Ingen individuell paus eller omstart. Meny erbjuder Fortsätt eller Lämna. Återställning med straff är möjlig.
4. Tillåt återanslutning i 10 s. Därefter räknas föraren som utgången. Överför värdskap till äldsta anslutna deltagaren. En kvarvarande förare får köra klart. Radera tomt rum efter återanslutningsfristen. Resultat erbjuder retur till lobbyn eller garaget. Inga LAN-resultat blandas med solorekord.
5. Vid ogiltig kod, fullt rum, pågående lopp eller tappad server visas ett specifikt meddelande och försök igen. Sololäge ska förbli tillgängligt.

## Tillägg 1.1.0

**Banor.** `content/tracks.json` har tolv banor. Nio bildar en kedja (mål på föregående öppnar nästa). Tre stjärnbanor öppnas av 3 kugghjul, 4 uppdrag respektive 4 guld, räknat på banorna efter de tre första. Varje bana har ett eget uppdrag (rena landningar, kristaller utan räcke, lite boost, ingen återställning eller kugghjulet). Fartplattor ger fart och bränsle. Glidande lådor fungerar som vanliga lådor.

**Delar och utseende.** Låsregler står i `content/parts.json` och `content/style.json`.

**Helikopter.** Samma banor och portordning som bilen. Varje port är en rund ring med växlande sida och höjd; en missad ring ger +2 s och återstart före ringen. Manuell återställning flyttar aldrig framåt. Ballonger bromsar. Höjden är begränsad av marken och ett tak. Tider, medaljer och kristaller räknas separat; flygturer öppnar inte banor, kugghjul eller uppdrag men öppnar helikopterns delar.

**Familjerace.** Värdens fordon gäller för alla i rummet.

## Tillägg 1.2.0

**Banor.** Arton banor. Femton bildar kedjan; de sex nya (Dynstigen, Sandstormen, Oasrakan, Klubbvägen, Sockerstormen, Regnbågsfinalen) följer efter Kometslingan. Sidvind (`winds`: från, till, m/s) för bilen i sidled när den har hjulen på marken och flygande fordon hela tiden.

**Plan.** Samma ringar, kristaller och ballonger som helikoptern. Högre marschfart, kan inte hovra, kröker mjukare. Egna rekord (`plane:`), medaljtider (`planeSeconds`) och delar.

**Svårighetsgrad.** Lätt, Normal, Svår enligt `src/game/level.ts`. Väg, hopp och portar är desamma. Rekord sparas per nivå (`bana@nivå`, Normal utan tillägg). Upplåsningar räknas på alla nivåer.

**Verkstaden.** Saldo = insamlade kristaller + belöningar − köp. Tre uppgraderingar i tre steg per fordon. Utmaningarna i `content/challenges.json` betalas en gång.

**Familjerace.** Värdens fordon och nivå gäller. Inga uppgraderingar.
