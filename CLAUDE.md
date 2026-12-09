# Firesafe Ordreseddel - Instruksjoner for Claude

## Prosjektoversikt
Dette er en PWA (Progressive Web App) for å lage og administrere ordresedler for Firesafe AS. Appen bruker Firebase for synkronisering mellom enheter.

## **GRUNNPRINSIPP: Atferds-endringer gjelder HELE nettsiden**

Når vi blir enige om hvordan en interaksjon skal oppføre seg — **tastatur (åpen/lukket), scroll-for-å-lukke, tapp-utenfor-for-å-lukke, popup-låsing av bakgrunn, fokus-håndtering, modal-oppførsel, layout under tastatur**, eller en hvilken som helst annen «slik fungerer appen»-regel — gjelder den oppførselen **konsekvent overalt** i appen. Ikke bare i konteksten vi tilfeldigvis snakket om.

**Dette betyr konkret:**
- Implementer atferden generisk (gate på *typen* situasjon, ikke spesifikke view-IDs/komponenter med mindre det er en bevisst, dokumentert begrensning).
- Når du legger til en ny gate eller et nytt unntak, beskriv hvorfor i kommentaren — ellers er det halvveis arbeid.
- Når brukeren beskriver et problem i én del av siden, anta at oppførselen som forventes (eller det de er enige om) skal være lik i alle andre deler som har samme situasjon (samme type input/scroll/popup/layout).
- Når du foreslår en fiks: nevn eksplisitt hvor ellers i appen samme oppførsel gjelder, og bekreft at fiksen dekker dem alle.
- Brukeren skal IKKE måtte be deg om å «utvide» en oppførsel til andre views/popuper/modaler — det er underforstått at den gjelder hele appen fra start.

**Eksempler på regler som gjelder site-wide (ikke bare ett view):**
- Scroll-for-å-lukke-tastatur → enhver scroll med åpent tastatur i hele appen.
- Tapp-utenfor-input-for-å-lukke-tastatur → enhver tapp på ikke-input i hele appen.
- Popup-bakgrunn er låst → enhver popup overalt, ikke bare den vi nettopp så på.
- Tastaturet skal aldri dekke fokusert input → gjelder skjemaer, popuper, modaler, picker-overlays — alle steder.
- `body.kbd-editing`-styrt static-layout → alle form-views, ikke bare ett.

**Hvis du i unntakstilfelle MÅ scope smalt** (fordi en spesifikk komponent har genuint annerledes oppførsel): dokumenter det i koden OG nevn det eksplisitt i svaret ditt, slik at brukeren kan godkjenne unntaket. Aldri scope smalt uten å si fra.

## **KONSISTENS: Diff BEGGE implementasjonene i koden før du endrer**

Når brukeren ber om at noe skal være **konsistent / likt** mellom to steder (f.eks. ordreseddel-lista vs. servicebil-lista, to kort, to popuper), er det IKKE nok å matche ett og ett attributt eller gjette ut fra et skjermbilde. Da bommer du på detaljene (mellomrom, separatorer, marginer, vekt, størrelse) og brukeren må rapportere samme problem flere ganger.

**Fremgangsmåte (obligatorisk ved konsistens-krav):**
1. **Finn og les den FAKTISKE koden** som bygger begge variantene — både HTML/JS-markup (hvordan strengen settes sammen, inkl. mellomrom rundt separatorer) OG CSS-en som treffer dem (grep etter klassene, sjekk base-regler + eventuelle scoped overrides).
2. **Sammenlign dem side ved side** og finn ALLE forskjellene (ikke bare den ene du la merke til): markup, separator-tegn, mellomrom, font-størrelse/-vekt/-farge, marginer/padding, gap.
3. **Gjør dem identiske** (helst ved å dele samme markup/CSS), og **bekreft i svaret** at du har sammenlignet kilde + CSS på begge sider og at de nå er like.

Ikke si «jeg tar det med videre» — det betyr ingenting. Verifiser i koden hver gang.

## VIKTIG: Firebase-kode som IKKE skal endres

### I `script.js` - Ikke endre disse delene:

1. **Firebase-konfigurasjon (linje 8-15):**
```javascript
const firebaseConfig = {
    apiKey: "...",
    authDomain: "...",
    projectId: "...",
    // etc.
};
```

2. **Firebase-initialisering (linje 17-25):**
```javascript
let db = null;
let auth = null;
let currentUser = null;
firebase.initializeApp(firebaseConfig);
db = firebase.firestore();
auth = firebase.auth();
```

3. **Auth-funksjoner:**
- `updateLoginButton()`
- `handleAuth()`
- `getSavedForms()`
- `getArchivedForms()`
- Auth state listener (`auth.onAuthStateChanged`)

### I `index.html` - Ikke endre disse linjene:

```html
<script src="https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.7.0/firebase-auth-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore-compat.js"></script>
```

Og innloggingsknappen:
```html
<button class="btn-login" id="btn-login" onclick="handleAuth()">Logg inn</button>
```

## Når brukeren ber om endringer

- Hvis brukeren sier "ikke endre Firebase-koden" - hold deg unna alt over
- Ved tvil, spør brukeren før du endrer noe Firebase-relatert
- Endringer i HTML/CSS/design er alltid trygt
- Nye funksjoner kan legges til uten å røre Firebase-koden

## **KRITISK: All ny brukerdata MÅ synces til Firebase**

Appen brukes på flere enheter (PC, mobil, nettbrett) av samme bruker. **Alt som lagres lokalt MÅ også lagres til Firebase** — ellers ser brukeren forskjellige data på forskjellige enheter, noe som er en kritisk bug.

### Krav for ALLE nye lagringsoperasjoner

Når du implementerer en ny funksjon som lagrer data (skjemaer, innstillinger, lister, preferanser), må du **alltid**:

1. **Skrive til localStorage** (cache for offline-bruk)
2. **Skrive til Firestore** (`db.collection('users').doc(currentUser.uid).collection(...)`)
3. **Hente fra Firestore ved innlogging** — legg til i `auth.onAuthStateChanged`-flyten i `script.js`
4. **Refreshe fra Firestore når brukeren åpner listen** (cache-first, deretter background refresh — se `loadServiceTab()` som mønster)
5. **Slette fra localStorage ved bruker-bytte** — legg nøkkelen til opprydningslisten i `auth.onAuthStateChanged`
6. **Slette fra Firestore ved sletting** — ikke bare lokalt

### Mønster å følge (se `saveServiceForm`/`loadServiceTab` som referanse)

**Save (script-ui.js):**
```javascript
safeSetItem(STORAGE_KEY, JSON.stringify(data));  // 1. Lokalt
if (currentUser && db) {                           // 2. Firebase
    _pendingFirestoreOps = _pendingFirestoreOps.then(function() {
        return db.collection('users').doc(currentUser.uid).collection('myCollection').doc(id).set(data);
    }).catch(function(e) { console.error('Save error:', e); });
}
```

**Fetch-funksjon (script.js):**
```javascript
async function getMyData(lastDoc) {
    if (currentUser && db) {
        try {
            var snapshot = await db.collection('users').doc(currentUser.uid).collection('myCollection')
                .orderBy('savedAt', 'desc').limit(50).get();
            return { items: snapshot.docs.map(function(d) { return Object.assign({ id: d.id }, d.data()); }) };
        } catch(e) { console.error('getMyData error:', e); }
    }
    return { items: safeParseJSON(STORAGE_KEY, []) };
}
```

**Innstillinger (settings-dokumenter):** bruk hjelperen `_syncKappeSetting` (eller lignende mønster) som skriver til både localStorage og Firebase i én operasjon.

### Sjekkliste før du committer en ny lagringsfunksjon

- [ ] Lagrer til Firebase i save-funksjonen
- [ ] Sletter fra Firebase i delete-funksjonen
- [ ] Henter fra Firebase ved innlogging (`auth.onAuthStateChanged`)
- [ ] Refresher fra Firebase når listen åpnes
- [ ] Inkludert i opprydning ved bruker-bytte
- [ ] Testet ved å lagre på én enhet og åpne på en annen

**Det er ikke akseptabelt å implementere ny brukerdata uten Firebase-sync.** Hvis du er i tvil om data tilhører "brukerdata" (synces) eller "midlertidig state" (kun lokal): synces det.

## **KRITISK: Ingenting skal mangle etter oppdatering (refresh)**

Bruker 18-11-2026: «ting skal ikke mangle etter refresh … dette gjelder alt på nettsiden». Ved oppdatering tegnes siden med en gang fra lokal cache, FØR Firebase-innloggingen er klar (`currentUser` er null de første ~1–2 s). Derfor:
- **`!currentUser` betyr «ikke klar ennå», ALDRI «lokal test»/«tom».** Lokal test = `currentUser.uid === 'dev-local'`. Vis cachen (eller «Henter …»), aldri «tom»/«finnes ikke» før data faktisk er hentet.
- **`refreshActiveView()` (script-ui.js) laster den ÅPNE siden på nytt** når innloggingen er klar — kalles fra `_accEnforce` (første gang tilgang/firma er kjent) og etter full synk i `auth.onAuthStateChanged`. **Ny side/view med Firestore-data → legg til en gren der** (gate på view-ID).
- **Første bilde ved oppdatering = aldri det tomme HTML-skallet** (06-12-2026, bruker: «jeg oppdaterer og prosjekt viser orange farger, og sier "velg prosjekt" og så går det tilbake til riktig … gjør dette grundig»). Oppstartsskriptet i index.html («Instant view routing») viser siden før appens skript er lastet; HTML-en er da tom (skjema uten data, lista med feil tittel, Meny uten profil). Derfor `html.app-booting` → `.view.active { visibility:hidden }` (grå side + verktøylinja, som Timebok/Dokumenter) til DOMContentLoaded-gjenopprettingen er ferdig (fjernes i setTimeout 0 etter DOMContentLoaded, 4 s reserve). Hjem og innlogging er riktige fra HTML-en og vises med en gang. Ny side som tegnes av JS → trenger ingenting (dekket); ny side som er RIKTIG fra HTML-en og skal vises straks → legg view-ID-en i unntaket i oppstartsskriptet. Test: forsink script.js/script-ui.js i nettleser-testen og ta bilde før/etter (scratch `firstpaint.js`/`bootframes.js`-mønster). Navn fra Google/Microsoft huskes (`firesafe_auth_name`, knyttet til e-posten) så Meny-profilen ikke viser e-posten først.
- Adresser som peker på én ting (mappe, fil, sjekkliste) åpnet før data er hentet: husk adressen og åpne den når data kommer (mønster: `_docsPendingHash`, `_sjPendingOpenId`) — ikke fall tilbake til roten.

## **KRITISK: Tilbakeknappen tar deg ALLTID dit du var**

Bruker (01-11-2026 og igjen 26-11-2026): «hvor mange ganger skal jeg si at en tilbakeknapp skal ta deg tilbake til siden du kom fra?» Tilbake = **forrige sted du faktisk var**, som tilbake i en nettleser — aldri en fast «forelder», aldri en liste du ikke kom fra. Gjelder appens tilbakeknapp OG telefonens/nettleserens tilbake, i hele appen.

- **Ett system:** `_navStack` i script-ui.js (rett over `navigateBack`). Alle steds-bytter går via `showView`, `showSettingsPage`/`showSettingsMenu` eller hash, som melder `_navNote()`. `navigateBack`/`settingsBack` prøver `_navBack()` først; den gamle faste logikken er bare reserve når stabelen er tom. Lag aldri en egen tilbake-logikk for én side.
- **Et sted = adresse + HVILKET dokument.** Skjemaene har én adresse pr. type (`#skjema`, `#service`, `#kappe`, `#kvittering`), så et lagret skjema huskes som `<type>:<nr/id>` (`_navCaptureForm`). Åpnes et ANNET skjema mens et av samme type er åpent (f.eks. en ordreseddel fra «Ført uke»), er adressen uendret — `load*FormDirect` er derfor pakket inn (blokken «Annet skjema i SAMME visning») så skjemaet du forlot legges på stabelen og det legges et steg i nettleser-historikken. Feilen 26-11-2026 var nettopp dette: byttet ble ikke et steg, og tilbake hoppet til lista.
- **Åpnet fra et VINDU (popup) = vinduet var stedet.** Åpner en rad i et vindu noe annet (f.eks. en ordreseddel fra «Ført uke»), skal tilbake vise siden bak OG åpne vinduet igjen — ikke bare siden. Kall `_navOpenedFromPopup('<nøkkel>')` rett før åpningen og registrer åpne-funksjonen i `_NAV_REOPEN` (script-ui.js). Lukk vinduet først når man faktisk går (Avbryt i ulagret-varselet = bli i vinduet). Rettet 26-11-2026 etter at tilbake landet på ordreseddelen uten vinduet.
- **Ny side, ny visning eller ny måte å åpne noe på** (lenke, rad i en oversikt, knapp i et vindu): sjekk at du kan gå tilbake til der du trykket. Åpner den noe i samme visning med samme adresse, må den gå via en innpakket `load*Direct` eller selv kalle `_navStashForm` + `_navForceStep`/`_navNote` (se blokken). Legg nye steder til i `_navOpenFn`.
- **Testflyt før du sier ferdig:** gå A → B → (C) via den nye veien, trykk appens tilbake hele veien, og gjør det samme med telefonens tilbake. Hvert trykk skal lande på forrige sted — med det vinduet som var åpent, åpent igjen.
- Bare et nytt skjema som aldri ble lagret (forkastet) kan ikke åpnes igjen — det steget hoppes over. Ingen andre unntak uten å spørre brukeren.
- **Et åpent VINDU er det siste stedet: tilbake LUKKER det øverste vinduet** og siden bak blir stående (04-12-2026, bruker: «sveiper jeg tilbake ender jeg på ordresedler. hvorfor?» — siden bak byttet mens vinduet ble stående åpent, så neste sveip gikk videre). Blokken «TILBAKE LUKKER VINDUET ØVERST» (script-ui.js, kalt fra `_popupStackSync`): første vindu som åpnes legger ett steg i historikken (samme adresse, `state._popupLayer`); tilbake lukker det øverste vinduet som et trykk på den mørke kanten (vinduets egen handler, med ulagret-varsel o.l.); vindu i vindu = ett trykk pr. vindu. Lukkes vinduet med knapp, fjernes steget stille. Gjelder alle `.spec-popup-backdrop`, `.confirm-modal`, `.fakturaadresse-popup-backdrop`, `.picker-overlay` — ny popup er dekket uten ekstra kode. `history.pushState` (innpakket) tar aldri med vindus-merket når andre legger til steg.
- **Skriv aldri om historikk-steget du kom fra** (`history.replaceState(…, pathname)`): `closeModal` gjorde lista om til Hjem → telefonens tilbake fra en ordreseddel gikk til Hjem, mens appens pil (stabelen) virket (rettet 04-12-2026). Test alltid med telefonens tilbake (`page.goBack()` i nettleser-testen), ikke bare appens pil.

## VIKTIG: Montørforslag og «Til godkjenning» skal alltid stemme

Felles registre (prosjekter, materialer, isolasjon, festemidler, personer) eies av admin. Når en **montør** legger til noe nytt, blir det montørens eget (brukes med en gang) **og** sendes som forslag til admin (`firms/{firma}/projectSuggestions`, felt `kind`). Admin godkjenner/retter/slår sammen/avviser i **Admin › Til godkjenning**, og fanen **«Hva sendes hit»** viser reglene for admin.

