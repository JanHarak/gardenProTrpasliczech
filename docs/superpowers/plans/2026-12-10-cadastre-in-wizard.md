# Výběr zahrady z katastru v průvodci – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Umožnit v onboardingovém průvodci vybrat skutečný pozemek z katastru a založit podle něj zahradu (reálný obrys, rozměry, natočení, stavby).

**Architecture:** Z `CadastreWizard` se vytáhne znovupoužitelné jádro `CadastrePicker` (mapa + hledání + výběr parcel + stavby), které výběr jen hlásí nahoru. Použije ho `/zahrada/nova` (beze změny chování) i krok 1 průvodce. Výběr se přenese přes `WizardInput` do server action `save()`, která přes sdílený helper `insertGardenRow` založí zahradu stejně jako `createGarden`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Supabase (@supabase/ssr), ČÚZK katastrové API routy, Leaflet-like `OrthoMap`.

**Spec:** `docs/superpowers/specs/2026-12-10-cadastre-in-wizard-design.md`

## Global Constraints

- Žádné pomlčky (em dash) v textech; v prose en dash s mezerami nebo dvě věty; v kódu/commitech plain hyphen.
- Žádná DB migrace – všechny sloupce (`gardens.outline/parcels/origin/north_rotation/boundary_approximate`, `garden_items`) už existují.
- Projekt nemá unit test runner. Ověření každého tasku = `npm run typecheck` + `npm run lint` (čistě), plus popsané manuální/živé ověření; finální task navíc `npm run build`.
- Katastrové routy `/api/katastr/*` běží jen pro přihlášené – v průvodci OK.
- Rozměr pozemku 1–999 m na stranu (limit `createGarden`).
- Commity: `git -c commit.gpgsign=false`, zpráva končí `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`. Push přes `GIT_SSH_COMMAND="ssh -i ~/.ssh/id_ed25519_b -o IdentitiesOnly=yes"`.
- RLS regrese `gardens: read` při `INSERT ... RETURNING` je už opravená (migrace `20261210090000`) – zakládání přes `.insert(...).select()` funguje.

## Review Focus

- **Výběr jen klepnutím do mapy bez adresy** (obec `null`): průvodce vyžaduje platnou `location` s neprázdnou obcí, jinak „Vyberte obec" zablokuje dokončení i u platné parcely. → Task 2 (reverse-geokódování středu pozemku).
- **Katastrová zahrada se startovními záhony:** `starterItems` mají souřadnice pro obecné plátno, na reálném obrysu by padly mimo. U `cadastre` se nesmí vložit. → Task 3.
- **`size_category` u katastrové zahrady** je null (skrytý výběr velikosti), musí se odvodit z plochy – jinak selže rada podle velikosti. → Task 3.
- **`/zahrada/nova` po extrakci:** najít parcelu, zobrazit stavby, uložit, redirect do plánovače – chování se nesmí změnit. → Task 1.
- **Fallback obec/PSČ v průvodci:** přepnutí na obec/PSČ a zpět na mapu musí dál zakládat generický obdélník jako dnes. → Task 2.

---

## File Structure

- **Create** `src/app/(app)/zahrada/nova/_components/CadastrePicker.tsx` – sdílené jádro výběru pozemku; emituje `CadastreSelection`.
- **Modify** `src/app/(app)/zahrada/nova/_components/CadastreWizard.tsx` – deleguje výběr na `CadastrePicker`, ponechá „Potvrdit hranice" (název, rozměry, uložení) a režim „rucne".
- **Modify** `src/app/(app)/zahrada/nova/_lib/geo.ts` – případný export `CadastreSelection` + `buildSelection(...)` (nebo v `CadastrePicker.tsx`; volba buildera).
- **Modify** `src/app/(app)/zahrada/nova/actions.ts` – extrakce `insertGardenRow(...)`; `createGarden` ho použije.
- **Modify** `src/app/pruvodce/Wizard.tsx` – krok 1 primárně `CadastrePicker` + odkaz na `LocationStep`; krok 2 skryje velikost při `cadastre`.
- **Modify** `src/app/pruvodce/actions.ts` – `WizardInput += cadastre`, `sanitize` + `save()` persistence přes `insertGardenRow`.

---

### Task 1: Vytáhnout `CadastrePicker`, `/zahrada/nova` beze změny chování

**Files:**
- Create: `src/app/(app)/zahrada/nova/_components/CadastrePicker.tsx`
- Modify: `src/app/(app)/zahrada/nova/_components/CadastreWizard.tsx`
- Modify: `src/app/(app)/zahrada/nova/_lib/geo.ts` (přidat typ + helper; bez změny stávajících exportů)

