# Jardín Manager

Intern reserveringsboek voor El Jardín de Amor Bonaire. Deze repository bevat de **proefversie**, een statische webapp in `dist/` (HTML, CSS en JavaScript).

## Lokaal bekijken

Open `dist/index.html` in een browser. Gebruik uitsluitend fictieve reserveringen. De app gebruikt browseropslag, geen gedeelde database.

## Gedrag

- Dagboek, agenda, zoekfilters, wijzigingshistorie en handmatige registratie van alle reserveringskanalen.
- Standaard reserveringen op hele en halve uren van 17:30 tot 20:30, met afwijkende openingstijden, sluitingsdagen en daglimieten.
- Staand A4 per dag: 17:30–18:30 links, 19:00–20:30 rechts. Drukke dagen maken de regels kleiner; lange notities staan volledig in het grootboek.
- CSV-export en lokale JSON-back-up via Instellingen.

## Voor productie (niet actief)

Een afzonderlijk Firebase-project voor Jardín Manager, met Authentication, Cloud Firestore, expliciete toegangsrechten per medewerker en geteste Security Rules. Gebruik geen echte gastgegevens totdat accounts, rollen, gezamenlijke opslag, logging, back-up en privacy zijn gecontroleerd. De huidige testprofielen zijn geen beveiligde personeelsaccounts. Geen Firebase- of GitHub-credentials in de broncode opslaan.

## Firebase-inlogtest (fase 0.6)

De webapp is geregistreerd onder project `jardin-manager-f9449`. Het publieke Firebase Web SDK-configuratieobject staat in `dist/firebase-config.js`. Analytics wordt niet geladen.

In de privé-proefsite staat **Personeelslogin**. Activeer Google als provider in Firebase Authentication en voeg het exacte website-domein toe aan Authorized domains. De knop test alleen de Google-identiteit van de beoogde beheerder. De app geeft daarmee nog geen echte database- of beheerdersrechten: de Firestore-inrichting en beveiligingsregels moeten eerst worden opgezet en gecontroleerd.

De demoreserveringen blijven lokaal, apart van Firebase. Er vindt geen automatische migratie van demo-inhoud plaats.
