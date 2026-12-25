# Arkitektur och drift

## Körbar bas

Node 24, Vite 8.4.6, TypeScript 5.9.3, Three.js 0.180.0, @dimforge/rapier3d-compat 0.21.0 och ws 8.23.4 är låsta i package-lock.json. WebGL 2, Pointer Events och Web Audio finns i webbläsaren. HTML och CSS räcker för dessa menyer. Kör npm ci. Använd samma port och origin för statiska filer, hälsa och WebSocket. Utvecklingsservern i Vite serverar i nuläget enbart klienten. Använd npm run build följt av npm start för hela produkten.

index.html, src/style.css och src/prototype.js är en redigerbar variant av preview.html. src/main.ts testar grafikstödet och laddar den. Flytta logik stegvis från JavaScript. Nuvarande checkJs är avstängt för prototypen. Slutleveransen ska ha strikt typkontroll för all ny spel- och nätverkslogik. Ta bort oanvänd prototypkod från produktionsbygget. Behåll preview.html utanför dist.

## Modulgränser

| Plats | Ansvar |
|---|---|
| src/main.ts, src/ui | Livscykel, DOM, tillståndsväxling, fokus, svenska fel |
| src/game | Regler, prestandavärden, bonus, checkpoint, tid och resultat. Testbart utan GPU |
| src/physics | Rapier-initiering, kaross, hjul, ramp, skada och markkontakt |
| src/render | Bygg modell, bana, shader, kamera och effekter. Läs fysik, skriv aldrig över den |
| src/input, src/audio | Gemensamma kommandon från alla pekare och tangentbord. Ljudbuss och begränsning av samtidiga röster |
| src/storage, src/net | Lokal validering och migrering. WebSocket-klient med återsynkning |
| content | Samma ban- och deldata på server och klient. Ingen duplicerad hårdkodning |
| server/index.mjs, server/rooms.mjs | Befintlig HTTP-server kompletterad med rumsregister, klocka, meddelandevalidering och resultat |
| public, tests, scripts | Lokala filer med licenser, regressionsprov och reproducerbara verktyg |

Använd en scen och en renderer per klient. Dela geometri och material där möjligt. Den befintliga modellens nos är −X. Lägg den i en grupp roterad −π/2 kring Y så att fysikens nos är −Z. Hjul, fästen, markkontakt, dekaler och spår ska använda samma transformation. Använd inte dubbla rotationer när bilen svänger.

## Simulering

Anropa och invänta RAPIER.init() en gång. Hjulens axelindex är 0, uppaxel 1 och färdaxel 2. Verifiera kraftens tecken mot −Z med ett rörelsetest. Utgå från tests/base.test.mjs för den installerade versionens API. Använd ett chassi med sammansatta massor. Fördela hjulens massa vid naven när hjulen är strålar. Undvik att räkna samma vikt två gånger. Ställ in fjädring per hjul. Separera körbar väg, räcken, lådor, sensorer och dekor med kollisionsgrupper.

Ordning per steg är sampla kommandon, beräkna motor och styrning, applicera krafter vid fästen, uppdatera fordonskontroll, stega världen, bearbeta kontakt och svepta portpassager, skapa en ögonblicksbild. Använd CCD för snabb kaross. Kör fast steg med ackumulator, interpolera de två senaste lägena i requestAnimationFrame och begränsa upphämtning till sex steg. Nollställ ackumulator vid paus. Tidtagning ska utgå från monoton aktiv tid så att tappade bildrutor inte förbättrar rekord.

Sammanfoga statiska mesh per bansektion eller använd instanser. Återanvänd partiklar. Klipp bort fjärran segment, inaktivera skuggor och sänk pixelkvot före geometri på svaga enheter. Börja med högst 1,65 i pixelkvot och cirka 2,35 miljoner renderade pixlar som i prototypen. Försvagning får aldrig ta bort banmarkörer. Frigör buffertar och ljudnoder vid byte av värld, undvik dubbla loopar och peklyssnare. Rendera stillastående garage på begäran eller i lägre takt. Ladda endast aktuell värld.

## Profil och tävlingsdata

En liten JSON-profil per origin i localStorage, nyckel gg.profile.v1. Id:n från content är kontraktet. Förslag till typform

```ts
type Build = {
  name: string
  chassis: string
  wheels: string
  engine: string
  booster: string
  wing: string
  paint: 0|1|2|3|4
  mount: 'low'|'high'
  extra: null|{id: 'trim'|'cell'|'shield', end:'front'|'rear'}
  decal: string
  rim: string
}
type Result = {
  runId: string
  trackId: string
  build: Build
  timeMs: number
  penaltyMs: number
  gems: number
  clean: number
  medal: 'gold'|'silver'|'bronze'|null
  endedAt: number
}
type Profile = {
  version: 1
  active: 0|1|2
  slots: [Build, Build|null, Build|null]
  total: number
  finished: string[]
  secrets: string[]
  missions: string[]
  best: Record<string,Result[]>
  last: Record<string,Result>
  lastAwarded: string|null
  sound: boolean
  reducedMotion: boolean
}
```