**Interfaces:**
- Produces:
  ```ts
  type CadastreSelection = {
    width: number; length: number;        // z frame, zaokrouhleno jako dnes (autoW/autoL)
    lat: number; lon: number;             // frame.center
    municipality: string | null; region: string | null; postcode: string | null;
    parcels: { ku: string; kuCode: number; number: string; accuracy: string }[];
    outline: { type: "MultiPolygon"; coordinates: number[][][][] } | null; // localOutline(frame, rings)
    origin: { lat: number; lon: number } | null;  // frame.origin
    northRotation: number;                 // frame.northRotation
    boundaryApproximate: boolean;          // parcels.some(p => p.accuracy !== "DKM")
    buildings: { x: number; y: number; width: number; length: number; needsCheck?: boolean }[];
  };
  // Komponenta
  function CadastrePicker(props: {
    onSelectionChange: (s: CadastreSelection | null) => void; // null = výběr zrušen/neplatný
    initialName?: never;                   // název řeší wrapper, ne picker
    defaultMode?: "mapa" | "adresa" | "parcela";
  }): JSX.Element;
  ```
  Stavby (`buildings`) se počítají stejně jako dnes v `CadastreWizard.saveCadastre` (`localBox` + `needsCheck` podle poměru plochy). `CadastreSelection` se přepočítá při každé změně parcel/staveb/rozměrového override.

- [ ] **Step 1: Vytvořit `CadastrePicker.tsx`** – přesunout z `CadastreWizard` do pickeru: stav a logiku `mode` (jen `mapa|adresa|parcela`), autocomplete adres (`/api/katastr/hledat`, `/api/katastr/poloha`), KÚ+číslo (`/api/katastr/ku`, `/api/katastr/parcela`), `onMapPick`, `goToMyLocation`, detekci staveb (`/api/katastr/budovy`), výpočet `frame`/`autoW`/`autoL`/`approx`, `OrthoMap`, seznam parcel a zaškrtávání staveb. Picker NEobsahuje: pole název, rozměrové inputy pro uložení, tlačítko uložení, režim „rucne". Picker drží vlastní override rozměrů pokud chceš (volitelné) – jinak rozměry hlásí z `frame`. Po každé změně zavolá `onSelectionChange(buildSelection(...) | null)`.

- [ ] **Step 2: Helper `buildSelection`** – v `_lib/geo.ts` nebo v pickeru: z `frame`, `parcels`, `shownBuildings` (jen `keep`), `place` sestaví `CadastreSelection` (stejné mapování jako dnešní `saveCadastre`). Při chybějícím `frame`/`place` vrací `null`.

- [ ] **Step 3: Přepsat `CadastreWizard`** – nahradit výběrovou UI (segmented `mapa/adresa/parcela`, mapa, seznam parcel, stavby) renderem `<CadastrePicker onSelectionChange={setSel} />`. `CadastreWizard` si ponechá: segment „Zadat ručně" (přepíná mezi pickerem a `rucne` formulářem – segment zůstává nad pickerem), pole „Název zahrady", volitelný override rozměrů, tlačítko „Pokračovat v plánovači" a režim „rucne". `saveCadastre` nově čte z `sel: CadastreSelection` místo lokálního stavu a volá `createGarden` jako dnes. `saveManual` beze změny.

- [ ] **Step 4: Typecheck + lint**

Run: `npm run typecheck` a `npm run lint`
Expected: bez chyb.

