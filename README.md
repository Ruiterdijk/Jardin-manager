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

## Staff pilot (0.8) — GitHub Pages

Former owner-only reservations remain intact. Publish the new `firestore.rules` in the Firebase console for the same `(default)` database before inviting anyone. In **Team & historie**, invite a colleague by entering their display name and exact Google email; their verified Google identity is matched to the lowercase email in the private `staff` collection. No automated email or new mailbox is created. Deactivate the entry to revoke access, reactivate to restore it. The staff role cannot create its own authorization, read the directory or audit log, change global/day settings, or access unspecified paths. The admin is still pinned to the original Firebase UID and a verified Google sign-in. Existing public Git history may contain the former administrator email; the new client and rules no longer require that email literal.

Mock tests `node tests/pilot.mjs` cover role-specific data fetch, user attribution, rejected employee settings changes, invite/duplicate/revoke/reactivate, a transaction conflict, and the fixed one-page print plan. These are not Firebase Security Rules emulator tests. The next live test must verify: (1) admin adds a test colleague; (2) colleague signs in and creates a fictitious reservation, admin sees it; (3) unauthenticated and unlisted accounts cannot read bookings; (4) employee cannot write settings/days or grant own privileges, list staff or read history; (5) disable colleague and verify they lose access including on refresh; (6) verify simultaneous changes and capacity. Use only fictitious data until reviewed. Rules validate schemas, actor identity and permission separation; capacity/duplicate business logic is still checked by the normal app plus revision conflict detection, not independently enforced against an intentionally modified authorized client. The append-only change log is not a trusted server-created audit trail. Staff may read operational reservation data needed for work; hiding export buttons is not a guarantee against copying data they have permission to view. No guest data should be committed to this public repository.

## Synchronisatie-update v0.8.2

Bij een opslagconflict blijft het geopende invoerformulier behouden; het grootboek wordt opnieuw ingelezen voordat de gebruiker opnieuw opslaat. Bij een intussen gewijzigde bestaande reservering wordt om bevestiging gevraagd. Uitgestelde online wijzigingen worden na het sluiten van het reserveringsvenster of afdrukvoorbeeld verwerkt. De test `node tests/sync-ui.mjs` controleert dit met een gesimuleerde UI en database. Live tests met twee echte Google-accounts blijven vereist. De Firebase-regels zijn niet gewijzigd.

## Foutcontrole v0.8.5

- Op een volle avond kan een gezelschap nu wel kleiner worden gemaakt (groter niet).
- Zoeken werkt zonder accenten ("jose" vindt "José").
- Staat de app op een telefoon nog open van de vorige dag, dan springt "vandaag" mee.
- De melding over afwijkende tijden noemt niet langer "vandaag" bij een andere datum.
- Valt de verbinding weg tijdens het ophalen van nieuwe wijzigingen, dan blijft een half ingevulde reservering staan en probeert de app het opnieuw. Ingetrokken toegang vergrendelt de app nog wel.

Test: `node tests/checks.mjs`.

## Gelijktijdig opslaan v0.8.4

Slaan twee apparaten op precies hetzelfde moment op, dan weigeren de Firestore-regels de tweede. De app herkent dat nu als conflict: het formulier blijft open, de invoer blijft staan en opnieuw opslaan werkt. Een echte weigering, zoals ingetrokken toegang, vergrendelt de app nog steeds. `node tests/pilot.mjs` controleert beide gevallen.

## Afdrukken en PDF v0.8.3

Het afdrukvoorbeeld heeft nu twee acties: **Afdrukken** en **PDF delen** (iPhone, iPad en Android) of **PDF downloaden** (computer). De PDF wordt op het apparaat zelf gemaakt uit hetzelfde voorbeeld; er gaat niets naar een externe dienst. Op iPhone en iPad gebruikt Afdrukken de printopdracht van Safari in plaats van `window.print()`, omdat oudere WebKit-versies `window.print()` uitstellen zolang een verbinding openstaat, zoals die met Firestore. Lange bijzonderheden staan volledig onder de reservering. Past dat niet op één A4, dan staat er zichtbaar MEER IN APP en toont het voorbeeld een waarschuwing.

Test met fictieve gegevens (vereist Playwright): `node tests/print.mjs [map voor voorbeeld-PDF's]`. De printopdracht en het deelvenster zijn daarin nagebootst; een echte iPhone en printer blijven nodig om die te bevestigen.
