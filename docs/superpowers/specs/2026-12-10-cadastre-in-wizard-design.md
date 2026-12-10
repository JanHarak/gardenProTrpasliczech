# Výběr zahrady z katastru v průvodci – návrh

Datum: 2026-12-10
Stav: návrh ke schválení

## Záměr a proč

Onboardingový průvodce (`src/app/pruvodce`) dnes v kroku 1 řeší jen obec/PSČ
kvůli počasí a samotnou zahradu zakládá až na konci jako obecný obdélník
podle typu a velikosti. Uživatel chce v průvodci možnost vybrat rovnou svůj
skutečný pozemek z katastru, takže po dokončení onboardingu už plánovač
ukazuje reálný obrys, rozměry a stavby – ne prázdný obdélník.

Kompletní katastrový výběr už v appce existuje jako `CadastreWizard`
(`src/app/(app)/zahrada/nova`). Cílem je toto jádro znovupoužít v průvodci,
ne psát podruhé.

## Rozhodnutí uživatele

- **Hloubka:** plná zahrada z katastru – přenést skutečný obrys, rozměry,
  natočení a stavby do založené zahrady.
- **Krok 1:** katastr jako hlavní cesta. Mapa/hledání pozemku je primární
  způsob; „zadat jen obec/PSČ" je menší sekundární odkaz (fallback pro
  balkon/terasu a pozemky bez digitální katastrální mapy).

## Cíle

- V kroku 1 průvodce je primární výběr pozemku z katastru (adresa / číslo
  parcely / klepání do letecké mapy), stejné schopnosti jako na
  `/zahrada/nova`.
- Výběr z katastru se přenese až do uložení: nová zahrada vznikne se
  skutečným `outline`, `parcels`, `origin`, `north_rotation`,
  `boundary_approximate`, rozměry a navrženými stavbami (`garden_items`).
- Rychlá cesta obec/PSČ (dnešní `LocationStep`) zůstává dostupná jako
  fallback a chová se jako dnes (počasí + obecný obdélník z typu+velikosti).
- Krok 2 (Zahrada): když je vybraný pozemek z katastru, skryje se volba
  „velikost" (rozměr je známý) a ukáže se „Rozměr z katastru: Š × D m". Typ
  zahrady (dům/chata/osada/balkon) zůstává – ovlivňuje rady a startovní
  objekty.
- Žádná duplikace katastrové logiky: sdílená komponenta pro průvodce i
  `/zahrada/nova`.

## Ne-cíle / co nechceme

- Neměníme katastrové API routy (`/api/katastr/*`) ani `OrthoMap`.
- Neměníme chování `/zahrada/nova` navenek (pořád najde pozemek, založí
  zahradu, přesměruje do plánovače).