- [ ] **Step 5: Manuální ověření `/zahrada/nova` (chování nezměněné)** – přihlášený na produkci/dev: (a) režim Adresa → najít „Chotěboř", načte se parcela, zobrazí mapu; (b) klik do mapy přidá/odebere parcelu; (c) zobrazí se navržené stavby, jdou odškrtnout; (d) „Pokračovat v plánovači" založí zahradu a přesměruje; (e) režim „Zadat ručně" uloží podle rozměrů. Vše jako před refaktorem.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(app)/zahrada/nova/_components/CadastrePicker.tsx" "src/app/(app)/zahrada/nova/_components/CadastreWizard.tsx" "src/app/(app)/zahrada/nova/_lib/geo.ts"
git -c commit.gpgsign=false commit -m "Katastr: vytazeni sdilene komponenty CadastrePicker (/zahrada/nova beze zmeny)"
```

---

### Task 2: Krok 1 a 2 průvodce – `CadastrePicker` + `CadastreSelection` ve stavu

**Files:**
- Modify: `src/app/pruvodce/Wizard.tsx`

**Interfaces:**
- Consumes: `CadastrePicker`, `CadastreSelection` (Task 1); `reverseGeocode`, `searchPlaces`, `Place` (`pruvodce/geo.ts`); `LocationStep` (stávající, v témže souboru).
- Produces (lokální typ pro Task 3): rozšíří objekt vracený `input()` o `cadastre: CadastreSelection | null`.

- [ ] **Step 1: Stav `cadastre` + přepínač zdroje v kroku 1** – přidat `const [cadastre, setCadastre] = useState<CadastreSelection | null>(initial.cadastre ?? null)` a `const [locMode, setLocMode] = useState<"katastr" | "obec">(cadastre || !initial.location ? "katastr" : "obec")`. Krok 1: když `locMode === "katastr"`, render `<CadastrePicker onSelectionChange={onCadastre} />` + pod ním odkaz-tlačítko „Zadat jen obec a PSČ" (`setLocMode("obec")`). Když `"obec"`, render dnešní `<LocationStep ...>` + odkaz „Najít pozemek v katastru" (`setLocMode("katastr")`). Fallback cesta při přepnutí na obec nastaví `setCadastre(null)`.

- [ ] **Step 2: `onCadastre(sel)` s reverse-geokódováním obce** – funkce: pokud `sel` je null → `setCadastre(null)` a `setLocation(null)`. Jinak sestav `Place` z `sel`; když `sel.municipality` chybí, zavolej `reverseGeocode(sel.lat, sel.lon)` a doplň `municipality/region/postcode` (fallback na „Vybráno na mapě" ponech location bez obce – „Pokračovat" pak padne na stávající hlášku). Nastav `setCadastre(sel)` a `setLocation(place)`. Pozn.: `reverseGeocode` je async → ošetřit race (ignoruj výsledek, pokud se `sel` mezitím změnil), vzorem jako stávající weather-effekt.

- [ ] **Step 3: Krok 2 skryje velikost při katastru** – v kroku 2, blok „Přibližná velikost" renderovat jen když `!cadastre`. Když `cadastre`, místo něj řádek: `Rozměr z katastru: {fmt(cadastre.width)} × {fmt(cadastre.length)} m` (použij `GARDEN_SIZE_LABELS` jen pro obec cestu). Typ zahrady beze změny.

- [ ] **Step 4: `input()` nese `cadastre`** – do objektu z `input()` přidat `cadastre`. (Server action ho zatím ignoruje – persistence je Task 3.) Typ `WizardInput` se rozšíří v Task 3; do té doby `input()` vrací objekt se `cadastre` navíc (TS: dočasně `as WizardInput` není potřeba, pokud Task 3 půjde hned – jinak rozšiř typ už teď v Task 3 a Task 2 nechej `cadastre` jen v lokálním stavu). Volba buildera: nejčistší je udělat Task 2 a 3 v jednom PR, ale commitovat zvlášť.

- [ ] **Step 5: Typecheck + lint**

Run: `npm run typecheck` a `npm run lint`
Expected: bez chyb.

- [ ] **Step 6: Manuální ověření UI** – v průvodci: (a) krok 1 defaultně ukáže katastrovou mapu; (b) výběr parcely → krok 2 ukáže „Rozměr z katastru: Š × D m", schová výběr velikosti; (c) náhled v pravém sloupci ukáže obec (i u klik-do-mapy bez adresy, díky reverse-geocode) a počasí; (d) odkaz „Zadat jen obec a PSČ" přepne na staré hledání a zpět. Dokončení ještě nezakládá reálnou zahradu (to je Task 3) – stačí ověřit stav/UI.

- [ ] **Step 7: Commit**

```bash
git add src/app/pruvodce/Wizard.tsx
git -c commit.gpgsign=false commit -m "Pruvodce: krok 1 s vyberem z katastru + stav CadastreSelection"
```

---

### Task 3: Persistence výběru v `save()` + sdílený `insertGardenRow`

**Files:**
- Modify: `src/app/pruvodce/actions.ts`
- Modify: `src/app/(app)/zahrada/nova/actions.ts`

**Interfaces:**
- Consumes: `CadastreSelection` (Task 1) – importovat typ (z `_lib/geo.ts` nebo pickeru, kde je definován).
- Produces:
  ```ts
  // zahrada/nova/actions.ts – sdílené vložení řádku zahrady + staveb
  async function insertGardenRow(
    supabase: SupabaseClient<Database>,
    userId: string,
    g: {
      name: string; width: number; length: number;
      lat: number | null; lon: number | null;
      municipality: string | null; postcode: string | null;
      sizeCategory: Database["public"]["Enums"]["garden_size"] | null;
      parcels?: ...; outline?: ...; origin?: ...; northRotation?: number;
      boundaryApproximate?: boolean;
      buildings?: { x: number; y: number; width: number; length: number; needsCheck?: boolean }[];
    },
  ): Promise<{ id: string } | { error: string }>;
  ```
  `insertGardenRow` vloží řádek do `gardens` (`.insert(...).select("id").single()`) a při `buildings.length` i řádky do `garden_items` (mapování jako dnešní `createGarden`). Neřeší `preferences`/`redirect`/`revalidate` – to zůstává volajícím.

- [ ] **Step 1: Extrahovat `insertGardenRow`** – z `createGarden` vytáhnout vložení `gardens` + `garden_items` do `insertGardenRow`. `createGarden` ho zavolá (dims z inputu, `sizeCategory: sizeCategory(width*length)`), pak udělá `preferences.update` + `revalidate` + `redirect` jako dnes. Chování `createGarden` navenek nezměněné.

- [ ] **Step 2: `WizardInput += cadastre` a `sanitize`** – `pruvodce/actions.ts`: do `WizardInput` přidat `cadastre: CadastreSelection | null`. V `sanitize` přidat `cadastre`: platná jen když `width/length` v 1–999 a `Number.isFinite(lat/lon)`; ořež `parcels` ≤ 20, `buildings` ≤ 30, `outline` JSON < 200 000 znaků (jako `zahrada/nova`); jinak `null`.

- [ ] **Step 3: `save()` použije katastr** – v `pruvodce/actions.ts save()`, větev nové zahrady (`else` kde se dnes `insert`uje): když `v.cadastre` není null, zavolat `insertGardenRow` s `width/length/lat/lon/municipality/postcode` z `v.cadastre`, `sizeCategory: sizeCategory(v.cadastre.width*v.cadastre.length)`, a `parcels/outline/origin/northRotation/boundaryApproximate/buildings` z `v.cadastre`; `starterItems` **nevkládat**. Když `v.cadastre` je null, zachovat dnešní chování (generický obdélník + `starterItems`). Pozn.: `sizeCategory` je stejná logika jako v `zahrada/nova` – importovat/sdílet, ne duplikovat.

- [ ] **Step 4: Typecheck + lint + build**

Run: `npm run typecheck`, `npm run lint`, `npm run build`
Expected: bez chyb; build projde (typed routes OK).

- [ ] **Step 5: Živé ověření celého toku** – přihlášen jako testovací uživatel: projít průvodce s výběrem reálné parcely → Dokončit. Ověřit, že zahrada vznikla se správnými `width_m/length_m`, `outline` (ne null), `parcels`, `size_category` odvozenou z plochy, a že `garden_items` obsahuje jen stavby z katastru (`source="cadastre"`), žádné starter záhony. Ověřit lze dotazem přes REST (anon login + `select`) nebo otevřením plánovače (ukáže reálný obrys + dům). Pak ověřit fallback: nový uživatel, cesta obec/PSČ → generický obdélník + starter objekty jako dnes.

- [ ] **Step 6: Commit**

```bash
git add src/app/pruvodce/actions.ts "src/app/(app)/zahrada/nova/actions.ts"
git -c commit.gpgsign=false commit -m "Pruvodce: zalozeni zahrady z katastru (sdileny insertGardenRow)"
```

---

### Task 4: Deploy a smoke test

**Files:** žádné změny kódu (jen push + ověření).

- [ ] **Step 1: Push**

```bash
GIT_SSH_COMMAND="ssh -i ~/.ssh/id_ed25519_b -o IdentitiesOnly=yes" git push origin main
```

- [ ] **Step 2: Počkat na Vercel deploy a smoke test** – ověřit, že `/pruvodce` a `/zahrada/nova` na produkci odpovídají (HTTP 200/307 podle přihlášení), žádná 500. Nahlásit uživateli, co nelze ověřit bez proklikání (vizuál mapy v průvodci), a požádat o kontrolu živého toku.

---

## Self-Review

**Spec coverage:** Krok 1 katastr primární (Task 2) ✓; plná data do zahrady (Task 3) ✓; fallback obec/PSČ (Task 2) ✓; skrytí velikosti v kroku 2 (Task 2) ✓; sdílené jádro bez duplikace (Task 1) ✓; `/zahrada/nova` beze změny (Task 1) ✓; bez migrace ✓. Omezení (re-run nevkládá stavby) – `save()` update větev zůstává jak je, stavby jen v insert větvi (Task 3), tedy splněno bez další práce.

**Review Focus pokrytí:** map-only bez obce → Task 2 Step 2; žádné starter záhony → Task 3 Step 3+5; size_category z plochy → Task 3 Step 3+5; /zahrada/nova beze změny → Task 1 Step 5; fallback obec/PSČ → Task 2 Step 6.

**Type consistency:** `CadastreSelection` definován v Task 1, konzumován v Task 2 (stav) a Task 3 (import). `insertGardenRow` signatura v Task 3 Interfaces, volán z `createGarden` i `save()`. `sizeCategory` sdílena, ne duplikována.

**Proporce:** Plán popisuje rozhraní a ověření, ne těla funkcí; těla píše implementátor podle existujících vzorů (`CadastreWizard`, `createGarden`).
