# Form och interaktion

## Bildriktning

Ett ljust äventyr med en robust radiostyrd bil i stor skala. Varm lack och slitbanor i förgrunden, kall rymdhamn och djupa molnlager bakom. Låt alltid spelaren se vad som just ändrades. Starta i verkstaden utan mellanliggande hemsida.

| Jämför mot | Motiv |
|---|---|
| [Garage](reference/garage.jpg) | 1366 × 768. Orange startbil, fördelning av yta, färger, typsnitt och komponenter |
| [Provkörning](reference/drive.jpg) | 1366 × 768. Kamera, fart, bränsle, hinder och status |
| [Mobilbygge](reference/upgrades.jpg) | 390 × 844. Isblå Titan, Monster, V8, Jätte och Maxi |
| [Två tummar](reference/touch.jpg) | 844 × 390. Liggande mobil under boost |

![Provkörning](reference/drive.jpg)

## Exakta grundvärden

| Roll | Värde | Användning |
|---|---|---|
| Djup | #050D1B | Bakgrund |
| Panel | #051125BF | Små HUD-reglage med 8 px bakgrundsoskärpa, använd opak reserv på svag GPU |
| Kant | #C8E8FF40 | 1 px, ingen kraftig yttre glöd |
| Text | #FAFCFF, #D9E8FF | Rubrik och brödtext |
| Signal | #D2FF32 på #101900 eller omvänt | Aktivt val, körknapp, korta accenter |
| Energi | #5AE8FF, #51FAFF | Kristaller, raketer, belysning |
| Skada | #FF2444, #FFB52E | Bromsljus, varning och splitter |
| Lack | #FF6909, #CCFF22, #08DCFB, #9957FC, #F2F6FF | Orange, lime, isblå, violett, vit |
| Material | #161B29, #252A36, #303D52, #93ABC4, #EFF4F9, #0A2441 | Gummi, mönster, metall, stål, paneler, glas |

Återanvänd src/style.css. Race är Exo 2 Black Italic 900, Speed är Barlow Condensed ExtraBold Italic 800 och Body är Barlow SemiBold 600. Woff2-filerna innehåller snittets verkliga vikt och lutning. Lägg inte till syntetisk kursiv. Testa ÅÄÖ, långa tider och fyrsiffriga saldon. Använd tabulära siffror eller fast reserverad bredd i tidtagning.

## Komposition

- Fyll dynamisk viewport utan sidrullning. Behåll 3D-canvas under HTML-reglagen. Använd mörk toning bakom text längs vänsterkant och nederkant. Planetens ljusa sida ligger uppe till höger. Plattformens ytterkant håller bilen visuellt förankrad.
- Dator har sidmarginal clamp(20px,3.8vw,82px) och vertikal marginal clamp(15px,3.5vh,50px). Logotyp uppe vänster. Kristaller, ljud, hjälp till höger i 46 px höga kontroller. Mitt bygge öppnas genom rubrikgruppen med en diskret pennikon. Informationskolumn börjar vid 22 % av höjden, bredd clamp(195px,17vw,310px). Titel clamp(48px,4.7vw,105px), spärrning −0,055 em. Mätare 7 px höga, tio segment.
- Bilen centreras vid cirka 59 % av bredden och 45 % av höjden. Garagekamera har 31° FOV, cirka 39,5° initial sidovinkel och 12,7° höjdvinkel. Kontrollera extremfall med största hjul och vinge, även roterad. Begränsa kameravinkel så att golvet inte kan passeras. Stöd dra och piltangenter med fokus på bilen.
- Fem likvärdiga delkort nederst, tillsammans 65 % av tillgänglig bredd. Höjd clamp(96px,15vh,185px), radie 12 px. Verkliga miniatyrer av aktuella delar. Undergrupp öppnas ovanför korten. Banans namn med flagga blir en knapp med nedåtpil ovanför Provkör. Primärknapp har diagonalt avskurna 15 px hörn och dubbla pilar. Ingen större permanent meny.
- Vid bredd/höjd ≤ 1,10 placeras rubrik, lack och tre horisontella mätare över bilen. Centrera bilen vid 50 % av bredden. Kortens höjd clamp(72px,10.8vh,133px), gap 1,15vw. Nedersta raden fördelas 40 % bana och 60 % körknapp minus mellanrum. Vid 320 px bredd får färgerna en egen rad om pekytorna annars kolliderar. I landskap under 550 px höjd prioriteras bilen och körkontrollerna. Använd env(safe-area-inset-*) på alla fyra kanter och kontrollera webbläsarens adressfält.
- Körkamera bakom bilen, cirka 10,7 m bak och 5,44 m upp vid start i bred vy. Mjuk följning med 90–140 ms tidskonstant. FOV ökar upp till 7° vid boost. Horisonten hålls stabil vid volt. Tid och paus överst vänster, kristaller och omstart höger. Fart och bränsle ovanför vänster tumme i liggande läge, centrerat över styrknapparna i stående. I LAN ersätts omstart med placering och paus med meny.

## Nya vyer i samma stil

| Vy | Utformning |
|---|---|
| Montera | Dämpa bakgrunden något. Ringar följer 3D-fästen. Heldragen ring och bock för rätt fäste, kryss och kort orsak för fel. Visa en förhandsmodell och en ångraknapp. |
| Byggen | Tre miniatyrer av spelarens fordon. Ange vald plats med kontur och text. Separat bekräftelse inför ersättning. |
| Banan och familjen | Ett sidofält på dator, en bottenpanel på mobil. Bläddra mellan tre miljöbilder. Tydliga knappar för standard, mix och familj. Visa låsvillkor direkt. |
| Lobby | Stor kod med grupperade siffror, fyra förarrader med miniatyr och redo-status. Värden ser varför start eventuellt är spärrad. |
| Resultat | Behåll målgången i bakgrunden. Stor tid, differens och två huvudval. Visa medalj och upplåsning en gång. Familjeläge visar samtliga förare. |

Paneler har högst 440 px textbredd, 20 px radie och 16–32 px inre marginal. Flytta fokus in och återställ när panelen stängs. Tillåt vertikal rullning i paneler. Inga dolda scrollkrav för första körningen.

## Feedback

Tryckt knapp skalar till 94 % i 90 ms. Delbyte snäpper in på 180 ms, fjädringen sätter sig under 280 ms. Mätare animeras under 250 ms. Kristall dras in på 170 ms följd av en kort ton. Krasch ger 90 ms lätt kamerastöt och en synlig orsak. Målflagga och tid visas före belöningar. Respektera prefers-reduced-motion genom att stänga av kamerastöt, FOV-puls och onödig rörelse. Undvik blinkserier.

Minsta pekyta 44 × 44 CSS-px, körkontroller minst 60 × 60. Ge små visuella ikoner större träffyta. Använd riktiga knappar med svenska namn, synligt tangentbordsfokus och både symbol och text för kritiska tillstånd. Tillåt zoom i läsbara menyer där möjligt. Visa inte A/D/S som krav på rena pekskärmar. Styrning och boost ska fungera samtidigt även om ett finger lämnar knappen före släpp.