**Gjeldende regler:**
- **Sendes til godkjenning:** prosjekter, materialer (også nye enheter), isolasjonsprodukter, festemiddelprodukter, montører («Annen montør» i Arbeidstid).
- **Isolasjon: ÉN FELLES PLATELISTE, standard pr. produkt** (04-12-2026, bruker: «vi må legge til ny dimensjon i hvert produkt selv om mange kan bruke samme dimensjon … da vises det for alle disse produktene. vi kan sette standard for hvert produkt»): `catalog.isoPlates` = platene alle isolasjonsprodukter viser (Admin › Materialer › Isolasjon › «Plater (mm)», samme vindu som Tykkelser, flere på en gang «1200x1000 1000x600»); `product.plates[0]` = produktets standard (velges i produktvinduet, raden viser «Standard …»). `getKappePlatesForProduct` = standard + felles + produktets egne ekstra. Slettes standarden fra lista, blir lista sin første standard. Overgang én gang i admin-appen (`_kappeIsoPlatesMigrate`): lista = alle produktenes plater i dag.
- **Plate skrevet i isolasjonsvelgeren («Annen» → f.eks. 1000×600) lagres** (bruker 29-11-2026): admin → den felles platelista (gjelder alle isolasjonsprodukter, standard uendret; `_setKappeProductPlates`); godkjent montørprodukt → platene i den felles lista, første = standard; montørens EGET produkt → på produktet + med i forslaget (`plates`, vises i godkjenningsvinduet); admins felles produkt → bare linjen. `_kappeRememberPlate` (script-ui.js). Velgeren åpnes med linjens plate valgt (`initialPlateByProduct`).
- **Festemidler: dimensjonene ligger på GRUPPEN** (04-12-2026, bruker: «for hvert produkt jeg legger til så må jeg lage en liste av dimensjoner. dette er ikke bra … gjør det i grupper … tenk det i fremtiden vil vi ha forskjellige skruer, skiver osv med forskjellige produkt merker»). `catalog.fastGroups = [{name, dims}]`, «Generelt» finnes alltid (først, kan ikke slettes/gis nytt navn) og er standard for nye produkter; hvert festemiddel har `product.group` og viser gruppens dimensjoner (`getKappeDimsForFastener`, `getKappeFastGroupOf`). Alt i Generelt = alle dimensjoner for alle produkter. I appen heter gruppene **«Type»** (Stift, Skive, Skrue …; produktene = merkene). Admin › Materialer › Festemidler = **SAMME OPPBYGNING SOM ISOLASJON** (05-12-2026, bruker: «jeg vil ha samme konsistens for festemidler. produkter på topp»): «Produkter» øverst (rad = navn + typen grått; trykk = navn + flytt til annen type), så «Typer» (rad = navn + dimensjonene; trykk = navn + dimensjoner, `openKappeFastGroupEditor`; søppelkasse unntatt Generelt) og «+ Ny type» under kortet (samme vindu tomt, `openKappeFastGroupNew`), og **«+ Nytt produkt» = knapp rett under produktlista** (09-12-2026; før åpent kort sist i fanen, 05-12-2026) som åpner produktvinduet tomt med Navn + Type (`openKappeProductNew`; typen blir stående til neste produkt). Isolasjon likt: Navn + Standard plate. Prøvd og forkastet 04-12: ett kort pr. type med produktene inni (ulik de andre fanene). Slettet gruppe → produktene til Generelt. Overgang (admin-appen, én gang, `_kappeFastDimsMigrate`): Generelt = den gamle felles lista; produkter med en annen egen liste får egen gruppe med produktets navn. Fri tekst (42 eller 8,0x110), **flere på en gang** i samme felt — redigereren (`_deRender`) viser dimensjonene som brikker med rød × i et grått felt, og feltet VOKSER med teksten (textarea, maks 5 linjer, `_popupRevealGrowing` holder bunnen over Lagre) med «Legg til» kant i kant med boksen (bruker 04-12-2026: «hvorfor ekspanderer ikke feltet … så smalt … ikke aligned?») (`_splitKappeDimensions`: mellomrom/linjeskift/semikolon, komma unntatt i dimensjoner med x; knappen viser «Legg til N» — gjelder også Isolasjon › Tykkelser; bruker 04-12-2026: «si at jeg skal legge til 10 dimensjoner … kan vi gjøre det bedre?»), «mm» bare bak rene tall, sortert på alle tallene (`_kappeDimCompare`). «Annen» dimensjon i velgeren: admin → på GRUPPEN; montørens EGET produkt → på produktet (`mine.dims`, ekstra til gruppens) + forslaget — admin velger gruppe i godkjenningsvinduet, og dimensjonene legges på gruppen; felles produkt → bare linjen. **Knappen sier hva som skjer** (bruker 04-12-2026: «skal jeg bruke «Bruk» for å registrere? litt forvirrende»): «+ Legg til …» / «Bruk …» med «bare denne linjen» grått under — samme regel som lagringen (`_kappeDimSaveTarget`); nytt produkt i produktkolonnen = «+ Legg til …», for montør med «sendes til godkjenning» grått under (05-12-2026). «Velg» tar med det som står i feltet. Nye dimensjoner får norsk komma (9.0x100 → 9,0x100).
- **Sendes IKKE:** tykkelser (isolasjon — gjelder bare den ene linjen, hurtigvalg, ikke register), ny plate eller dimensjon på et felles produkt (bare linjen), etasjer/valglister (montørens egne verdier gjelder bare skjemaet; bare admin legger inn i lista).
- **Montør og admin har tilgang til det SAMME i selve appen** — forskjellen er bare Innstillinger › Admin. Ingen velger/liste i skjemaene skal ha «bare admin kan legge til»: finnes ikke verdien, skal alle kunne skrive/legge til sin egen (gjelder skjemaet/linjen eller blir forslag etter reglene over). Grep etter `isAdmin` når du lager en ny velger.
- Ingen av/på-brytere: montøren skal aldri stå fast, og admin skal aldri ha egne ting hos montører som aldri blir sett.

**Når noe nytt skal kunne legges til av montør (eller reglene over endres), oppdater ALT dette i samme endring:**
- [ ] Innsending (eget + forslag) etter samme mønster som `_projSubmit` / `_matSubmit` / `_pplSubmit` (script-ui.js), med ny `kind`
- [ ] Montørens synk av admins avgjørelse (som `_matSync` / `_pplSync`)
- [ ] Innboksen: ny gruppe i `renderAdminInbox` + godkjenningsvindu med ALL informasjon (admin skal ikke måtte gå til en annen side etterpå)
- [ ] Tallet/banneret: `_sugBannerTexts` (Hjem-banner) teller den nye `kind`
- [ ] **Fanen «Hva sendes hit»: `_renderInboxRules` + `inbox_r_*`-tekstene i lang.js** — legg til/flytt linjen under «Sendes til godkjenning» eller «Sendes ikke»
- [ ] Denne seksjonen i CLAUDE.md
- [ ] Firestore-regler bare hvis ny samling (forslag bruker `projectSuggestions` — da trengs ingen nye regler)

## VIKTIG: Tastatur-håndtering på mobil/nettbrett

Appen brukes mye på mobil og nettbrett. Når brukeren tapper på et input-felt åpnes skjermtastaturet. **Test alltid både uten og med tastatur åpent** før du erklærer en UI-endring som ferdig.

### 0. GJELDENDE: ÉN TASTATURMÅLING SOM ALT FØLGER (06-12-2026)

Bruker 06-12-2026: «jeg vil ha dette feilfritt … slik at jeg ikke lenger trenger å tenke på tastatur problemer … vi skal åpne og lukke tastatur flere ganger i samme skjema».
- **Telefonene melder tastaturet på ULIKE måter — bruk ALLTID alle signalene.** Appen ber om `navigator.virtualKeyboard.overlaysContent` på sidene (av i vinduer, `_popupKbdActivate`). Der det virker, legger tastaturet seg over siden, og bare `boundingRect`/`geometrychange` ser det. På brukerens telefon (06-12-2026) virker det IKKE: `boundingRect` = 0, og visualViewport krymper i stedet. Første versjon av «én måling» brukte bare VK-rektangelet i overlay-modus → tastaturet ble aldri sett → Prosjektnavn lå bak tastaturet (bruker: «min første test, og du har allerede feilet»). `_kbdHeight()` = største av VK-rektangel (fysiske piksler regnes om), visualViewport-krymp og innerHeight-krymp. Ser ingen måling noen gang tastaturet, antas nedre 44 % (`_getKeyboardTop`) — BARE på telefon (`_kbdAssumeUnmeasured`, korteste skjermside < 600): nettbrett brukes ofte med fysisk tastatur, og da skal siden stå i ro. Flytende tastatur (VK-rektangel som ikke står nederst) flytter ingenting. Anta aldri hvilken vei telefonen melder det. **Gjelder ALLE enheter appen brukes på: telefon (stående + liggende), nettbrett (stående + liggende, også med fysisk tastatur), iPad, PC** — test alle, ikke bare brukerens telefon. Før 06-12 gjettet sidene tastaturet ut fra fokus. Kommentarene sa «viewport krymper ikke i PWA», men det var appens egen innstilling. Det ga tre feil:
  - tilbake-sveip (feltet beholder fokus) → verktøylinja ble borte, og et stort tomrom lå igjen mellom «Vis/Last ned/Del» og verktøylinja;
  - samme felt trykket igjen → siden ble ikke flyttet;
  - annet felt etter lukking → siden ble ikke flyttet.
- **`_kbdHeight()` / `_kbdVisibleBottom()` / `_getKeyboardTop()` (script-ui.js, blokken «TASTATUR — ÉN MÅLING»)** er den eneste målingen for sider (alle signalene, se over). Tastaturet regnes som oppe = målt OG tekstfelt i fokus (`updateKeyboardState`):
  - Blur → lukket med en gang.
  - Tastaturet skjult mens feltet har fokus → lukket etter 150 ms.
  - Fokus brukes bare som reserve før noen måling har sett tastaturet på enheten (`_kbdMeasured`).
- **`geometrychange` og `visualViewport.resize` kjører ALLTID `scheduleKeyboardTargetVisibilityCheck`.** Ellers blir det ingen flytting når tastaturet åpnes igjen uten ny fokus-hendelse.
- **Skjema-skriving (`body.kbd-editing` + `body.keyboard-focus` + `.toolbar--keyboard-form`) slås ALLTID av/på sammen** (`_typingClasses`), og bare fra `applyKeyboardLayout`:
  - på = tastaturet målt oppe + skjemafelt i fokus;
  - etter blur står den til tastaturet faktisk er nede.
  - Den skal aldri styres fra focusin/focusout. Før 06-12 fantes to klasser med hver sin styring → blink av skjematoppen på iPhone, og «første gang i økten» oppførte seg annerledes.
- **Feltet holdes synlig — én regel** (`ensureKeyboardTargetVisible`): siden flyttes bare når feltet ellers står nærmere enn `KBD_GAP + KBD_PEEK` (12 + 48 px) over tastaturet, og da står det nøyaktig der.
  - Gjelder alle sider: før var det 74–89 px i ordreseddelen og 4 px i Kappe/Sjekkliste, og Beskrivelse ble løftet 576 px.
  - Toppen av feltet havner aldri under headeren (56 px).
  - Et tekstområde som er høyere enn plassen → markøren følges. Markøren MÅLES med en usynlig kopi av feltet (`_effectiveCaretBottom`), så linjer som brytes av seg selv teller med (før ble bare linjeskift talt → trykk midt i lang tekst la markøren bak tastaturet). Test: `.claude/kbd-caret-audit.js`.
  - Når tastaturet åpnes, GLIR siden (0,26 s, `_kbdScrollBy`, avbrytes når fingeren rører skjermen). Nye linjer mens du skriver flyttes straks.
  - `_autoResizeMerknadAndScroll`/`_ensureTextareaBottomVisible` (script.js) ruller bare når tastaturet er nede (PC).
- **Tastaturet går ned → innholdet glir** (`_kbdGlideView`, translate 0,24 s) i stedet for å hoppe når luften under forsvinner. Gjelder ikke når et vindu er åpent.
- **Luft under et rulleområde fjernes når området ikke lenger går bak tastaturet ELLER ikke lenger er et rulleområde** (`_kbdSpacerRecheck`). Alt fjernes når tastaturet er nede.
- **Helskjerms-sider og -overlays krympes / får luft etter MÅLT tastaturhøyde** (ikke `vv.height`, som er full høyde når tastaturet legger seg over siden).
- **Test: `.claude/kbd-scroll-audit.js`** — runder med nytt trykk / tilbake-sveip / samme felt igjen / felt→felt / trykk utenfor / høyere tastatur, på alle skjemaer og Meny-sider. Kjør ALLE modusene — `vkbroken` (brukerens telefon: API finnes, men skjermen krymper), `vk` (tastaturet over siden), `vkdpr`, `vv` (iPhone), `none` (melder ingenting) — ved 354×790 og `W=320 H=568 KB=260`, PLUSS `DEV=phone` liggende (790×354 KB=200, 568×320 KB=190), `DEV=tablet` (768×1024 KB=400, 1024×768 KB=360, og `MODE=none KB=0` = fysisk tastatur), `DEV=ipad MODE=vv` (820×1180) og `DEV=pc MODE=none KB=0` — testen inkluderer «siden øverst, trykk hvert felt» og ✓-tasten (siden skal gli, aldri hoppe) — og få 0 funn før du sier ferdig på tastatur-endringer. De eldre testene (popup-audit, page-kbd, toolbar-kbd) emulerer en krympende visualViewport (= iPhone / Android i vinduer) og fjerner derfor `navigator.virtualKeyboard`.

### Arkitektur — to lag

**Lag 1: CSS-drevet via `body.kbd-editing` (+ `keyboard-focus`, alltid sammen) for skjema-views**

For form-views (`#view-form`, `#service-view`, `#kappe-view`, `#sjekkliste-view`) styres tastatur-respons i CSS. JS bare toggler klassene (se punkt 0). Når de er satt:
- Form-views: `position: static; overflow: visible; height: auto; min-height: calc(100dvh - 60px)`
- `.toolbar`: `position: static; box-shadow: none` (flyter naturlig på slutten av body)
- `.confirm-modal`: `padding-bottom: 0`
- `body`: `padding-bottom: 0`

Resultat for form-views: body flyter naturlig som ett dokument. Sticky-headers (`#form-header`, `#service-header`) holder seg på toppen via egen `position: sticky`. Toolbar havner på slutten av body's normale flow.

**Lag 2: JS-håndtering for elementer som ikke kan flyte naturlig**

- **Modal-views** (`#saved-modal`, `#template-modal`, `#settings-modal`):
  Beholder `position: fixed`. JS krymper til synlig viewport (`top: vv.offsetTop; height: vv.height; min-height: 0; bottom: auto`). Toolbar reparentes til AKTIV `.modal-body` (med `--inflow`-klasse) så den scroller med listeitems. Sticky-header forblir låst på toppen. En MutationObserver-vakt re-appender toolbar hvis innerHTML-replacements i listen ødelegger den.
- **Fullscreen-overlays** (`#picker-overlay`, `#unit-picker-overlay`, `#kappe-product-picker-overlay`, `#template-picker-overlay`): krympes til `top: vv.offsetTop` + `height: vv.height` så de ikke strekker seg bak tastaturet (browseren mister touch-events for området bak tastaturet ellers).
- **Popups** (`.confirm-modal-content`, `.spec-popup-sheet`, `.fakturaadresse-popup-sheet`, `.template-editor-content`): `_popupKbdSync` eier plasseringen. Telefon: ARK — bunnen rett på tastaturet (`bottom` = tastaturhøyden), piksel-cap `max-height = vv.height − 8`; dialoger/nettbrett/PC: flyttes bare opp hvis de ellers dekkes (se «Popup-størrelse» 0).

### Sentrale fakta

