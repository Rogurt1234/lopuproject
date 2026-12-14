# Hommik

Hommik on eestikeelne veebitöölaud ja Raspberry Pi seinaekraan. Ühelt lehelt näeb uudiseid, ilma, tänast elektri lõpphinda, jälgimisnimekirja, valitud peatuste väljumisi ja oma kalendrit.

## Käivitamine

1. Paigalda [Node.js 24 LTS](https://nodejs.org/en/download). Elektrihinna prognoosi jaoks paigalda ka [Python 3.12 või uuem](https://www.python.org/downloads/).
2. Windowsis tee failil **Käivita Hommik.bat** topeltklõps. macOS-is ava **start.command**. Esimesel käivitusel on pakettide ja andmete laadimiseks vaja internetti.
3. Kui brauser avaneb, loo oma konto ning vali vajalikud moodulid. Käivitusaken näitab veebilehe ja Prisma Studio aadresse.
4. Peatamiseks ava **Peata Hommik.bat** või vajuta käivitusaknas **Ctrl+C**.

Hommik kasutab kohalikku PostgreSQL-i või käivitab manustatud PostgreSQL-i. Uudiste ja tänaste elektrihindade laadimist oodatakse kuni 90 sekundit. Seejärel jätkub laadimine taustal. Kui andmeallikas ei vasta, näeb salvestatud andmeid koos ajaga või teadet andmete puudumise kohta. Prognoos ilmub pärast mudeli valmimist.

Soovi korral seadista SMTP ja muud teenused failis **backend/.env**, kasutades **backend/.env.example** välju. Ilma SMTP-ta saab kontot kohe kasutada. Haldusõigus eeldab kinnitatud e-posti ja kirjet väljal **ADMIN_EMAILS**. Windowsis asuvad manustatud andmebaas ja käivituslogi kaustas **%LOCALAPPDATA%/Hommik**.

## Kooli viis nõuet

| Nõue | Kuidas Hommik selle täidab |
| --- | --- |
| Läbimõeldud sisu ja kujundus | Eestikeelsed vaated näitavad andmete päritolu ja värskust ning annavad allika tõrkest teada. |
| Andmebaas | PostgreSQL-is on kontod, eelistused, uudised, hinnad ja ühistranspordi sõiduplaanid. Tabeleid saab vaadata Prisma Studios. |
| API | Express teenindab rakenduse /api/v1 päringuid. Andmed tulevad muu hulgas Eleringist, Open-Meteost ja Eesti ühistranspordiregistrist. |
| CSS-raamistik | Reacti veebivaadete paigutus ja kujundus kasutavad Tailwind CSS-i. |
| Kasulik ja uudne | Sama kasutaja saab veebis ja seinaekraanil vaadata oma hommikust teavet. Elektrivaates saab võrrelda börsihinda oma võrgupaketi ja maksudega arvutatud lõpphinnaga. |

## Ekraanipildid

![Hommiku veebitöölaud](docs/images/dashboard.webp)

![Elektrihind ja tariifid](docs/images/electricity.webp)

![Balti jaama peatus ja järgmised väljumised](docs/images/stops.webp)

## Seinaekraan

**/ekraan** avab seinaekraani vaate. Raspberry Pi paigalduseks koosta esikülg käsuga **npm --prefix frontend run build**, seejärel koosta seadme pakett käsuga **npm --prefix device run bundle**. Paigaldus ja sidumine on kirjeldatud [seinaekraani juhendis](device/QUICK-START.md).

[Andmeallikad ja litsentsid](DATA-SOURCES.md) · [Privaatsus](PRIVACY.md)

---

## English

Hommik is an Estonian personal dashboard and Raspberry Pi wall display. It combines news, local weather, the final electricity price, a market watchlist, stop departures and your calendar.

Install Node.js 24 LTS, then double-click **Käivita Hommik.bat** on Windows or open **start.command** on macOS. Install Python 3.12 or later to enable model training. The first launch needs internet access to install dependencies and retrieve data. Create an account and choose your dashboard modules when the browser opens. The launcher prints the Prisma Studio address for the local PostgreSQL database. Use **Peata Hommik.bat** or **Ctrl+C** in the launcher to stop.

The five school requirements are covered by deliberate Estonian copy and clear data status, PostgreSQL and Prisma persistence, an Express API that integrates external sources, Tailwind CSS, and a personalized morning view shared between a browser and a wall display. Electricity prices combine the exchange price, the selected network tariff and taxes.

The launcher waits up to 90 seconds for news and today’s electricity prices. Ingestion continues in the background. An account works without SMTP, with an unconfirmed email banner. Configure optional providers in **backend/.env**. See [data sources and licences](DATA-SOURCES.md) and [privacy](PRIVACY.md).