Härled upplåsningar från total, finished, secrets och missions. Slot 0 initieras med standardbil. Välj endast en fylld plats. Begränsa namn till 18 tecken. Lagra tid inklusive straff, penaltyMs särredovisar delmängden. Försöket håller tagna kristall-id, förstörda lådor, senaste port, tid, luftstatus och runId i minnet. Avsluta varje runId en gång och skriv hela profilen med ett anrop. Undvik dubbel belöning vid upprepade målhändelser. Hantera samtidiga flikar med storage-händelser och läs aktuell profil före skrivning. Skadade fält återgår till säkra värden. Vid nekad lagring, fortsätt i minnet och visa att data bara gäller denna flik.

Migrera en gång från gg-demo-2 om den finns på samma origin. Validera fem index 0–2 och lack 0–4. Överför bygge och icke-negativt heltal för saldot. Märk tidigare rekord som prototyptid och håll det separat från nya tider. Fil-URL, localhost och LAN-IP kan ha olika lagring. Ingen kontosynkning krävs.

## Familjerace

Anslut till /ws på befintlig HTTP-server med ws och webbläsarens inbyggda WebSocket. Bygg URL från location.host och protokollet. Ingen localhost-konstant i klienten. Ett rum finns i minnet. Generera unik sexsiffrig sträng inklusive inledande nollor, slumpmässigt sessionsbevis och spelar-id på servern. Använd serverns node:crypto. LAN över HTTP ska fungera utan krav på säkra webbläsarkontexter. Skicka beviset endast till ägaren och spara det tillfälligt i sessionStorage. Rensa vid utträde.

JSON-meddelanden har v=1, type, seq, payload och efter anslutning roomId och raceId när ett lopp pågår. Klienten får aldrig välja en annan avsändares id. Exempel

```json
{"v":1,"type":"join","seq":1,"payload":{"code":"034598","name":"Nova"}}
```

| Riktning | Typ och nyttolast |
|---|---|
| Klient till server | create(name,trackId,build), join(code,name,build valfritt), ready(value,build), start(), loaded(), leave(), rematch(), resume(token), ping(clientTime) |
| Server till klient | welcome(playerId,token,roomId), lobby(hostId,trackId,players,state), prepare(raceId,trackId,builds), countdown(startAt), pong(clientTime,serverTime) |
| Under lopp | Klient skickar pose(s,position[3],quaternion[4],velocity[3],boost), event(kind,id) för port, kristall, återställning och mål. Server svarar med snapshot(serverTime,players), finished(results), error(code,retryable). |

Nyttolast är alltid objekt med angivna fältnamn. Standardbil vid utelämnat bygge. Kontrollera origin mot värdens origin, typ, protokollversion, id-listor, giltiga ändliga tal, storlek högst 8 KiB och högst 40 meddelanden/s per klient. Begränsa till 12 samtidiga rum och fyra förare per rum. Hantera dubbletter utan sidoeffekter. Visa namn med textContent. Rumsfel ska ha kort svensk förklaring.

Servern äger lobby, start, ordning på portar, straff, måltid och placering. Klienterna simulerar sina egna bilar. Validera rörelse mot maxfart med fördröjningsmarginal, närhet till portar, unika insamlingar och särskild tillåten respawn. Detta är familjespel på betrott LAN. Ingen global ranking. Mät klockskillnad via tre pingrundor. Sätt startAt tre sekunder framåt när alla är laddade. Avbryt laddningen till lobby efter 20 s med tydlig orsak. Skicka lägen 15 gånger/s, interpolera andra bilar cirka 100 ms bakåt och begränsa extrapolering till 200 ms. Hoppa över gamla snapshots vid kö. Heartbeat var tredje sekund. Vid bortfall gäller 10 s återanslutning enligt SPEC. Återskapa senaste godkända läge, behåll tid och förbrukade objekt. Städa timers, rum och anslutningar vid processavslut.

## Produktion

En Node-process i en container. Dockerfile bygger dist i ett första steg, verifierar och tar bort utvecklingsberoenden. Slutsteget kör som node, serverar enbart dist samt /healthz och ska hantera /ws på samma port. Kopiera nya servermoduler i server/ och data i content/. Om serverkod kompileras, anpassa COPY och startfil i samma ändring. Testa både kall- och omstart. Inga volymer behövs för sparfilerna. Serveromstart avslutar pågående rum och bevarar lokala soloprofiler.

## Officiella referenser

- [Three.js och mobil upplösning](https://threejs.org/manual/pages/responsive.html) och [instanser](https://threejs.org/docs/pages/InstancedMesh.html)
- [Rapier i JavaScript](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) och [fordonskontroll](https://rapier.rs/javascript3d/classes/DynamicRayCastVehicleController.html)
- [Vite för produktion](https://vite.dev/guide/build) och [Docker Compose-tjänster](https://docs.docker.com/reference/compose-file/services/)
- [WebSocket med ws](https://github.com/websockets/ws), [flera pekare](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Multi-touch_interaction) och [Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)

## Som byggt (1.0.0)

Prototypen `src/prototype.js` är borttagen. Regler och innehåll ligger i `src/game/`, fysiken i `src/physics/sim.ts`, Three.js-scenen i `src/render/`, gränssnittet i `src/ui/`, indata, ljud och nät i `src/input/`, `src/audio/` och `src/net/`. Servern är `server/index.mjs` (statiska filer och `/healthz`) med rumslogiken i `server/rooms.ts` på samma port.