1. **Viewport-meta:** `index.html` bruker `interactive-widget=resizes-visual`:
   - **Layout viewport** (`window.innerHeight`) forblir full skjerm når tastatur åpnes
   - **Visual viewport** (`window.visualViewport.height`) krymper til området over tastaturet
   - `position: fixed`-element ankres mot **layout viewport** — så de dekker fortsatt hele skjermen, inkludert området bak tastaturet
   - Lag-1-løsningen (static via body.kbd-editing) sidesteps dette ved å gjøre views ikke-fixed

2. **CSS-prosenter er en felle:** `max-height: calc(100% - X)` på popup-content løses mot **layout viewport** (full skjerm), IKKE synlig område. En popup kan bli større enn synlig viewport selv med CSS max-height satt. Eneste robuste løsning for popups er **piksel-cap via JS** (`element.style.setProperty('max-height', px + 'px', 'important')`)

### Unified handler: `applyKeyboardLayout()` i `script-ui.js`

ÉN sentral funksjon eier all tastatur-respons. Hold det slik — ikke lag konkurrerende handlere.

**Hva den gjør (idempotent):**
1. Detekter keyboardOpen via `_kbdHeight()` (se punkt 0: største av VK-rektangel, `visualViewport`-krymp og `window.innerHeight` mot baseline). Fokus på text-input brukes bare som reserve før en måling har sett tastaturet på enheten.
2. State-memo via signatur av (keyboardOpen + keyboard-focus + activeView + aktive popups + aktive overlays). Skip apply hvis logisk state er uendret. URL-bar-bevegelse under scroll blir filtrert bort siden den ikke endrer logisk state — momentum-scroll forstyrres ikke
3. Toggle `body.keyboard-open` (tastaturet oppe) og skjema-skriving `body.kbd-editing` + `keyboard-focus` (Lag 1, `_typingClasses`)
4. Justere fullscreen-overlays + popup-content (Lag 2)

**Triggers (alle gjennom `requestAnimationFrame`-debouncing — maks 1 apply per frame):**
1. `navigator.virtualKeyboard` `geometrychange` + `visualViewport.resize` — tastatur åpnes/lukkes/endrer høyde, orienterings-endring (kjører også `scheduleKeyboardTargetVisibilityCheck`)
2. **Settle-timer (250ms etter siste resize)** — forced apply som bypasser state-memo, fanger final vv-verdier etter tastatur-animasjon eller URL-bar-settle
3. **`MutationObserver` på `document.body` (subtree)** — fanger BÅDE class-endringer på popup-backdrops OG dynamisk innsatte popups (childList). Filtrert til kun popup-backdrop-mutations for ytelse
4. **`ResizeObserver` per aktiv popup-content** — re-kalkulerer translate når content vokser/krymper (tekst-ekspansjon, dynamisk innhold). Bruker `forceNextApply`-flagg så content-vekst bypasser state-memo
5. `focusin`/`focusout` på document — **filtrert til kun text-inputs/textarea/contenteditable** så scroll-momentum ikke avbrytes når finger lander på checkbox/knapp under scroll
6. Initial kjøring ved DOMContentLoaded

**Bevisst IKKE lyttet til:** `visualViewport.scroll` — fyrer per frame når URL-baren beveger seg under scroll, ville avbryte momentum-scroll om vi reagerte. Final vv-verdier hentes via settle-timer i stedet.

### Når du legger til en ny popup eller modal

**Bruk én av eksisterende strukturer:**
- Backdrop `.confirm-modal` + content `.confirm-modal-content` (sentrert popup)
- Backdrop `.spec-popup-backdrop` + content `.spec-popup-sheet`
- Backdrop `.fakturaadresse-popup-backdrop` + content `.fakturaadresse-popup-sheet`

Da plukkes den AUTOMATISK opp av `applyKeyboardLayout` og MutationObserveren. Backdropen må toggle `.active`-klassen for å vises.

**Ny view (full-skjerm scrollable):** Bruk `.view`-klassen. Er det et skjema: legg view-IDen til `FORM_VIEW_IDS` (script-ui.js) og CSS-blokken `body.kbd-editing #din-view.view.active { ... }` så CSS-laget håndterer den.

**Felt + knapp som hører sammen** (f.eks. AI-feltet + «Spør»): sett `data-kbd-reveal` på beholderen — da løfter `ensureKeyboardTargetVisible` hele beholderen over tastaturet, ikke bare feltet.

**Ikke gi en innholdsboks `overflow-y: auto` uten fast høyde** (f.eks. arvet `.modal-body` i en view som ruller som dokument): da «ruller» tastatur-logikken boksen i stedet for siden. `_findScrollableAncestor` hopper nå over slike (høyere enn skjermen uten eget overløp), men sett `overflow-y: visible` i CSS også.

**Ny fullscreen overlay (som picker):** Legg ID-en til `FULLSCREEN_OVERLAY_IDS` i `script-ui.js` (én linje endring).

### Verktøylinja mens du skriver — ÉN regel for alle sider (04-12-2026)

Bruker: «tastatur er åpent men toolbar er synlig … hvorfor finnes det ikke en general regel? det virker som at hver side vi har har en egen regel». Regelen: **mens tastaturet er oppe står verktøylinja ALDRI synlig over tastaturet** — den ligger sist i det som ruller (rull helt ned for å se den), på alle sider: skjemaer, lister, Hjem, Meny-sider og faner, Servicebil.
- Eies av `_kbdToolbarPush` (script-ui.js, kalt fra `applyKeyboardLayout`): MÅLER hvor verktøylinja havner (i dokumentet eller i rulleområdet den er flyttet inn i) og gir den akkurat nok `margin-top` til at toppen står ved tastaturets overkant. Måles på nytt når innholdet over endrer høyde (ResizeObserver). Ikke bruk min-height-triks på verten (`prepareKeyboardToolbarHost` setter ikke lenger minstehøyde) — de skjøv bare ned TIL tastaturet, og luften fra `_applyKbdSpacer` spiste dem opp.
- Luften under et rulleområde (`_applyKbdSpacer`) ble besluttet ved fokus, FØR siden var krympet, og ble aldri fjernet (383 px tomrom i Meny › Materialer). `_kbdSpacerRecheck` fjerner den når området ikke lenger går bak tastaturet.
- **Test: `.claude/toolbar-kbd-audit.js`** (alle sider + Meny-sider + faner, første og siste felt, teller bare det som faktisk synes) — 0 funn ved 354×790 og 320×568 før du sier ferdig på tastatur-/layout-endringer.

### Hva du IKKE skal gjøre

- ❌ Ikke registrer egne `visualViewport.resize`/`scroll`-listenere i popup/view-kode — det skaper konkurrerende handlere
- ❌ Ikke flytt eller reparent toolbar manuelt — `applyKeyboardLayout` eier toolbar-plassering (CSS for form-views, JS reparent for modal-views)
- ❌ Ikke set `view.style.height/bottom/display` manuelt for å håndtere tastatur — `applyKeyboardLayout` eier det
- ❌ Ikke set `transform: translateY(...)` manuelt på popup-content — `applyKeyboardLayout` eier det
- ❌ Ikke stol på CSS `max-height: calc(100% - X)` for å begrense popup-content over tastaturet — det løses mot full skjerm. Bruk JS piksel-cap

### Tab-switch i modal-views

Tab-switch (f.eks. `switchHentTab`) endrer modal-body via inline `style.display`, ikke class. MutationObserveren overvåker class-endringer, ikke style — så tab-switch fanges ikke automatisk. Hvis du legger til ny tab-switch-funksjon i en modal-view, kall `window.applyKeyboardLayout()` på slutten så toolbar flyttes til den nye aktive modal-body.

### Sjekkliste før du committer en UI-endring

- [ ] Testet uten tastatur (alle elementer synlige, normal scroll)
- [ ] Testet med tastatur åpent på input-felt i den nye/endrede komponenten
- [ ] Tittel og lukke-/lagre-knapper synlige i begge tilstander
- [ ] Popup ikke blokkert av tastaturet
- [ ] Scroll fungerer jevnt (ingen avbrudd midt i momentum)
- [ ] Toolbar oppfører seg riktig (i flow under tastatur-åpent, fixed bottom ellers)

## **DESIGNSTANDARD: Én stil på ALLE sider (ikke et lotteri)**

Hver side i appen skal se ut som den hører til samme app. Standarden er **Meny-stilen (kort-stil)**, og den ligger som variabler + felles klasser i `styles.css` (blokken «DESIGNSTANDARD», helt nederst). **Bruk dem — aldri egne farger, rammer, hjørner eller skygger på en ny side/komponent.**