- Neřešíme znovupřenos staveb při opakovaném průchodu průvodce („Dokončit
  později" → návrat): stavby z katastru se vkládají jen při prvním založení
  zahrady (viz Omezení).
- Nemigrujeme databázi – všechny potřebné sloupce na `gardens`
  (`outline`, `parcels`, `origin`, `north_rotation`, `boundary_approximate`)
  i `garden_items` už existují.

## Omezení

- Katastrový výběr běží jen pro přihlášené (routy `/api/katastr/*` mají
  `requireUser`). V průvodci je uživatel přihlášený, takže OK.
- Katastr je čistě český (ČÚZK). Fallback obec/PSČ pokrývá zbytek.
- Pozemek musí být 1–999 m na stranu (stávající limit `createGarden`).
- Pozor na RLS regresi z 2026-12-10: zahrada se zakládá přes
  `insert(...).select()`; policy `gardens: read` už je opravená
  (`20261210090000`), takže RETURNING funguje.

## Zvažované přístupy (jak to postavit)

**A – Vytáhnout sdílený `CadastrePicker` (doporučeno, zvoleno).**
Z `CadastreWizard` se vytáhne jádro (přepínač adresa/parcela/mapa, `OrthoMap`,
výběr parcel, detekce staveb, výpočet `frame`/rozměrů) do komponenty
`CadastrePicker`, která výběr nevkládá do DB, ale hlásí ho nahoru přes
`onConfirm(selection)`. Použije ji jak `/zahrada/nova` (obalí ji polem názvu +
tlačítkem „Pokračovat v plánovači"), tak krok 1 průvodce (uloží výběr do stavu
a pokračuje dalším krokem). Bez duplikace; dotkne se funkční komponenty, ale
pod kontrolou (chování `/zahrada/nova` se nemění).

**B – Vložit `CadastreWizard` v „select" režimu.** Přidat `CadastreWizard` prop
`onSelect`; když je předán, skryje název+uložení a místo `createGarden` zavolá
`onSelect`. Méně přesouvání kódu, ale komponenta se stane dvojúčelovou a
zamotanější; dvě větve chování v jednom velkém souboru.

**C – Samostatný nový krok.** Krok 1 nechat, přidat nový volitelný krok
„Pozemek z katastru". Delší flow, jasnější oddělení, ale nespas plní zadání
„katastr jako hlavní cesta v kroku 1".

Zvoleno **A**: nejlepší poměr čistoty a znovupoužití, odpovídá volbě „katastr
jako hlavní cesta".

## Návrh řešení

### Sdílená komponenta `CadastrePicker`
`src/app/(app)/zahrada/nova/_components/CadastrePicker.tsx` (nebo
`src/components/...` pokud se ukáže vhodnější sdílené umístění).

- Obsahuje: přepínač režimů `mapa | adresa | parcela`, autocomplete adres/KÚ,
  `OrthoMap`, seznam vybraných parcel, detekci a zaškrtávání staveb z RÚIAN,
  výpočet `frame` (rozměry, `origin`, `northRotation`, `boundaryApproximate`).
- Neobsahuje: pole „Název zahrady", ruční rozměry pro uložení, tlačítko
  uložení, ani režim „rucne" (ten zůstává věcí wrapperu).
- Emituje `CadastreSelection` přes `onChange`/`onConfirm`:

```ts
type CadastreSelection = {
  width: number;
  length: number;
  lat: number;              // střed pozemku
  lon: number;
  municipality: string | null;
  region: string | null;    // kraj (doplní se reverse-geokódováním, viz níže)
  postcode: string | null;
  parcels: { ku: string; kuCode: number; number: string; accuracy: string }[];
  outline: { type: "MultiPolygon"; coordinates: number[][][][] } | null;
  origin: { lat: number; lon: number } | null;
  northRotation: number;
  boundaryApproximate: boolean;
  buildings: { x: number; y: number; width: number; length: number; needsCheck?: boolean }[];
};
```

### `/zahrada/nova` (beze změny chování)
`CadastreWizard` se přepíše tak, že výběrovou část deleguje na `CadastrePicker`
a ponechá si vrstvu „Potvrdit hranice" (název, úprava rozměrů, uložení přes
`createGarden` + redirect) a režim „rucne".

### Průvodce – krok 1 (`Wizard.tsx`)
- Primárně se renderuje `CadastrePicker`. Pod ním sekundární odkaz
  „Zadat jen obec a PSČ", který přepne na stávající `LocationStep`.
- Výběr parcely:
  - uloží `cadastre: CadastreSelection` do stavu,
  - zároveň nastaví `location` (obec/kraj/PSČ/lat/lon ze středu pozemku), aby
    fungoval náhled počasí i souhrn,
  - umožní „Pokračovat".
