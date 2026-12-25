# Uppdrag för kodagenten

Du ansvarar för hela implementationen av Gravity Garage. Målgruppen är barn från cirka tio år och familjer. Spelaren ska kunna ändra en sak, köra om och upptäcka vad som hände. All synlig text ska vara kort och på svenska. Ingen tidsgräns har satts för bygget.

## Vad som styr

1. Behåll användarens godkända design i preview.html. Lämna den och reference orörda som jämförelse. Fortsätt i det redigerbara projektet. Hämta aldrig den fristående HTML-filen från den körande appen.
2. SPEC.md anger vad som ska fungera. content/*.json ger exakta startvärden. DESIGN.md och ASSETS.md styr utseende och media. ARCHITECTURE.md beskriver körning och kontrakt. ACCEPTANCE.md styr leverans.
3. Vid detaljskillnader gäller referensen för befintligt utseende och SPEC för beteende. Utöka varsamt där nya funktioner behöver plats. Dokumentera avsiktliga balansändringar i samma ändring som data och tester.

## Mandat

Du får fatta mindre tekniska och kreativa beslut utan att invänta besked. Installera lämpliga beroenden lokalt, ändra kod och konfiguration, skriva verktyg, skapa modeller, grafik, animationer, ikoner och ljud, felsöka, bygga, starta och testa containern. Förbättra spelkänsla och tillgänglighet. Lös saknade verktyg med fungerande alternativ. Behåll svensk text, gränssnittets stil, LAN-spel, mobilstöd, 3D och startkontraktet.

Arbeta inom projektet. Behåll befintliga användarändringar. Använd egna resurser eller dokumenterat tillåten användning. Inga betaltjänster, användarkonton, spårning, externa anrop under spel eller krav på nycklar. Ingen publik publicering. Lämna maskinens brandvägg och andra projekt orörda.

## Arbetsordning

| Steg | Leverans som går att prova |
|---|---|
| 1 | Kör npm ci och npm run verify. Spara basbilder med webbläsaren. Läs befintlig modell, kamera, styrning, geometri och lokala data. |
| 2 | Flytta spelregler till typade, testbara moduler. Koppla deldata till garagemodell och en riktig fyrhjulig Rapier-bil. Provkör alla tre hoppen i Molnpasset med startbilen. |
| 3 | Koppla in fästpunkter, byggplatser, felsäker lagring, skador, återställning, kristaller och rekord. Bevisa att valen märks med jämförbara körningar. |
| 4 | Bygg Isklyftan och Nattreaktorn, uppdrag, hemligheter, variationsläge, miljöeffekter och ljud. Spela hela progressionen från nytt sparläge. |
| 5 | Implementera familjerace på samma port. Testa två och fyra separata klienter inklusive frånkoppling, nytt lopp och egen rumsisolering. |
| 6 | Optimera på mobil, genomför alla slutprov, granska skärmbilder och rätta problem. Verifiera från ren uppackning eller ren kopia. Lämna rätt version igång. |

Varje steg ska leda vidare till nästa. En grön startsvit täcker bara startprojektet. Uppdatera tester när UI ändras och behåll det beteende de skyddar. Inga hårdkodade testresultat, inaktiva kontroller, fejkade motspelare eller reservlägen som i tysthet ersätter centrala funktioner.

## Klart för leverans

Samtliga obligatoriska funktionsgrupper och prov i ACCEPTANCE.md ska vara uppfyllda. Uppdatera README för slutprodukten och skapa TEST_REPORT.md samt evidence/ med körningar, upplösningar, jämförelsebilder och versionsuppgifter. Markera varje prov som godkänt, underkänt eller ej kört. Fixa egna fel och upprepa berörda prov. Vid ett verkligt miljöhinder, slutför oberoende arbete, kör bästa likvärdiga kontroll och beskriv exakt vad som återstår. Påstå aldrig att en fysisk telefon eller container har testats utan att det skett.

Avsluta på svenska med lokal adress, verifierad LAN-adress om tillgänglig, kort spelinstruktion, testresultat och kvarstående begränsningar. Beskriv hur ett andra spel går med. Inga extra handgrepp ska behövas efter normal Compose-start.