**Variabler (`:root`):** `--page-bg` (#f2f2f5), `--card-bg` (#fff), `--card-radius` (14px), `--card-shadow`, `--divider`, `--inset-bg`, `--text`, `--text-2`, `--press-bg`.

**Regler:**
1. **Sidebakgrunn = `--page-bg` overalt** — alle views (også skjemaene og Timebok), og samme grå i margen på PC. Ingen hvite sider, ingen «søyle-skygge» rundt 800 px-innholdet.
2. **Innhold ligger i hvite kort:** `background: var(--card-bg); border-radius: var(--card-radius); box-shadow: var(--card-shadow)` — INGEN ramme (`border`). Klasse: `.set-card`. **Skjemakort har lik luft øverst og nederst: 14 px** (06-12-2026, bruker: Fakturaadresse «altfor tett» — det var 2 px nederst i alle skjemakortene). Siste SYNLIGE `.mobile-field` har ingen marg (skjulte felt etter teller ikke), tekstfelt `vertical-align: top`.
3. **Lister/menyer = ÉN gruppert kort-liste** (ikke ett kort per rad): rader `.set-row` (15px/500 tittel `.set-title`, 12.5px grå undertekst `.set-desc`, ikon `.set-ico` 30px med farget bakgrunn), skillestrek `--divider` mellom radene. Lagret-/sjekkliste-lister: samme kort (første/siste rad avrundet). **Admin-registre (Materialer › alle tre faner, Valglister, Brukere):** rad = `.adm-user` i et `.adm-list`-kort (navn `.adm-name` 15/500, grå `.adm-sub`, rød søppelkasse ytterst til høyre); **«+ Nytt …» = knapp (`.add-btn.list-add-btn`) rett under lista som åpner SAMME vindu som et trykk på en rad, tomt** (09-12-2026, bruker: «knapp eller ikke?» — likt materialvelgeren; erstatter «Nytt …» som åpent kort sist i fanen fra 04-12-2026): Materialer `openMatProductNew('new')`, Isolasjon/Festemidler `openKappeProductNew(type)`, + Ny type `openKappeFastGroupNew`. Regel: ting med FLERE felt = knapp + vindu; lister med ÉTT felt (etasjer, tykkelser, plater, valglister) = feltet rett i lista.
4. **Seksjonstitler:** *over* en gruppe kort/liste → `.set-section-title`-stil (12px, 600, store bokstaver, grå). *Inni* skjemakort → **ingen tittel** (bruker 16-11-2026: «plassering, hullet, mål … tar bare plass») — kortene skiller seksjonene, etikettene forklarer feltene. Var tittelen eneste forklaring på et felt, bruk en vanlig feltetikett (`.mobile-section-title--label` / `<label>`). Titler over kortlister (Bestillinger, Kappeliste, Prosjekter) beholdes («Lukk alle»). Timebok-oppsummeringskort (Dagens totaler, Ukesammendrag) har liten grå tittel. Aldri kort i kort: en seksjon hvis innhold selv er kort har ingen ytre boks, bare gruppetittel over.
4a. **Skjemaer — spørsmålet bærer siden, ikke boksene** (lært av brukerens gamle sjekkliste-app, 16-11-2026): etikett = spørsmålet, mørk 14/600 (`--label-size`). Valgknapper og felt er roligere: høyde `--control-h` (36px), 14px tekst på knapper (felt beholder 16px mot iOS-zoom), hjørner `--control-radius` (6px), lys ramme (`--control-border` på knapper, `--field-border` på felt). Bare det VALGTE er oransje. Systemskrift (`-apple-system, Segoe UI, Roboto …`) på PC og iPhone; **telefon/nettbrett (og DevTools i telefon-modus) bruker appens egen Roboto (`fonts/roboto-latin-wght.woff2`, `AppRoboto`)** så PWA, Android-appen og DevTools tegner teksten likt (22-11-2026: «alt skal være det samme»); eksport/forhåndsvisning beholder Arial.
4b. **Sammenleggbare kort** (Bestilling, Servicebil-prosjekt, Kappe-gruppe, Timebok-prosjekt): samme kort som over — hvitt korthode, skillestrek under hodet når åpent. Ingen farget hode eller venstrestripe.
4c-pil. **Én sammenlegg-pil overalt** (bruker 27-11-2026: «det vil være lettere å venne seg til om kollaps knappen var lik overalt»): alt som åpnes/lukkes på stedet (skjemakort, Timebok-prosjekt, skjemalistene, Admin › Materialer, Dokumenter › ikke søkbare) bruker `_CHEV_SVG` (script.js) — strek-pil ⌄, **alltid til HØYRE etter tittelen, rett før søppelkassa / ⋮** (søppelkassa/⋮ står ytterst). Lukket = grå ⌄, åpen = oransje ⌃. Tilstanden styres av CSS (blokken «SAMMENLEGG-PIL» i styles.css), aldri ved å bytte tegn i JS. Ingen trekanter ▲▼, ingen › som vrir seg. (› uten å vri seg = «åpner en ny side/vindu», det er noe annet.) Ny sammenleggbar ting → `_CHEV_SVG` + én linje i «åpen»-lista i CSS-blokken. **Pil ved siden av søppelkasse = egen trykkflate** (09-12-2026, bruker: «ofte når jeg trykker på pil ned så får jeg opp slett»): Chrome på telefon flytter et unøyaktig trykk til nærmeste trykkbare element, og pila var bare en del av raden → trykket gikk til søppelkassa. Pila får klassen `chev-tap` + `onclick="void 0"` (eget mål; klikket går videre til raden), 36×40 px som søppelkassa, med luft imellom (blokken «PIL VED SIDEN AV SØPPELKASSE» i styles.css).
4c. **Flate-veksling:** grå side → hvite kort; hvit flate (popup/kort) → grått innfelt felt (`--inset-bg`). Samme komponent kan derfor være hvit på siden og grå i en popup (f.eks. kappegruppen) — scope fargen til konteksten, aldri hvit-på-hvit.
4d. **Tomt valg-felt = oransje «+ Legg til»** (06-12-2026): felt som fylles ut i et vindu (Materialer, Etasje og område, Arbeidstid og montører — ordreseddel, servicebil, sjekkliste) har etiketten over og, når de er TOMME, en oransje «+ Legg til»-knapp i samme stil som «+ Legg til bestilling», men med feltenes høyde og hjørner (36 px, `--control-h`/`--control-radius`) (`_pickEmptyHtml()` i script.js + `.pick-empty`, CSS-blokken «TOMT VALG-FELT»). Utfylt = knappen forsvinner, innholdet vises i grå boks med ›. **Oransje = ikke fylt ut** — disse feltene er viktige, så de skal synes (bruker: «alt er svart / grått gjør det enkelt å overse de 3 feltene»). Aldri gjenta etiketten i knappen («+ Materialer» under «Materialer»), og aldri grå «Legg til ›» (prøvd og forkastet samme dag). «+» står alltid foran «Legg til».
5. **«Legg til»-knapper (+ …):** `.add-btn` — hvit, 1px `#e4e4e9`-ramme, radius 12, oransje tekst 500. **Aldri stiplet ramme.** «+»-brikker i brikkelister: heltrukket oransje kant.
5b. **Slett-symboler (én regel):** **søppelkasse (rød)** = slette en HEL ting (lagret skjema, bestilling, prosjektkort i Ordreseddel/Servicebil/Timebok, gruppe som GPG-gruppe/utsparing/kappegruppe, oppføring i en register-liste i Meny). **× (rød, liten)** = fjerne en LINJE inni et kort (tabellrader i Kappeskjema/Isolering/Festemidler/Sjekkliste/Lysåpning, tilleggskoder i Timebok, materiallinjer i velgeren, avstander i Satser). **× (grå)** = lukke popup / tømme felt. Aldri grå slett-knapp. CSS: blokken «SLETT-SYMBOLER» i styles.css.
6. **Fanebryter / modusvalg:** `.tb-seg` + `.tb-seg-btn` (grå bane, aktivt valg hvitt med oransje tekst). Ikke understrek-faner, ikke oransje fylte knapper.
7. **Tekstvekt:** kun overskrifter fet (600–700); radtitler 500; knapper/felt 400–500 (se «mindre fet»).
8. **Tittel i headeren = navnet på knappen som åpner siden** (toolbar: Hjem, Verktøy, Timebok, Meny).
8a. **Ordet er «montør», ikke «person»** (bruker 27-11-2026: «Vi bør også heller referere "personer" som "Montører" og det vil gjelde igjennom hele appen»): de som har jobbet / føres timer for, heter montør(er) overalt (Arbeidstid, «Annen montør», «Legg til montør», Til godkjenning). Unntak: innlogging/tilgang i Admin › Brukere («personer som har logget inn»), Personalia/Personlig, og Timebok «Person» (privat bil).
8c. **Navn og tekst kuttes aldri — mange montører og lange navn skal alltid synes** (bruker 27-11-2026: «vi må tenke på at mange navn kan være registrert og lange navn. dette gjelder ikke bare her»). Lister med timer pr. montør = én felles visning `_phHtml` (`.ph-list`: navn til venstre som brytes, timer i egen høyrejustert kolonne) — «Ført uke»-linja, oversikten og totalen; summen står separat. Faner/valgrader/kort-etiketter brytes over flere linjer i stedet for «…». Eksport: PDF-feltcellene (`fieldCell`) krymper skriften og bryter til flere linjer (tegnet før bare første linje); forhåndsvisningen bytter tekstfelt som ikke får plass ut med en <div> som brytes (`convertTextareasToDiv`). **Eksport = bare PDF** (PNG fjernet 29-11-2026, bruker: «pdf er standard … mer profesjonelt»). **«Last ned» og «Del» er to knapper** overalt (skjemaets knapperad, ⋮-menyen, merke-linja): ett skjema = rett på; flere valgt = «Samlet PDF (1 fil)» / «Separate PDF-filer» (`bulkAction`); Kappeskjema › Del = PDF eller tekst (`_showKappeShareMenu`). Hjelpere: `formDownload`/`formShare` (script-ui.js). Ny visning av navn/fritekst → test med 7+ navn og et navn på 40+ tegn ved 354 px.
8a2. **Headeren er DEL AV SIDEN, ikke en blokk** (06-12-2026, bruker: «det er jo bare en svart klump … header trenger heller ikke å være en blokk. gjør det moderne og profesjonelt»; erstatter mørk #333): samme grå som siden (`--page-bg`), mørk tittel (`--text`), oransje tilbake-pil/«+»/«Lagre», andre ikoner mørke. Ingen strek når siden står øverst; tynn strek (`.hdr-edge`) når innholdet ruller inn under — blokken «HEADER-KANT» i script-ui.js gjør det for alle sider (`.view.active`/«Vis»: `.sticky-header`, ellers `.modal-header`; dokument, siden selv eller rulleområde rett under headeren). Gjelder også Timebok-stripen; Hjem har logoen med oransje strek under (se under). Statuslinja (klokke/batteri) = samme grå med mørke ikoner: `theme-color` (PWA) og `Filer.statusBar` (APK fra 1.4, styrt fra nettsiden → nye farger trenger ikke ny APK); innloggingen gir mørk linje. CSS-blokken «HEADER = DEL AV SIDEN» nederst i styles.css. Unntak: innloggingen og dokumentviseren (mørke). Gi aldri en ny header egen bakgrunn. **Luft fra headeren til første innhold = 8 px på ALLE sider** (`--hdr-gap`; 12 px prøvd og for mye — headeren har selv ~19 px grå flate under tittelen, blokken «LUFT UNDER HEADEREN»; bruker 06-12-2026: «er det bevisst at header ser høyere ut avhengig av hvilken side …» — det var 8–19 px). Hjem: toppen = 56 px med oransje strek (2 px, 15 px sidemarg) som bunn — lagt tilbake 06-12-2026, bruker: «den så veldig fin ut»; logoen MIDT MELLOM toppkanten og streken (bruker: «streken har mindre gap over enn under»), «Beta» rett over streken (4 px) helt til høyre, logoen optisk midt (2 px ned), første innhold `--hdr-gap` under = 64 px som de andre sidene (blokken «HJEM: LOGOEN I EN TOPP»). Ny side → første beholder får `padding-top: var(--hdr-gap)`; mål med headeren i sidens grå, ellers ser headeren ulikt høy ut.
8b. **Headeren er 56 px høy med tittel 17 px / 600** på alle sider (27-11-2026, var 44/14 — bruker: «header for små til å ha knapper»). Knapper i headeren: ikon = `.header-icon-btn` (44×44, mørk; «+» = `.header-add-btn` oransje; aktiv = oransje), tekst = `.header-save-btn` (oransje, 36 px). Tilbake-pila står alltid til venstre. Lang tittel kuttes med «…», aldri over knappene. Fullskjerms-visere (forhåndsvisning, dokumentviser) har samme høyde.
9. **PC: appen står i en innrammet kolonne (800 px)** — kolonnen = `--page-bg` med svak skygge (`--column-shadow`), området utenfor = litt mørkere `--gutter-bg`. Header og toolbar = kolonnens bredde; kortene har samme sideluft inne i kolonnen som på mobil. Prøvd og avvist: full-bredde-striper («ser bare rart ut»), og kort helt ut til kanten uten ramme («stort og tomt»). Ny view: legg den til i «PC: appen står i en INNRAMMET kolonne»-blokken i styles.css.

10. **Listesider = ÉN oppbygning** (22-11-2026, bruker: «ting ser for ulikt ut … det er viktig at designet er felles»): Skjemaer (Lagret), Sjekklister og Dokumenter er bygget likt — blokken «LISTESIDER» nederst i styles.css. Header = tilbake + tittel + til høyre ☑-ikonet «velg flere» og oransje «+» (ny) (`.header-actions` / `.header-icon-btn`, blokken «HEADERKNAPPER» i styles.css; ENDRET 27-11-2026, bruker: «vi kan dra litt bedre nytte av header med å ha noen knapper der» — før stod ☑ på egen linje over lista og «+» flytende nede til høyre). ☑ oransje under merking, trykk igjen = avslutt; «+» skjules under merking. Ikon, aldri tekst «Velg» (bruker 22-11-2026). Søkefelt `.list-search` (rundt, 🔍 til venstre, ✕ inne i feltet). Dokumenter har i tillegg sortering + liste/rutenett på en linje over innholdet. **Skjemalistene har fanebryteren [ Alle · N | Lagret · N | Ferdig · N | Lukket · N ] øverst** (Ferdig fra 06-12-2026, se «Status»; Kvittering uten Ferdig) (`.tb-seg`, ett valg om gangen som Prosjekt | Internt i Timebok — 27-11-2026, bruker: «hvorfor ikke ha knapper som utkast og sendt?» + «ser du ingen poeng i å vise lagret og sendt samtidig?»). Alle = begge kort med luft imellom, ingen overskrifter (fargeprikkene skiller lagret/sendt; søkefelt 40 px, lav bryter); siste valg huskes pr. liste på enheten (første gang Alle); tallene er HELE antallet (tellespørring `_listCountsFetch`, husket pr. bruker så de står riktig med en gang ved oppdatering) — aldri «50+» (bruker 29-11-2026: «hva betyr den »); søk viser alltid begge; «Velg alle» tar bare det som vises. **«Åpne alle / Lukk alle»** (samme `.collapse-all-btn` som «Bestillinger … Lukk alle» i skjemaene) står høyre rett over radene i alle skjemalistene (`_listAddExpandRow`, 30-11-2026) og gjelder bare radene som vises. `_listGroupStatus` i script-ui.js, brukt av Ordreseddel, Kappeskjema og Kvittering. Servicebil-historikken (inntak/uttak) grupperes ikke. Merking = lys oransje rad + rund oransje hake til høyre; hovedhandlingen i merke-linja er oransje. **Telleren står i TITTELEN** («12 valgt»; ingen valgt = «Velg skjemaer»), ikke i merke-linja (29-11-2026 — plass til Vis 👁 · Last ned ⤓ · Del ⤴ i Skjemaer; samme i Dokumenter). «Vis» i merke-linja og i ⋮-menyen = forhåndsvisning uten å åpne skjemaet (flere valgt = én samlet PDF å bla i; `_previewListForms`). Tom liste = sentrert grå tekst. **Skjemaradene (ordreseddel, kappe, servicebil) er like og alltid 2 linjer:** rad 1 = nr/«Uke N» • (Uke) • dato uten klokkeslett (`_listDate`), rad 2 = prosjektnr • prosjektnavn på ÉN linje med «…» (bruker 22-11-2026: brøt til 3 linjer og kuttet datoen på 354 px). Ny listeside → bruk disse klassene. Skjema-sider beholder «Lagre» i headeren.

**Variant = enhet + størrelse, produktet står ÉN gang i materialvelgeren** (09-12-2026, bruker: «FSA kommer i patron og pølse og de kommer i 300ml og 600ml … tenk deg at vi har 50 produkter og mange forskjellige varianter … det vil se rotete ut»): Standard-materialets `allowedUnits` = én tekst pr. variant, «Patron 300 ml» (størrelsen = det bakerste som begynner med et tall: `_variantSplit`/`_variantJoin` i script.js). «+ Nytt materiale» (Admin og materialvelgeren, admin og montør) åpner SAMME vindu som endring (`#mat-prod-popup`, `openMatProductNew('new'|'picker')`): Navn, Type, Enheter med en åpen Enhet | Størrelser-rad (bare Standard); i velgeren har Type også Isolasjon/Festemiddel, og lagringen går via `_pickerAddMaterial` (admin felles, montør eget + forslag). Admin › Materialer › Materialer-fanen = SAMME RADER SOM ISOLASJON/FESTEMIDLER (09-12-2026, bruker: «jeg er ikke veldig glad i pil ned knappen»): `.adm-user`-rad med navn + grått «Type · enheter» (typen synes med en gang — bruker: «kjapp oversikt over at produktet er i riktig kategori») + søppelkasse; trykk = vinduet `#mat-prod-popup` (`openMatProductEditor`: Navn, Type, Enheter; endres på en kopi, lagres ved «Lagre»). Ingen pil, ingen typeknapp i lista. **Type i vinduet = ETT felt som åpner typelista** (med ikon, forklaring og «→ løpemeter»), også i godkjenningsvinduet (låst for ny enhet på et materiale som finnes). Knapper (brikker) ble prøvd og forkastet 09-12-2026 (bruker: «kompakt, men rotete»; et ryddig rutenett gjorde vinduet for langt). Typelista legger seg ikke OPPÅ vinduet på telefon — den erstatter det (se POPUP-STABEL, nedtrekkslister). I vinduet: ÉN RAD PR. ENHET «Patron · 300 ml, 600 ml» (`_variantGroups`; bruker: «jeg måtte lage 2x patron og 2x pølse»), rød × fjerner enheten; «+ Legg til enhet» / trykk på enheten = Enhet + Størrelser (`_variantEditRow`, flere på en gang «300 600 ml» / «300 ml, 600 ml» via `_variantSizesParse`: tall uten enhet får enheten SKREVET i samme felt — aldri gjettet «ml», størrelsen er fri tekst for alle Standard-produkter; grå forklaring under feltet), finnes enheten, slås størrelsene sammen (`_variantReplaceGroup`), størrelsene sorteres etter tall. **Ingen standard i Admin: standardvalget er PERSONLIG** (bruker 09-12-2026: «dette er personlig») — «Husk valget som min standard» nederst i variantvinduet (kryss av + trykk størrelse), ★ på min standard, `_matDefSet`/`_matDefOwn` (localStorage `firesafe_mat_defaults` + `users/{uid}/settings/material_defaults`, hentes ved innlogging og når velgeren åpnes, slettes ved brukerbytte). Uten egen standard = første enhet (Admin-rekkefølgen), minste størrelse. Ikke «sist brukt» automatisk (skjult regel), ikke standard begge steder (to standarder = uklart hvilken som gjelder). Velgeren: FSA én rad, trykk navnet = variantvinduet = ÉN RAD PR. ENHET med størrelsene som knapper (`openVariantPopup`, bruker: «er det mye repetering?»; enheten med min standard først, størrelsene stigende, det valgte markert oransje, enhet uten størrelse = én knapp). **«Ny enhet eller størrelse» i variantvinduet — feltene ALLTID synlige, ingen knapp for å vise dem** (Enhet | Størrelser | «Legg til» kant i kant, appens felt-stil, grå forklaring under; «Legg til» grå til Enhet er fylt ut; `_variantAddFields`) (09-12-2026, bruker: «ting vi kan gjøre i fra instillinger materiale burde … også være mulig å gjøre i materiale picker … om noe skulle mangle for at vi kan ferdigstille listen»): inne i vinduet; via `_pickerAddMaterial` (admin → rett på materialet, montør → eget + forslag «ny enhet på et materiale som finnes», «sendes til godkjenning» grått under); **vinduet blir STÅENDE etter «Legg til»** (bruker 09-12-2026: «hva om man legger til flere størrelser … ønsker å kunne velge hvilken») — de nye størrelsene vises i raden sin med en kort oransje glød, feltene tømmes, og man trykker den man vil ha (finnes det allerede, gløder det som finnes; ingen melding). Materialer uten enheter (bare stk) åpner samme vindu ved trykk på navnet («stk» + feltene, uten «Husk valget»). Bare LEGGE TIL i velgeren — endre navn/type, fjerne enheter og slette = Admin › Materialer. Ny rad uten valgt variant = standardvalget (`_variantDefault`, også når antall skrives rett i raden — før ble den første varianten lagret mens raden viste standarden); to varianter = kopier-knappen (bevisst, brukeren vil ha oversikt i lista). Ingen to separate lister (enheter × volum) — kombinasjoner som ikke finnes. **Visning/eksport: størrelsen står bak navnet, enheten i Enhet** (bruker 09-12-2026): «FSA 300 ml · 3 · patron» (uten enhet = «stk»; uten størrelse = «FSA · 3 · patron») — `_variantUnitParts` i `materialVariantSuffix` (navnet) og `getMaterialQuantityUnit` (Enhet), felles for eksport, ordrekort, materialvelger, servicebil og bil-historikk; lagret variant er uendret. `normalizeVariant` godtar bare lik tekst eller bøyning med bare bokstaver (gammel «Patron» blir aldri «Patron 300 ml»).

**Produktvelgeren (Isolasjon/Festemidler) = TO KOLONNER** (05-12-2026, bruker: «det så veldig enkelt og greit ut når vi kunne se produkter og dimensjoner i 1 … den tvinger oss til å ha alt kollapset»; ÉN kolonne med blokk under det åpne produktet, 04-12, er forkastet): INGEN søkefelt (bruker 05-12-2026: «jeg tror ikke vi trenger noe søkefunksjon … på samme måte som … dimensjon»): hver kolonne har sitt «Annen»-felt øverst — produkt: skriv navnet → «+ navn» (nytt produkt), dimensjon: «Bruk/Legg til»; venstre = produktene, navnet brytes bare MELLOM ord over så mange linjer som trengs (aldri inni et ord, aldri «…»); høyre (`#kappe-picker-inline`, `.kappe-picker-col2`) = «Annen»-feltet + det aktive produktets dimensjoner, én pr. linje, aldri delt; plate (isolasjon) under kolonnene. **Bredden settes ved åpning** (`_kappePickerFixCols`): produktkolonnen ≥ lengste ORD i et produktnavn + haken, dimensjonskolonnen ≥ lengste dimensjon, ellers ~55/45; får ikke begge plass (smal skjerm/lange ord) → `.ppl-tight` (mindre luft, ingen hake i produktkolonnen — valget står grått under navnet). **Høyden låses** for produktet med flest dimensjoner (`_kappePickerTallestH`, `--ppl-h`) — begge kolonnene ruller hver for seg, ingenting flytter seg ved produktbytte. Å trykke et produkt viser dimensjonene (er ikke å velge); **Markering som før** (bruker 05-12-2026: «veldig mye svart, grått hvit … det er ikke som før vi det faktisk blir highlighted hva vi har valgt»): det AKTIVE produktet og VALGT dimensjon = lys oransje fyll + oransje kant til venstre + oransje tekst (+ hake på dimensjonen); valgt produkt som ikke er aktivt = oransje tekst + hake, valget grått under navnet. Blokken flyttes aldri (feltet mister ikke fokus). CSS-blokken «PRODUKTVELGER — TO KOLONNER».

**Logo = den offisielle fra firesafe.no, ÉN kilde: `firesafe-logo.svg`** (29-11-2026, bruker: «da vet vi at logoen er alltid 100% korrekt … vi vil trenge den om vi lager en ny side som trenger logo»). Hentet fra firesafe.no: Inspiser på logoen øverst til venstre → `<svg class="logo-svg">` → Kopier › Ytre HTML (IKKE `<link rel="mask-icon">` = fane-ikonet). Ryddet til 9 figurer, viewBox `0 0 156 42.157`, farge #231F20 (inline: `fill="currentColor"`). Samme figurer ligger inline i index.html (innlogging, Hjem, skjemaheader) og script-ui.js (Kappe-eksport); PDF-ene tegner den som **vektor** (`_pdfGetLogoVec`/`_pdfDrawSvg`, `FS_LOGO_RATIO`) — aldri som bilde (det ga 2,8 MB pr. PDF). **Ny side/eksport med logo:** kopier markupen fra `firesafe-logo.svg` (klasse `firesafe-logo firesafe-logo--xs/sm/md/lg/xl`; størrelse via `--lh`), aldri tegn eller juster logoen selv.

**Bevisste unntak (dokumentert):** innloggingssiden (mørk merkevare-side), Firesafe-logoen øverst på Hjem, Timebok-periodestripen (lys oransje = inneværende periode), popuper/overlays (egen konvensjon, se «Popup-størrelse»).

**Når du lager en ny side eller komponent:**
- [ ] Bruker variablene/klassene over — ingen nye hex-farger for bakgrunn/kort/ramme
- [ ] Sjekket ved siden av en eksisterende side (f.eks. Meny) på mobil **354 px** (brukerens telefon = minste mål), rask sjekk ved **320 px** (ingenting utenfor/kuttet), nettbrett (768 stående/liggende) ved nye sider, OG PC
- [ ] Ny view-ID lagt til i bakgrunnsreglene i DESIGNSTANDARD-blokken (og i PC-dokumentflyt-lista om den er en `.modal`-view)
- [ ] Endrer du standarden: oppdater variabelen/klassen (ikke én side), og denne seksjonen

## Signering = i «Vis», ikke i skjemaet (06-12-2026)

Bruker: «kunden skal ikke lese i fra skjema som vi fyller ut. kunden skal se på eksport». Underskrift-feltet i skjemaet (ordreseddel «Kundens underskrift», servicebil «Signatur») viser bare status («Ikke signert · signeres i Vis» / signaturen) og ÅPNER «Vis»; kunden signerer med «Signer» i headeren der.
- **«Vis» fra skjemalista (ordreseddel + servicebil)** vises skjema for skjema (blokken «SIGNERING I «VIS» FRA SKJEMALISTA» i script-ui.js, `_pvSign*`): ett skjema = «Signer» i headeren; flere = «Signer» under hvert skjema + «Signer alle» / «Signer resten» / «✓ Alle signert» i headeren (én signatur på alle usignerte). Signaturen lagres rett i det lagrede skjemaet (lokalt + Firebase, samme samling, `_listFormSetSignature`), uten å åpne det; er samme ordreseddel åpen, får den også signaturen. Kappe/kvittering har ingen signatur.
- **«Vis»-headeren = samme header som alle sider** (bruker 06-12-2026: «header og knapper har annen stil og størrelse»): oransje tilbake-pil (lukker «Vis»), tittel («Ordreseddel 101», «3 ordresedler»), «Signer» = `.header-save-btn` (som «Lagre»). Signert = rolig knapp med ramme «✓ Signert» (trykk = signer på nytt) — ingen grønn knapp, ingen «Ferdig». Telefonens tilbake lukker først signaturvinduet, så «Vis» (eget historikk-steg, `_previewHistOpen/_previewHistClose`), aldri skjemaet bak. Underskrift-feltet i skjemaet er bygd som Fakturaadresse (tekst/signatur til venstre, › til høyre).
- **Etter signering er neste steg å SENDE** (bruker 06-12-2026: «er det naturlig at det neste steget er å gå tilbake?»):
  - **Bare et FERDIG skjema kan signeres** (se «Status: Lagret → Ferdig → Sendt»; erstattet 06-12-2026 den egne feltsjekken før signering — bruker: «om lagret følger obligatoriske felt, så skal det ikke være behov for at signering sjekker»). «Signer» på et Lagret skjema → «Skjemaet må merkes ferdig før kunden signerer» [Avbryt | Merk ferdig] → feltsjekk + lås, så signaturvinduet. Sendt = ingen «Signer».
  - **OK i signaturvinduet lagrer SIGNATUREN med en gang** (`_afterPreviewSign` → `_listFormSetSignature` på det lagrede Ferdig-skjemaet; bevisst unntak fra «lagres bare ved Lagre», godkjent av bruker) — status og innhold uendret, «Vis» blir stående. Fra lista: samme, bare Ferdig-skjemaer har «Signer» under seg; «Signer alle» virker bare når ingen av dem er Lagret (ellers melding, aldri «noen ble signert»).
  - **Signaturvinduet over et spørsmål:** «Vis»-steget i historikken lar `_popHistOn/_popHistIgnore` (vindu over «Vis») eie popstate — ellers lukket det stille tilbake-steget til spørsmålet signaturvinduet som åpnes rett etter.
  - **Knapperad nederst i «Vis»** (`#preview-actions`): åpent skjema = KLONE av skjemaets egen `.form-actions` uten «Vis» (`_previewActionsFromForm` — samme funksjoner og samme skjult/synlig, gjelder alle skjematyper); fra lista = Last ned · Del · Merk sendt (`_previewActionsForList`/`_pvListAction`: ett skjema rett på, flere = som merke-linja). Ny knapp nederst i et skjema kommer automatisk med i «Vis».
- **Signaturvinduet viser hva som signeres** (`#signature-overlay-what`, `window._sigWhatText`) — så én signatur på flere skjemaer er tydelig for kunden. Signaturvinduet har målet `signatureTarget = 'list'` for lista (`_listSigCtx`; det åpne skjemaets signatur legges til side og settes tilbake).
- **Firebase godtar ikke lister i lister:** signaturstrekene (`signaturePaths`) skrives som `[{p:[…]}]` av `_fsSafeSig` i `enqueueUserDocSet/Move/MoveBatch`, og leses med `_sigPathsIn` (begge former). Før 06-12-2026 ble signerte skjemaer avvist av Firebase. Ny lagring av skjema med signatur → gå via disse hjelperne.

## Status: Lagret → Ferdig → Lukket (06-12-2026)

Bruker: «lagre betyr lagre hvor vi fortsatt kan redigere. vi kan ikke sende før den er ferdig og når det sendes blir det merket som sendt / lukket». Gjelder **ordreseddel, kappeskjema og servicebil** (alle med «send»). Kvittering (skjult skjema, bare eldre) har bare Lagret/Sendt. Erstatter «bare Lagret/Sendt» fra 27-11-2026 — brukeren ba selv om Ferdig tilbake (med ny betydning: låst + klar til signering/sending, IKKE «godkjent av kunden»). Ikke legg til flere statuser («det holder med lagret, ferdig, sendt»). **Siste steg heter «Lukket»** (bruker 06-12-2026: «hva er høyest status av ferdig og sendt … det forvirrer meg … lukket er faktisk det siste stadie»): alt brukeren ser sier Lukket / «Merk lukket» (grå prikk `#8E8E93`); i koden heter statusen fortsatt `'sendt'` (nøkler, `_isSent`, arkiv-samlingen) — ingen omdøping av data. «Sende» (Del) er fortsatt handlingen som lukker.
- **Lagret** (gul) = kan endres. Header «Lagre». Nederst: Vis · Last ned · **Ferdig**. Kan IKKE sendes (Del skjult) eller signeres. Last ned er alltid lov (endrer ingen status, ingen «UTKAST»-merking, ingen feltsjekk — bruker: «last ned er ikke en måte vi gjør det ferdig på»).
- **Obligatoriske felt gjelder BARE «Ferdig», aldri Lagre** (07-12-2026, bruker: «jeg ønsker ikke noen å tvinge å fylle oblikatoriske felt bare for å lagre et skjema … de bruker skjemaer for stikkord»). Gjelder alle fire skjemaene (sjekklista gjorde det allerede: utkast krever bare prosjekt). Lagre sjekker bare ordrenummeret i ordreseddelen (identiteten) og datoformat i servicebil. `saveForm`/`saveServiceForm`/`saveKappeForm` sjekker feltene bare med `opts.ferdig`. `_fsValidate` hopper over signaturen (kunden signerer ETTER Ferdig — en obligatorisk signatur gjelder Del/Merk sendt). Ferdig fra lista / «Vis» fra lista sjekker det LAGREDE skjemaet med `_fsMissingInData` (må holdes lik `validate*RequiredFields`) — ett skjema = hva som mangler, flere = antall, ingenting merkes halvveis; «Ferdig» i «Merk som» er grå. Admin › Skjemaoppsett: «Obligatoriske felt ved Ferdig». Skjemarad uten prosjekt = grå «Uten prosjekt» (`_listNoProjectHtml`). Nytt obligatorisk felt → legg det i BÅDE skjema-sjekken og `_fsMissingInData`.
- **Ferdig** (grønn `#34A853`, `s-ferdig`) = LÅST. «Ferdig» kjører feltsjekken (de obligatoriske feltene), lagrer med `status:'ferdig'` (utkast-samlingen) og blir stående i skjemaet. Header «Rediger» (→ Lagret etter varsel; **signaturen fjernes** — bruker: «om vi må gjøre en endring så burde signatur være ugyldig og slettes»). Nederst: Vis · Last ned · Del · Merk sendt. Kunden kan signere (i «Vis»).
- **Lukket** (grå, kode: `sendt`) = sendt + låst (arkiv-samlingen). Nederst: Vis · Last ned · Del (sende på nytt). **«Gjenåpne»** i statuslinja (`_fsReopenClosed`) eller ⋮ › Merk som i lista → Lagret; signaturen fjernes (varsel).
- **Statuslinja øverst** (Ferdig/Lukket) = vanlig hvitt kort (ikke farget stripe): prikk i listefargen + statusordet + én grå linje («Klar til signering og sending» / «Sendt til kunden»), «Gjenåpne» til høyre på Lukket. «Låst» skrives ikke — de grå feltene viser det.
- **Sending krever Ferdig, også i lista:** flere valgt med minst ett Lagret → «Del» og «Merk som › Sendt» er GRÅ, trykk = melding «Bare ferdige skjemaer kan sendes. N av de valgte er ikke ferdige.» — ingenting sendes halvveis (bruker 06-12-2026: folk overser meldingen og tror alt ble sendt). Ferdig fra lista sjekker de obligatoriske feltene i det lagrede skjemaet (`_fsFerdigAllowed`), samme regel: ingenting merkes halvveis.
- **Kode:** blokken «STATUS: LAGRET → FERDIG → SENDT» i script-ui.js. `_formStatusOf(item)` (sendt = `_isSent`/arkivet, ferdig = `status==='ferdig'` i utkast-samlingen — gamle arkiv-dokumenter med status 'ferdig' er fortsatt Sendt). Åpent skjema: `_fsCurStatus(kind)` (`'ferdig:<id>'` i sessionStorage pr. type, så nytt/duplikat aldri arver låsen), `_fsApplyUi` (knapper via `data-st="…"` på `.form-actions`-knappene, header Lagre/Rediger, banner, lås). Lås = `_fsLock`: felt `disabled` + klikk-sperre for alt som endrer (åpne/lukke kort, «Vis», signaturfeltet, «Ført uke»-oversikten, kopier nr., knapperaden og headeren virker) — generisk, ny knapp i et skjema er dekket. **Det sperrede SER sperret ut** (bruker 06-12-2026: «prosjekt er fortsatt hvit, samme gjelder fakturaadresse, materialer …»): samme regel (`_fsIsBlocked`) merker hver sperret ting `data-fs-off` = `box` (grå flate #f0f0f0 / tekst #999 som et deaktivert felt) eller `plain` (ikon uten flate: grå + svak); en MutationObserver merker det som tegnes etter låsingen. Hvitt = kan fortsatt trykkes. Trykk på noe sperret = TEKST-melding (`showNotificationModal(…, false)` — ✓-varianten skjuler teksten). Kroker (`wrap`) på load/nytt/duplikat/lagre/merk sendt/formShare. Lista: `_fsListSetStatus` / `_setFormStatusData` (alle typer, lokalt + Firebase, ett batch), `_statusMenuOptionsHtml`, `_fsSendAllowed`. Antall: tellespørring med `where status == 'ferdig'` (Lagret = utkast − ferdig).
- **Oppdatering:** status, statuslinje, Lagre/Rediger, knapperad og lås står riktig fra FØRSTE tegning (bruker 06-12-2026: «Dette skjemaet er lukket» blinket): `_fsApplyUi` husker visningen i sessionStorage `firesafe_fs_ui_<type>`, og oppstartsskriptet i index.html («Instant view routing») tegner den før appens skript lastes; `_fsRestoreOnce` kjøres på slutten av oppstartens gjenoppretting (ikke i en senere setTimeout). Et Ferdig/Lukket skjema hentes så fra det LAGREDE (med signaturen) (`_fsRestoreAfterReload`). Kappe/servicebil husker hvilket skjema som er åpent (`firesafe_fs_id_<type>`) — før ble id-en borte ved oppdatering og «Lagre» laget en kopi.
- **Ny skjematype med «send»:** legg den i `_FS` (view/banner/save/edit-knapp/sendt-nøkkel), gi knappene `data-st`, `Rediger`-knapp i headeren, og legg lista i `_LIST_HAS_FERDIG`.

## Popup-størrelse (konvensjon)

### 0. GJELDENDE HOVEDREGEL: DIALOG + ARK (06-12-2026) — gjelder ALLE vinduer

Bruker 06-12-2026: «hvorfor er popuper i alle forskjellige høyder? … det er jo et lotteri og umulig å venne seg til» / «hvordan ville et stort selskap håndtert noe slikt … det vi har nå virker amatørmessig». Årsak: tre regler som konkurrerte (forhåndsløft for vinduer med felt, topp-forankring etter høyeste tilstand, sentrering) → hvert vindu fikk sin egen topp. Erstattet med mønsteret Android (Material) og iPhone bruker:

- **DIALOG = små spørsmål/meldinger** (`#confirm-modal`, `#unsaved-modal`, `#input-modal` — `_DIALOG_IDS` i script-ui.js + `:not(...)`-lista i CSS): midt på skjermen på alle enheter; flyttes bare opp hvis tastaturet ellers dekker den. **Tekst = fet kort tittel + vanlig grå forklaring under** (06-12-2026, bruker: dialogen så annerledes ut enn de nye vinduene; hele meldingen fet var tung): `showConfirmModal` deler meldingen etter det første «? » (`_confirmSplit`, script.js) → tittel `.confirm-modal-text` (17/700) + `#confirm-modal-body` (15, grå) — samme som «Ulagrede endringer». Skriv nye spørsmål som «Spørsmål? Forklaring.» (spørsmålet FØRST); korte spørsmål uten forklaring = bare tittel.
- **ARK = ALLE andre vinduer på telefon** (`html.popup-sheets`, satt i `<head>` i index.html: ikke PC og korteste skjermside < 600 px — også liggende): full bredde (maks 640 px) står på **bunnen**, runde hjørner bare øverst, grått håndtak, glir opp ved åpning (`.sheet-enter`, bare når `.active` legges til — ikke når det kommer tilbake fra under et undervindu). Lukkes ved å **dra ned** fra håndtaket/tittelen (øverste 48 px; = trykk på mørk flate, vinduets egen handler med ev. varsel; ellers glir det tilbake), **trykk på mørk flate** eller **tilbake**. Høyden følger innholdet, maks skjermen − `--sheet-gap-top` (56 px); lange lister ruller inni, knappene står nederst. **Tastatur oppe: bunnen står RETT på tastaturet** (`_popupKbdSync`, `_isPopupSheet`-grenen: `position:fixed; bottom = tastaturhøyden`, glir opp med tastaturet), toppen minst 8 px ned, innholdet ruller med fast knapperad (regel 7 under gjelder fortsatt for rulling/fyll/klokkehjul). **Vindu fra vindu** = nytt ark på samme sted (bunnen); POPUP-STABEL skjuler det forrige som før. Nedtrekkslister (`.mat-type-dropdown`, `<select>` på mobil) er også ark. Verktøylinja ligger under den mørke flaten mens et vindu er åpent (z-index 15).
- **Nettbrett/PC:** alle vinduer er dialoger midt på skjermen, `--popup-w` bred; topp-forankring/«samme topp»/fyll (punkt 2, 3b, 6 under) gjelder BARE her.
- **Forhåndsløft er FJERNET** (overalt); dialoger flyttes bare når de ellers ville blitt dekket. **Unntak — ark som åpnes med et felt i fokus** (Fakturaadresse o.l., 06-12-2026, bruker: «det virker som at vinduet åpnes 2 ganger i fra bunn»): arket gled opp til bunnen, tastaturet la seg over, og først når telefonen meldte høyden gled det opp igjen. `_sheetPrePlace` (script-ui.js): får et felt i arket fokus de første 450 ms, går arket rett til plassen over tastaturet i ÉN glidning fra der det er, med HUSKET tastaturhøyde (`_kbdRemember`/`_kbdKnownH`, pr. stående/liggende, localStorage `fs_kbd_h` — enhetsmåling, ikke brukerdata, synkes ikke). **Bare når appen har SETT tastaturet på enheten** (09-12-2026, bruker: «blir plassert øverst og så nederst»): uten husket høyde ble arket løftet etter et anslag og gled ned igjen når tastaturet uteble (DevTools, PC, fysisk tastatur — hver gang); første gang på en telefon følger arket tastaturet når det kommer. «Nytt …»-vinduene (materiale, produkt, type) setter alle markøren i Navn ved åpning. Ekte måling retter avvik; kommer ikke tastaturet, glir arket ned etter 950 ms. Gjelder alle ark automatisk. Fokus settes i SAMME trykk (`focus({preventScroll:true})`, ikke setTimeout) — iPhone åpner bare tastaturet da. Test: `.claude/sheet-open-audit.js` (MODE=vkbroken/vv, KDELAY=120/280/500).
- På telefon er `_applyPopupTopAnchor`, `_fitPopupTopAnchor`, `_reconcileTopAnchorsForKeyboard`, `_popupStackAlign`/`_popupStackFill` og `_anchorToMenu` av for ark (gate `_isPopupSheet` / `_popupSheetMode`). Ny kode skal ALDRI plassere et vindu selv (ingen margin-top/transform/egen topp) — da blir det lotteri igjen.
- **Nytt vindu:** bruk en av oppbygningene (`.spec-popup-backdrop`/`.confirm-modal`/`.fakturaadresse-popup-backdrop` + ark som DIREKTE barn) → blir ark/dialog automatisk. Nytt LITE spørsmål (ja/nei, ett navnefelt) → legg ID-en i `_DIALOG_IDS` OG i `:not(#confirm-modal, #unsaved-modal, #input-modal)` i CSS-blokken «VINDUER: DIALOG + ARK».
- **Test:** `.claude/popup-audit.js` sjekker nå at ark står på bunnen/tastaturet med riktig bredde og at dialoger står midt på; `popup-kbd-flows.js` skriver «ark på tastaturet». Kjør på 354×790, 320×568, 412×915, liggende 790×354 og nettbrett 768×1024.

Punktene under er eldre regler. Der de snakker om topp/forankring/forhåndsløft gjelder de nå bare dialoger og nettbrett/PC.

Apple-prinsipp (dialoger, nettbrett/PC): **toppen av popupen står fast** mens den er åpen; boksen følger innholdet (ingen tomrom, ingen toggle-hopp).

1. **Innholds-tilpasset som standard.** Popuper får størrelse fra innholdet, `max-height: 80vh` + intern scroll. Ingen hardkodede pikselhøyder. De fleste popuper har ingen interne modus/tab-bytter og er uberørt av punkt 2-3.

2. **Topp-forankret + innholds-adaptiv for fler-modus-popuper.** En sentrert popup som endrer høyde ved modus-bytte re-sentreres → toppen (og toggle-knappene) hopper. Løsning: **forankre toppen** på Y der den HØYESTE modusen ville vært sentrert, og la høyden følge innholdet. Toppen/toggle står fast; boksen krymper/vokser nedenfra; ingen tomrom i sparsom modus. Bruk delt helper **`_applyPopupTopAnchor(popupId, tallestH)`** + **`_clearPopupTopAnchor(popupId)`** (script-ui.js). Mål høyeste modus ved åpning (og ved innholds-endring, f.eks. add/remove rad) via synkron force-tallest-layout + `sheet.offsetHeight`, og send som `tallestH`. Helperen setter scoped klasse `.popup-top-anchored` (CSS: `.spec-popup-backdrop.popup-top-anchored{align-items:flex-start}`) + beregnet `margin-top` (offset ≥ 16px). Dekket: spec-popup (`_anchorSpecPopupTop`), iso-kort (`_anchorIsoCardTop`). Nye fler-modus-popuper SKAL bruke disse helperne. Ingen magiske tall — alt målt fra innhold.

3. **Tastatur-headroom.** Offset clampes til ≥16px (aldri helt øverst). `applyKeyboardLayout` måler `getBoundingClientRect()` live og bruker `maxTranslate = rect.top − margin` til å løfte popupen over tastaturet — `rect.top` ≈ offset må derfor være > margin. Kall `applyKeyboardLayout()` eksplisitt etter modus-bytte (høyden endres; ikke vent på ResizeObserver).

3b. **Forankringen måles aldri med tastaturet åpent — og bunnen klemmes alltid innenfor skjermen** (27-11-2026, bruker: «jeg mangler bunnen hvor det står plate avbryt velg … sånn kan vi ikke ha det noe sted!»). Åpnes et forankret vindu mens tastaturet er oppe (trykk på en knapp mens et felt har fokus), er det krympet av `_popupKbdSync` → høyden ble målt for lav → toppen for langt ned → Avbryt/OK under skjermkanten når tastaturet lukkes. `_fitPopupTopAnchor` (script-ui.js) kjøres fra `_popupKbdSync` hver gang et forankret vindu er synlig uten tastatur: toppen = sentrert for max(husket høyde, faktisk høyde), bunnen ≥ 16 px over kanten. Gjelder alle forankrede vinduer automatisk — ikke lag egne unntak. Samme feilklasse: høyde-låsen (`_lockPopupSheetHeight`, inline min-height) vant over tastaturets max-height (min-height slår max-height i CSS) → knappene bak tastaturet; tastatur-grenen setter derfor `min-height:0 !important` og gjenoppretter låsen etterpå, og låsen måles aldri med tastaturet oppe. **Regel: mål/lagre aldri en høyde eller posisjon mens et vindu er krympet av tastaturet (`content._kbdStyled`) eller skjult — og sjekk at bunnen er på skjermen når det vises igjen.**
3c. **Knappene (Velg/OK/Lagre) skal ALLTID kunne trykkes — med og uten tastatur, med lange lister, på alle skjermstørrelser** (bruker 27-11-2026: «når jeg valgte 40mm dimensjon så kunne jeg ikke trykke velg og det er helt uakseptabelt»). Sikringer i koden: `POPUP_CONTENT_SELECTOR` må inneholde ALLE ark-klasser (`.template-editor-content` manglet → «+ Nytt prosjekt»/godkjenning bak tastaturet); forhåndsløftet klemmes så toppen aldri går over kanten når innholdet vokser; innhold som ikke kan krympe ruller som helhet over tastaturet; et nytt vindu lukker tastaturet for et felt UTENFOR seg (`blur`); ark-høyde = `calc(100% - 32px)` av backdropen (aldri vh/dvh — `.confirm-modal` har padding-bottom for verktøylinja). **Før du sier ferdig på popup-/tastatur-endringer: kjør `.claude/popup-audit.js`** (ekte nettleser, alle 35 vinduer, 354×790 + 320×568 + 412×915) — 0 funn utenom «ingen scroll-område»-info.
4. **Aldri innhold utenfor skjermen — intern scroll.** Vokser innholdet > `max-height: 80vh` skal det scrolle internt (fast header/knapper, scrollbart innholds-/listeområde). Mønster: `#iso-card-rows { max-height:…vh; overflow-y:auto }`. Offsetet er ≥16px så liten skjerm/svært høy modus clampes trygt; innhold scroller.
4a. **En boks med `overflow:hidden` i en flex-kolonne skal aldri krympe** (04-12-2026, bruker: «jeg kan ikke scrolle her. jeg kan ikke se bunnen. vi kan ikke ha denne feilen noen steder!» — Admin › Materialer › Festemidler › Lengder og Etasjer). `overflow:hidden` gjør `min-height:auto` = 0 → flex presset kortet mindre enn lista, bunnen ble kuttet, og rulleområdet rundt trodde alt fikk plass. Regel: kort (`.set-card`, `.set-profile`) har `flex-shrink:0`; ny boks med `overflow:hidden` (runde hjørner) i en flex-kolonne → `flex-shrink:0`, med mindre den selv er rammen rundt et eget rulleområde. **Test: `.claude/clip-audit.js`** (alle sider, Meny-sider og vinduer; legger 600 px innhold inni hver slik boks) — 0 funn ved 354×790 og 320×568 før du sier ferdig på layout-endringer. Testdata med få rader skjuler feilen; derfor prøves hver boks med mye innhold.

5. **Bare ÉN popup synlig om gangen** (bruker 26-11-2026: «popup på popup ser veldig forvirrende ut … gjelder vell egentlig generelt i appen»). Siden bak (også helskjerms-«popuper» som materialvelgeren, som ER en side — også på nettbrett/PC der den tegnes som et vindu midt på skjermen; `.picker-overlay` regnes alltid som side, aldri målt, 05-12-2026) vises alltid; åpnes en popup fra en annen popup, skjules popupen i MIDTEN automatisk (27-11-2026: jeg skjulte først også helskjerms-siden → grå, tom bakgrunn; bruker: «side med fullscreen, popup og enda en popup» → side + bare øverste popup) (`_popupStackSync` i script-ui.js, klassen `.popup-under`, blokken «POPUP-STABEL» i styles.css) og kommer tilbake uendret når den øverste lukkes. Gjelder alle `.spec-popup-backdrop`, `.confirm-modal`, `.fakturaadresse-popup-backdrop`, `.picker-overlay` — ny popup med en av disse strukturene er dekket uten ekstra kode. **Øverst = det man SER** (høyest z-index, ved lik z sist i DOM); popuper som har skjult seg selv (`display:none`, f.eks. `#iso-card-popup--hidden` mens undervelgeren er åpen) teller ikke (27-11-2026: «sist åpnet» ga blank side i materialvelgeren). Lukkes materialvelgeren, lukkes undervinduene dens; sidebytte (`closeAllModals`) lukker alle popuper — en glemt usynlig popup låser ellers scrollen.
   **Aldri blank side, aldri død scroll (27-11-2026, bruker: «vi kan ikke ha det slik at vi får blanke sider og at scroll stopper å fungere»):**
   - En popup som skjuler seg selv mens et undervindu er åpent, SKAL bruke en klasse som slutter på `--hidden` (som `dag-timer-modal--hidden`, `iso-card-popup--hidden`, `fastener-popup--hidden`, `template-picker--hidden`). Da gjelder sikringene automatisk.
   - Scroll-låsen (CSS `body:has(… .active:not([class*="--hidden"]))` + JS `_POPUP_ACTIVE_SELECTOR`) og toolbar-dimmingen teller ALDRI en selvskjult popup.
   - Er en `--hidden`-popup aktiv uten at noen popup er synlig i 400 ms, vises den igjen (`_popupStackSync`, konsoll: «Popup-sikring»).
   - Endrer du popup-logikk: kjør testflyten med undervelgere (Arbeidstid → etasjevelger, materialvelger → Isolasjon/Festemidler → produktvelger, prosjektvelger → nytt prosjekt) og sjekk at noe alltid er synlig og at scroll virker etter lukking. Bevisste unntak (skjuler ikke det bak): `#confirm-modal`, `#unsaved-modal`, `#action-popup` (meldinger/spørsmål/meny om det man ser på). **Nedtrekkslister** (`.mat-type-dropdown`: typelista, `<select>` som ark) **erstatter vinduet de åpnes fra på telefon** (09-12-2026, bruker: «hva tenker du når en popup åpnes fra en popup?» — to ark stablet): vinduet bak får `.popup-under-dd` (innholdet skjult, den mørke flaten blir), kommer tilbake uendret når lista lukkes, og telefonens tilbake lukker lista først. **Lista viser at den er ett steg inn** (09-12-2026, bruker: «det er ingenting som indikerer at popup 2 er nr 2»; som iPhone/Android): toppen = «‹ <vinduets navn>» oransje øverst + listens tittel under (17/600, venstrejustert som vinduenes tittel), ALLTID to linjer (én linje med tittelen i midten kuttet/brøt ulikt pr. vindu). ‹ = tilbake til vinduet uten endring. `_ddNav(dd, tittel)` (script-ui.js) — ny nedtrekksliste skal kalle den rett før den legges i body. Fra en side (ingen vindu) = bare tittelen. Typelistene ruller (toppen + håndtaket fast). Nettbrett/PC: lista ved feltet, vinduet synlig, bare tittel. **Et ark er aldri en «side»** (`isPage` i `_popupStackSync`): et høyt ark på telefon fyller full bredde og nesten full høyde og ble målt som side → ble aldri skjult bak undervindu/liste (rettet 09-12-2026).

6. **ÉN bredde og SAMME topp — et vindu som åpner et nytt vindu står helt i ro** (27-11-2026, bruker: «jeg hater popuper som hopper opp og ned når en ny popup åpnes. popuper som endrer bredde osv. fiks dette!!»). *På telefon (06-12-2026): alle ark har samme bredde og samme BUNN (hovedregel 0) — bredde/topp/høyde under gjelder dialoger og nettbrett/PC.*
   - **Bredde:** alle vinduer (`.confirm-modal-content`, `.spec-popup-sheet`, `.fakturaadresse-popup-sheet`, `.template-editor-content`) = skjermen − 16 px på hver side, maks `--popup-w` (400 px) — blokken «POPUP-BREDDE» nederst i styles.css overstyrer alle enkeltvinduer. Gi ALDRI et vindu egen bredde. (Før: 300–440 px på PC.)
   - **Høyde (04-12-2026, bruker: «jeg kan ikke trykke på siden engang for å lukke den»):** alle vinduer maks `calc(100% - 2 × --popup-gap-y)` (8 % av skjermhøyden, 16–64 px) — alltid mørk flate å trykke på; lange lister ruller inni. Blokken «POPUP-HØYDE». Vinduer med felt står på tastatur-plassen (forhåndsløftet, regel 7), så for høye vinduer står toppen øverst og den mørke flaten havner under — bevisst, så vinduet ikke hopper når tastaturet åpnes. Gi aldri et vindu egen max-height.
   - **Topp:** åpnes et vindu FRA et annet (POPUP-STABEL), får det samme topp som det forrige (`_popupStackAlign` + `el._stackTop`, toppen måles ved trykk — `_popupMemoNow`). Det flyttes bare opp hvis bunnen ellers går under kanten (`_fitPopupTopAnchor`); det forrige kommer tilbake på samme sted. Vinduets egen forankring/forhåndsløft viker for stabel-toppen. Små spørsmål (#confirm-modal, #unsaved-modal, #action-popup) står midt på som før.
   - **Hold undervinduer lave nok til å få plass under forelderen** (klokkehjulene maks 9 rader, `--wh-h` ≤ 324 px) — ellers må de flyttes opp.
   - **…og like høye som forelderen når de har mer å vise** (29-11-2026, bruker: «vi kan ikke engang se hele urklokken så hvorfor kaste bort innhold for at popupen skal være mindre?»): `_popupStackFill` lar lister med skjult innhold vokse ned til forelderens bunn (klokkehjulene IKKE lenger — 29-11-2026: 5 rader som iPhone, Lunsj + Timer under) (aldri forbi den eller skjermkanten). Vinduer uten skjult innhold strekkes ikke (ingen tomrom). Tilbakestilles når vinduet lukkes.
   - Test: `.claude/popup-audit.js` + mål topp/bredde på forelder → barn → tilbake (Arbeidstid → klokke/montør/etasje) på 354 px og PC.

7. **Mens du skriver (tastatur oppe) — ÉN regel** (28-11-2026, bruker: «vi bruker ingen fast regel. det virker som at det fungerer forskjellig i fra side til side … hva ville Apple ha gjort?»):
   - **ERSTATTET 06-12-2026 av hovedregel 0 (DIALOG + ARK):** på telefon følger arket tastaturet (bunnen rett på tastaturet), og forhåndsløftet (`_popupComputePreLift`) og lært tastaturhøyde er fjernet. Resten av dette punktet (stå i ro / 12 px) gjelder bare dialoger og nettbrett/PC. Historikk: **VINDUET STÅR I RO NÅR TASTATURET ÅPNES — bare tastaturet beveger seg** (29-11-2026, bruker: «posisjon for popup skal ikke endre seg … bare tastatur åpnes»; erstatter regelen fra 28-11 om at bunnen alltid flyttes til 12 px over tastaturet). Vinduer med felt ble plassert VED ÅPNING der de fikk plass over (lært) tastaturhøyde. `_popupKbdSync` lar vinduet stå der det står når det får plass (`_kbdFitsHere`); bare et vindu som ellers ville blitt dekket, flyttes opp til 12 px over tastaturet. Gapet over tastaturet kan derfor være større enn 12 px for små vinduer — det er riktig. Første gang på en enhet (tastaturhøyde ukjent) flytter vinduet seg én gang. **Samme vindu = samme plass overalt** (29-11-2026, bruker: «hvorfor sitter timebok klokke popup lavere enn ordreseddel?»): vinduer med felt står ALLTID på tastatur-plassen (bunnen 12 px over lært tastaturhøyde, anslag 42 % av skjermen når den er ukjent) — også vinduer åpnet fra et annet vindu (forhåndsløftet kan være negativt = flyttes ned). Test: `.claude/popup-kbd-flows.js` skriver «stod i ro»/«FLYTTET», `popup-audit.js` melder «flyttet seg … selv om det fikk plass», `.claude/clock-same-place.js` sammenligner klokka i Ordreseddel og Timebok. **Test ALLTID alle sider der et vindu brukes (Timebok OG ordreseddel), ikke bare der du endret.** **Retter du noe for ett vindu: mål ALLE vinduer.**
   - **Verktøy STÅR IGJEN, men krymper:** `data-kbd-shrink` (klokkehjulene) → **fyller plassen fra vinduets topp ned til tastaturet** (min. 3 rader), full høyde igjen når tastaturet lukkes (`_popupKbdShrink`). **SAMME REGEL SOM LISTENE:** ethvert vindu som må krympe for tastaturet, slutter ~12 px over tastaturet — aldri et tomt gap (28-11-2026: hjulene ble rundet ned til hele rader → 70 px tomt mens Isolasjon hadde 12; bruker: «hvorfor er ikke slike ting konsistent over hele appen?»). popup-audit.js sjekker dette. **Skjul ALDRI hovedinnholdet** (28-11-2026: jeg skjulte hele klokka — bruker: «hva var poenget med å fjerne hele klokken?»).
   - **INGENTING SKJULES mens man skriver — det som ikke får plass, blir rulleinnhold** (29-11-2026, bruker: «å skjule knapper er ikke noe jeg liker, så gjør det som en del av scroll innhold. det gjelder ikke kun her men overalt»; erstatter `data-kbd-hide`, som er fjernet). Vinduer: `_popupKbdSync` gir arket `.popup-kbd` (+ `.popup-kbd-scroll` når det må rulle) → knapperaden (Avbryt/OK/Velg) står fast nederst (sticky), alt annet ruller; feltet rulles fram (søkefelt / `[data-kbd-top]` til toppen); lister med `[data-kbd-fill]` fyller plassen fra feltet ned til knappene (produktvelgerens kolonner). Klokkehjulene skjules heller ikke på små skjermer (vinduet ruller). Helskjermsider: «+ Nytt materiale» er SISTE RAD i lista (`#picker-overlay-list`): kort liste = rett under siste rad (ALDRI skjøvet ned til bunnen med gap — bruker 06-12-2026), lang liste = rull ned til den (ikke lenger festet nederst — 09-12-2026, bruker: «vi kan droppe å ha den fixed på bunn»); tar med søketeksten. Eneste bevisste unntak: opplastings-pillen i Dokumenter (svevende fremdrift over verktøylinja) skjules mens man skriver.
   - **Rulling lukker tastaturet — UNNTATT i et vindu når feltet du skriver i ligger INNE I det du ruller** (29-11-2026, bruker: «da slipper vi å se at tastatur åpnes, lukkes, åpnes, lukkes»). `_kbdScrollKeepsField` (script-ui.js): nærmeste rulleflate under fingeren inneholder feltet med fokus → tastaturet blir (Arbeidstid-dagene, Antall i materialvelgeren, rader i Isolasjon). Feltet utenfor det som ruller (søkefelt over en liste, Timer under klokkehjulene) → lukkes. Sidene (skjemaene) lukker alltid ved rulling (bevisst unntak, godkjent av bruker). **Innhold skal aldri klemmes og kuttes bort i stedet for å rulle** (Arbeidstid: `overflow:hidden`-boksen med dagene krympet av flex → Fredag–Annet borte med tastatur oppe); `popup-audit.js` og `popup-kbd-flows.js` melder «KUTTET». Og når tastaturet lukkes, skal BARE tastaturet bevege seg: `_popupKbdClearContent` slår av arkets overgang til plasseringen er tilbake (ellers gled vinduet inn fra venstre), og `_popupKbdGlideBack` lar vinduet GLI vertikalt tilbake til plassen sin (0,22 s, CSS `translate`) samtidig med tastaturet. **Avbryt/OK står fast** (ett trykk etter at man har tastet — brukeren godtok dette 29-11-2026); alt annet er rulleinnhold, ingenting skjules.
   - **Tastaturets egen ✓-tast lukker tastaturet** (`enterkeyhint="done"` settes automatisk, Enter → blur; blokken «TASTATURETS ✓-TAST» i script-ui.js). ALDRI en egen «lukk tastatur»-knapp i appen. Felt som selv bruker Enter (legg til + skriv neste), kaller `preventDefault`.
   - **SIDER (ikke bare vinduer): det som ruller, skal SLUTTE over tastaturet** (28-11-2026, bruker: «når tastaturet er åpent og jeg scroller helt ned kommer jeg bare frem til FSW … slike ting må fikses på tvers av hele appen!!»). Tre feil ble funnet med `.claude/page-kbd-audit.js` og rettet felles: (1) helskjermsvinduer `.picker-overlay` får `padding-bottom` = tastaturhøyden (bakgrunnen er fortsatt full skjerm); (2) `calculator-modal` manglet i `MODAL_VIEW_IDS` (sider som krympes til plassen over tastaturet) — ny helskjermsside med eget rulleområde → legg den til der; (3) «avstandsholderen» (`_applyKbdSpacer`) ga ALLTID tastatur + 120 px luft — nå bare for dokumentet og for rulleområder som faktisk går bak tastaturet; og verktøylinje-vertens minstehøyde trekker fra det som står under den (`prepareKeyboardToolbarHost`). Sider som ruller som dokument (skjemaene, Hjem, Dokumenter, Timebok, Sjekklister) kan alltid rulles helt ned.
   - **Helskjermsider med lang liste + «nytt»-skjema** (materialvelgeren): «+ Nytt …» er siste rad i lista og ruller med den (09-12-2026) + forslag «+ Nytt … «søketekst»» når søket ikke finner noe; skjemaet åpnes i eget vindu (`openPickerNewMaterial` → materialvinduet). Aldri skjema nederst inne i en rulleliste.

Produkt-undervelgeren (`#kappe-product-picker-overlay`) brukte før ratchet-låsen `_lockPopupSheetHeight`; fra 04-12-2026 (produkter kan lukkes) er den topp-forankret som de andre (låsen ga tomrom når et produkt ble lukket). Låsen brukes fortsatt bare ved bytte av bredde/plate-modus. Animert størrelsesendring er bevisst valgt bort (CSS kan ikke animere `height:auto`; JS-måling er høy risiko mot `applyKeyboardLayout`).

## VIKTIG: Cache-versjon ved hver endring

Brukeren tester appen som PWA på mobil — service worker cacher filer aggressivt. **ALLTID** bump cache-versjoner ved hver kode-endring slik at brukeren får siste versjon:

1. **`service-worker.js`** — øk `CACHE_NAME` (f.eks. `firesafe-v327` → `firesafe-v328`)
2. **`index.html`** — øk versjons-query på alle relevante filer:
   - `<link rel="stylesheet" href="styles.css?v=216">` → `?v=217`
   - `<script src="lang.js?v=118">` → `?v=119`
   - `<script src="script.js?v=148">` → `?v=149`
   - `<script src="script-ui.js?v=183">` → `?v=184`

Bump kun versjonen på filene som faktisk ble endret + service-worker.js.


## Filstruktur

```
/Firesafe-ordreseddel/
├── index.html    - HTML-struktur + Firebase SDK
├── styles.css    - All CSS-styling
├── script.js     - Kjerne-JavaScript + Firebase-integrasjon
├── script-ui.js  - UI-funksjoner, innstillinger, eksport
├── lang.js       - Språkfiler (oversettelser)
├── manifest.json - PWA-manifest
└── CLAUDE.md     - Denne filen
```

## JavaScript-filsplitt (script.js / script-ui.js)

Begge filer deler globalt scope. Ny kode skal plasseres i riktig fil basert på kategori.

**`script.js`** — Kjerne-logikk (lastes først):
- Firebase config, init, auth (IKKE ENDRE)
- Språk/i18n-system (`t()`, `applyTranslations`)
- Modal- og notifikasjonsfunksjoner
- Teksteditor (fullskjerm)
- Hjelpefunksjoner (`formatDate`, `isMobile`, `autoResizeTextarea`)
- Ordrekort-UI og material/enhet-pickers
- Ordrehåndtering (legg til/fjern/toggle/sync)
- `getFormData()` / `setFormData()`
- `validateRequiredFields()`
- `saveForm()`

**`script-ui.js`** — UI-funksjoner (lastes etter script.js):
- Last/administrer lagrede skjemaer
- Sletting, duplisering, eksterne skjemaer
- Maler (templates)
- Innstillinger (ordrenummer, materialer, enheter, standardverdier)
- Eksport/PDF/JPG-funksjoner
- DOMContentLoaded event listeners og sideinit

**Regel: Ny kode plasseres i filen som matcher kategorien. Ved tvil, bruk `script-ui.js`.**

## Dokumenter + AI-svar (serverfunksjon)

- **Dokumenter** (toolbar): arkiv med mapper/undermapper, Bibliotek + Prosjekter, bare admin endrer. Fulltekstsøk: tekst pr. side i `firms/{f}/documents/{id}/text/p*`. Kode: blokkene «DOKUMENTER» i script-ui.js.
- **«Spør AI»** (Hjem-raden + Dokumenter; «Spør dette dokumentet» i fil-menyen) går via serverfunksjonene `askAppStream` (strømmet svar — teksten vises mens den skrives; appen bruker denne) og `askDocs` (vanlig kall, reserve) i mappa **`C:\Users\Igor\Desktop\Firesafe-functions`** (IKKE i denne repoen — publiseres med `FUNCTIONS_DISCOVERY_TIMEOUT=120 firebase deploy --only functions` fra den mappa, se README.txt der). Modell: Sonnet 5.5, **effort medium** (fra low 26-11-2026; bruker: høyere effort er greit så lenge svaret ikke tar ekstremt mye lengre tid). **AI-en ser selve PDF-sidene** (document-blokker med tegninger/tabeller, som når man laster opp i claude.ai): `read_document` sender PDF-sider (maks 60 pr. kall, 150 og 22 MB pr. spørsmål, utdrag via pdf-lib), «Spør dette dokumentet» sender hele PDF-en når den har ≤ 60 sider; andre filtyper og alt over grensene = teksten som før; avviser API-et PDF-ene, byttes de til tekst (`pdfTilTekst`). Leste filer returneres som `res.read` og sendes med i samtalehistorikken (`files`), så oppfølgingsspørsmål kan lese dem igjen. Instruksen (SYSTEM i index.js) er kort og naturlig — ikke legg tilbake lange forbudslister eller stramme lengdekrav (de gjorde AI-en «dum»); den skal følge brukerens rammer («ikke KTL»), velge løsning etter konstruksjon og ikke gjenta et avvist svar. Ikke senk effort eller fjern PDF-lesingen for å spare tid/penger uten å spørre brukeren.
- **Regel (bruker 18-11-2026, justert 26-11-2026): fakta KUN fra appen, med kilde** — aldri internett (ingen web_search/web_fetch). Egen fagkunnskap brukes BARE til å forstå spørsmålet og forklare svaret, aldri som kilde til løsninger, produkter, klasser eller tall (bruker godkjente dette 26-11-2026 etter «AI i appen virker ekstremt dum»: forbudet mot all egen kunnskap gjorde den stiv). Står det ikke i appen: si det. Alt hentes på serveren fra Firestore, ikke fra appen.
- **AI-en søker i HELE appen, men ser NØYAKTIG det brukeren ser i appen (aldri mer):** veiledningen (`functions/app-guide.md`), Dokumenter, egne skjemaer/timebok/innstillinger (`users/{egen uid}`), firmaets prosjekter/materialer/valglister/sjekklister — og BARE for admin: Admin-sidenes data (brukere/tilgang, satser, forslag). «Veldig viktig at montører ikke får opp admin info.» Andres private data leses aldri. Deler som er skrudd av (userAccess.modules) tas ikke med. Hvitelisten står i `korpus()`/`lastFirma()`/`MINE` i index.js.
- **Lesing av filer = på SERVEREN** (`functions/les.js`): `readDocOnUpload` (Storage-trigger, us-east1 = bøttas region) leser hver opplastet fil — tekstlaget i PDF ordrett + AI (Sonnet 5.5) leser ALLE sider og bilder (tabeller som markdown, tekst i bilder, beskrivelse av hver figur) → `text/p*` (samme format) + `figs/f0` (figurliste pr. side, grunnlag for å vise figuren senere). Status på dokumentet: `readStatus`/`aiAt`/`readError`. `readDocNow` (callable, admin) = etterfylling av eldre filer + automatisk nytt forsøk på feilet lesing (høyst 3, ≥ 1 t imellom) fra admins app. Ingen «Les på nytt»/«Bytt fil» i menyen (bruker: «den blir lest en gang så holder ikke det?» / «ny versjon = ny fil»). Bruker: «viktig at den kan også lese bilde … tabell i en pdf». Appen leser bare selv i lokal test.
- **Alle filtyper kan lastes opp (20-11-2026, bruker: «det blir for dumt å ikke kunne laste opp txt, doc, excel osv.»):** serveren leser PDF, bilder (+ HEIC via heic-convert), DOCX (mammoth, bildene til AI-en), DOC (word-extractor), XLSX/XLS/ODS/CSV (SheetJS 0.20.3 fra cdn.sheetjs.com), PPTX/ODT/ODP (jszip), RTF, tekst — `functions/filtyper.js`. «Sider» heter `pageWord` (side/del/lysbilde). Ukjente typer (zip, dwg) → `readNote:'filtype'` = «Ikke søkbar», ikke i admin-varselet. Appen: `_docsKind`/`_docsIcoHtml` (ikon pr. type), `_docsShowOther` (Excel-tabell, Word-HTML renset med `_docsSanitize`, tekst, ellers serverens tekst + «Åpne i annen app»). Storage-regelen `isDoc` tillater alle typer (ny regel må limes inn i konsollen). **«Åpne i annen app» på Android** = dele-arket med selve fila (`_docsShare`) — valgt av bruker 21-11-2026. Intent-lenke (VIEW + filtype) ble prøvd og forkastet: Android tar bare med apper som åpner PDF fra nettlenke (ofte bare Googles visning) → ingen velger, Xodo o.l. aldri med. iPhone/PC: nettleseren.
- **AI-en kjenner HELE arkivet og leser hele filer (bruker 20-11-2026: «jeg liker ikke at den bare leser biter … den burde kjenne alle filer»):** hver fil får et **innholdskort** (`kort`/`kortAt`/`kortVer` på dokumentet; `lagKort`/`kortAlle` i les.js — lages når fila er ferdig lest, eldre filer etterfylles fra admins app via `_docsCardsBackfill` → `readDocNow({kortAlle})`). ALLE kortene står i «ARKIVET» i instruksen ved hvert spørsmål (bufret). Verktøy: `read_document` (hele fila / sideintervall, maks 160k tegn pr. kall, 600k pr. spørsmål), `search_app` (veiledning, egne data, enkeltdetaljer), `list_documents` (fasit for hvilke/hvor mange filer). Søketreff maks 3 sider pr. dokument. Samtalen mellomlagres (flyttende cache-markør).
- **AI-en leser ALT, uansett størrelse (bruker 20-11-2026: «uakseptabelt … AI skal lese alt som er på app … uansett størrelse og filtype»):** ingen terskler som utelater innhold. Innholdskort for alle filer med tekst (≤ 1500 tegn = hele teksten er kortet; store filer kortlegges i deler à 600k tegn og slås sammen). Regneark kuttes ikke. Alle bilder i Word/PowerPoint/OpenDocument til AI-en (bare < 1 kB hoppes over). Lesing pr. spørsmål opptil 2M tegn, 8 runder; «Spør dette dokumentet» sender hele dokumentet opptil 600k tegn. **Feieren `readDocSweep`** (hver 30. min, us-east1 — samme region som bøtta og readDocOnUpload) fullfører partial/pending/feilet lesing og manglende kort (`kortTodo`, høyst 3 forsøk), og kjører `kortAlle` én gang pr. `KORT_VER` (markør i `serverState/feier`) så eldre filer får kort uten at admin åpner appen; kjører :08 og :38, logg «Feiing» {lest, kort, omlest, hoppet} — opplasting setter `readStatus:'pending'`. «Ikke søkbar» = ikke lest (0 tegn, eller < 50 tegn i PDF/bilde uten AI-lesing), aldri «lite tekst». Diagrammer (Excel/Word/PowerPoint/OpenDocument) leses fra fila selv (tittel, type, verdiene som tabell — `diagramTekst` i filtyper.js); bilder i Excel og gamle .doc/.xls hentes ut (CFB-strømmene via SheetJS, hele JPEG/PNG; i .doc/.xls samlet til slutt). `FIL_VER` (les.js) = versjon av fil-leserne: ny versjon → feieren leser ferdige Office-filer på nytt én gang (markør `firms/{f}/serverState/feier`). Kjente grenser: WMF/EMF-tegninger i gamle Office-filer; ZIP/DWG har ingen tekst. Serverbibliotek: pdfjs-dist 6 (ES-modul → `import()`, lukkes med `task.destroy()`), sharp 0.35 — `npm audit` = 0 (20-11-2026).
- **«Forbedre» (AI-tekst, 25-11-2026):** knapp ved Beskrivelse i ordreseddelens bestillinger → serverfunksjonen `improveText` (index.js i Firesafe-functions): Sonnet 5.5 med vanlig tenking og KORT instruks, som i claude.ai — ingen eksempeltekster, ingen lange regel-lister (bruker 25-11-2026). Regler i `FIX_INSTRUKS`: kort, ALL informasjon beholdes, ingenting legges til; bare «-» (aldri – —), aldri «é» (`fixTegn` retter i tillegg). «Ny versjon» = ny formulering av BRUKERENS tekst (forrige forslag sendes som `prev`), «Angre» = tilbake. Egen dagsgrense 300/montør (`aiUsage.fix`). Gjenbrukbar: `_aiFixBtnHtml(kind)` rett etter `<label>` i en `.mobile-field` med `<textarea>` (+ ny `kind` i `FIX_FELT`).
- **Alle brukere** har AI; montører maks 50 spørsmål/dag (`aiUsage/{uid}_{dato}`), admin uten grense. Brukerens private API-kreditt; nøkkelen i Google Secret Manager (`ANTHROPIC_API_KEY`), aldri i appen.
- **Ny funksjon / ny side / endret oppførsel i appen → oppdater `app-guide.md`** (seksjon `## Tittel {#slug}`, `[admin]` på admin-seksjoner, valgfri `Åpne: #hash`) og publiser funksjonen. **Ny samling med brukerdata eller firmadata → legg den inn i `MINE` / `lastFirma()`** med riktig rolle (admin-data → `out.admin`).

## Ny versjon av nettsiden — ingen dra-ned-for-å-oppdatere (21-11-2026)

- **Dra-ned-for-å-oppdatere er AV i hele appen** (`overscroll-behavior-y: contain` på html/body i styles.css). Bruker: et uhell kastet ulagret arbeid i skjemaer/Timebok. Ikke slå det på igjen, og ikke lag en egen dra-ned-funksjon.
- I stedet ser appen selv etter ny versjon (script-ui.js, blokken **«OPPDATERINGER»**): henter `index.html` og sammenligner `?v=`-numrene med filene som kjører. Derfor er det ekstra viktig å bumpe `?v=` ved hver endring (se «Cache-versjon»).
  - **ALDRI popup/banner midt i arbeid** (bruker 22-11-2026: «jeg tviler på at folk som driver å lager sjekklister osv ønsker at en popup dukker opp med en ny oppdatering. slik kan vi ikke ha det»).
  - Ny versjon tas i bruk ved oppstart (henter alltid nyeste), eller stille når appen hentes fram etter ≥ 5 min i bakgrunnen og står på Hjem/liste/Meny uten popup og uten trykk.
  - **Når du går til HJEM tas en ny versjon i bruk med en gang** (30-11-2026, bruker ønsket å slippe Meny › Se etter oppdatering; Hjem har ingen felt, så ingenting kan gå tapt) — `_updOnHome`, kalt fra `showView`. **Meny-ikonet får en oransje prikk** (`#menu-upd-dot`) så snart en ny versjon er klar. Valgt i stedet for dra-ned (som fortsatt er AV). Ellers bare oransje «Ny versjon klar — trykk her» i Meny › «Se etter oppdatering» (`updCheckNow`; ulagrede endringer → vanlig varsel). Sjekkes ved oppstart, ved retur fra bakgrunnen og hvert 15. min.
  - Ny APK: spørsmålet vises på Hjem — rett etter oppstart før brukeren har trykket noe, og når man går til Hjem (én gang pr. versjon pr. økt; aldri midt i arbeid); ellers oransje prikk på Meny + «Ny app-versjon klar — trykk her» i samme Meny-rad. Appen må aldri lukkes for å få spørsmålet.

## Android-appen (Capacitor-skall, 21-11-2026 — bare Android, ikke iPhone)

- Mappa **`C:\Users\Igor\Desktop\Firesafe-app`** (IKKE i denne repoen; se README.txt der). Appen laster nettsiden fra GitHub Pages (`server.url`) → alt som publiseres her kommer i appen også. Ny APK bare når skallet endres.
- **Én kode:** app-forskjellene står i script-ui.js, blokken **«APP (Android-skall)»** (`_IN_APP`). Utenfor appen gjør den ingenting. Inni appen: `navigator.share`/`canShare` erstattes (dele-arket via native `Filer.share`), `<a download>` med blob:/data: fanges (også `a.click()` og jsPDF sin `dispatchEvent`) → Nedlastinger, «Åpne i annen app» = Androids «Åpne med» (`Filer.open`, med «Alltid»), Google/Microsoft-innlogging via telefonen (`_appSignIn`, kalles først i `signInWithGoogle`/`signInWithMicrosoft` i script.js; Microsoft byttes til innloggingstoken hos serverfunksjonen `appLogin`).
- **Ny kode som deler/laster ned:** bruk vanlig `navigator.share` / `<a download>` — da virker den automatisk i appen. Ikke bruk `window.open` på blob-adresser (virker ikke i appen).
- Tastatur: skallet (MainActivity.java) gir WebView samme oppførsel som Chrome med `interactive-widget=resizes-visual` (visualViewport krymper, siden beholder høyden) på WebView ≥ 139; eldre WebView = siden krymper. Statuslinje i sidens grå med mørke ikoner (fra APK 1.4; nettsiden bytter farge med `Filer.statusBar`, `_statusSync` i blokken «HEADER-KANT»; eldre APK = oransje), navigasjonslinje grå. **Capacitors SystemBars-plugin er alltid med og bytter bakgrunnen bak linjene til temaets lyse farge ved oppstart og ved hver rotasjon** → hvite ikoner på hvitt = tom statuslinje (nettbrett, 05-12-2026). `barIcons()` i MainActivity setter derfor både ikoner OG bakgrunn, og kalles etter pluginen (post i onCreate, onResume, onConfigurationChanged) (APK 1.3).
- **Samme størrelse som PWA/Chrome:** WebView følger ellers telefonens skriftstørrelse (tekst større enn i PWA/developer tools → linjer brøt til 3 rader). `MainActivity.fixTextZoom()` låser teksten til 100 % (fra APK 1.2). Statuslinja males i sidens grå av `#app-statusbar` (APP-blokken) når siden ligger under statuslinja. App-ikonet: foreground = maskable-ikonet skalert til 84 % (som Chrome sitt PWA-ikon).
- **Lik visning overalt (bruker 22-11-2026: «det er ingen grunn til at samme enhet skal vises forskjellig på pwa, apk, developer tools»):** samme bredde (DevTools-enheten = bredden Meny viser), samme tekststørrelse (APK: textZoom 100; Chrome: Tekstskalering 100 %), samme skrift (AppRoboto). Ny forskjell mellom PWA/app/DevTools = feil som skal rettes.
- **Developer tools ≠ telefonen hvis bredden er feil:** bekreftet av bruker 22-11-2026 at PWA, app og DevTools ser like ut. Brukerens telefon: **354 px** — test tekst/knapper ved 354 px. DevTools-enheten må ha den bredden OG Android-UA (Windows-UA gir PC-oppførsel).
- Signeringsnøkkelen `firesafe-release.jks` + `keystore.properties` må aldri mistes (da kan appen ikke oppdateres).
- **Oppdateringer — nettside vs. APK (bruker 21-11-2026: «jeg ønsker at jeg blir informert når ny APK må installeres»):**
  - Endringer i denne repoen (HTML/CSS/JS/lang, pushet til GitHub) og i serverfunksjonene kommer **automatisk** i appen — ingen ny APK. Som i PWA-en kan appen måtte lukkes og åpnes igjen (service worker-cachen).
  - **Ny APK trengs BARE når skallet i `Desktop\Firesafe-app` endres:** native kode (MainActivity/FilerPlugin), AndroidManifest (tillatelser), Capacitor-plugins/-versjon, `capacitor.config.json`, ikon/navn/oppstartsbilde, `google-services.json`, signering.
  - **Plikt:** når en endring krever ny APK, si det TYDELIG i svaret (egen linje: «⚠ Krever ny APK»), øk `versionCode` (+1) / `versionName` i `android/app/build.gradle` og kjør `./bygg-apk.sh` i Firesafe-app. Skriptet legger APK-en i `app/Ordreseddel-<nr>.apk` + `app/version.json` i DENNE repoen (og `Firesafe-Ordreseddel.apk` i Firesafe-app). Når brukeren pusher, får appene spørsmålet på Hjem — ved oppstart OG når man går til Hjem (05-12-2026, bruker: «lukk appen helt er uaktuelt»; `_appAskOnHome`, én gang pr. versjon pr. økt; sjekkes hvert 15. min), ellers oransje prikk på Meny + markering i Meny › Se etter oppdatering (`_appCheckUpdate` → native `Filer.install` → Androids installasjonsboks; fra versjon 2 / 1.1 — eldre må installeres manuelt). Krever endringen IKKE ny APK, trenger det ikke nevnes.
  - Mappa `app/` (APK + version.json) skal ligge i repoen og publiseres — ikke slett den. Bare én APK der om gangen (skriptet fjerner gamle).
  - Ny web-kode som trenger en native funksjon som ikke finnes i den installerte APK-en: sjekk at funksjonen finnes før bruk (eldre APK skal ikke krasje), og si fra at ny APK trengs.

## GitHub Pages
Nettsiden hostes på: https://kiicki.github.io/Firesafe-ordreseddel/

## Firebase Console
Prosjekt: firesafe-ordreseddler
URL: https://console.firebase.google.com