- **Chybějící obec (výběr jen klepnutím do mapy).** Picker nemusí mít
  `municipality` (klik do mapy bez adresy → `CadastreWizard` dnes dává
  „Vybráno na mapě", obec null). Protože krok 1 i `completeOnboarding`
  vyžadují platnou `location` s neprázdnou obcí, picker po výběru **reverse-
  geokóduje střed pozemku** (`reverseGeocode` z `pruvodce/geo.ts`, stejně jako
  cesta „Moje poloha") a doplní `municipality`/`region`/`postcode`. Teprve pak
  nastaví `location`. Když reverse-geokódování selže, zůstane obec null a UI
  nabídne doplnit obec přes fallback obec/PSČ (tj. „Pokračovat" je blokováno
  stejnou hláškou jako dnes). Žádné uvolňování validační brány.
- Fallback obec/PSČ: nastaví `location`, `cadastre = null` (jako dnes).

### Průvodce – krok 2 (`Wizard.tsx`)
- Typ zahrady beze změny.
- Když `cadastre !== null`: skrýt výběr velikosti, místo něj informační řádek
  „Rozměr z katastru: Š × D m". Když `cadastre === null`: velikost jako dnes.

### Datový tok do uložení (`pruvodce/actions.ts`)
- `WizardInput` rozšířit o `cadastre: CadastreSelection | null`.
- `sanitize()` ověří a ořízne `cadastre` (rozměry 1–999, limity bodů, počet
  parcel ≤ 20, staveb ≤ 30) – obdobně jako `createGarden`.
- `save()`, větev nové zahrady (`insert`): když je `v.cadastre` přítomná,
  použít její `width/length/lat/lon/municipality/postcode` a přidat
  `outline/parcels/origin/north_rotation/boundary_approximate`; po založení
  vložit stavby do `garden_items` (stejné mapování jako `createGarden`:
  malá stavba → `shed`, jinak `house`, `source: "cadastre"`, atd.). Když
  `cadastre` chybí, chová se přesně jako dnes.
- **Startovní objekty (`starterItems`).** Dnešní větev nové zahrady vždy vloží
  `starterItems(type, size)` (záhony, cesta, kompost) s **napevno danými
  souřadnicemi pro obecné plátno** `gardenDimensions`. U katastrové zahrady je
  skutečný obrys jiný, takže by tyto objekty padly mimo pozemek / na náhodná
  místa. Proto: **když je `cadastre` přítomná, `starterItems` se NEVKLÁDAJÍ** –
  zahrada dostane jen skutečné stavby z katastru (shoduje se s chováním
  `createGarden`). Záhony si uživatel rozmístí v plánovači na reálném obrysu.
- **`size_category` u katastrové zahrady.** Protože se v kroku 2 skryje výběr
  velikosti, `v.size` je null. V katastrové větvi se `size_category` odvodí ze
  skutečné plochy `sizeCategory(width*length)` (jako v `createGarden`), ne z
  prázdného `v.size`. Rozměry zahrady jdou z katastrového `frame`. (Toto je
  další důvod pro sdílený helper `insertGardenRow` – odvození plochy pak padne
  samo a nehrozí, že `size_category` zůstane null.)
- Aby se logika nevětvila na dvou místech, vytáhnout vkládání řádku zahrady +
  staveb do sdíleného serverového helperu (např.
  `src/app/(app)/zahrada/nova/actions.ts` export `insertGardenRow(...)`),
  který volá `createGarden` i `save()`. (Alternativně – pokud se to ukáže
  jako přehnané – zduplikovat ~15 řádků vkládání staveb; volba buildera.)

### Omezení (vědomá)
- Opakovaný průchod průvodce po „Dokončit později": pokud už zahrada
  existuje, `save()` jde větví `update`. Katastrový výběr v této větvi
  aktualizuje polohu/rozměry/outline/parcels, ale **stavby se znovu
  nevkládají** (prevence duplikátů). To je přijatelné – hlavní scénář je
  první založení. Builder to v UI nemusí zvlášť řešit.
- Balkon/terasa: katastr pro ně nedává smysl; uživatel použije fallback
  obec/PSČ. Když přesto vybere parcelu a pak typ „balkon", rozměry z katastru
  se použijí (neřešíme zvlášť).

## Co zbývá na buildera

- Přesné umístění a název souboru sdílené komponenty.
- Zda zavést sdílený serverový helper `insertGardenRow` nebo malou duplikaci.
- Drobné UI detaily kroku 1 (jak nenásilně nabídnout přepnutí na obec/PSČ a
  zpět zpátky na mapu), aby zůstala přístupnost (focus, aria) na úrovni
  stávajícího `CadastreWizard`.
- Texty (CZ), ikony, a že náhled počasí/souhrn fungují i pro katastrovou větev.
```
