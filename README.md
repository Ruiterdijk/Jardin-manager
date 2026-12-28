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

## Online owner pilot (0.7)

The app now requires the verified Google identity with the supplied administrator UID. It reads/writes Firestore only after authentication. `firestore.rules` must be published in project `jardin-manager-f9449` before the online pilot works. Do not enable test mode. No sample data are imported. The app uses an in-memory snapshot and transaction revision to reject conflicting edits from multiple tabs/devices; changes are confirmed only after server commit. No client-side permanent storage. The print layout remains the one-page portrait design.

The rules deliberately authorize only Rik, prevent public listing and other-account access, limit schemas and validate updates, deny physical deletion, and require a revision increment on writes. They do not enforce total guest capacity independently of the trusted administrator client; this prototype uses the app's capacity check and transaction revision. History records are append-only but are client-created, not a server audit guarantee. Before permitting employees, verify the rules in the Firebase console and emulator/Rules Playground with unauthenticated and unauthorized requests, and test two-device concurrent edits. Use fictitious names only until those tests pass. The hosted Site remains owner-only at the platform layer. Backups are downloads; no automated backup is enabled.
