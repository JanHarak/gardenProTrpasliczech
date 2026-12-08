# Sdílení zahrady s dalšími uživateli – návrh

Datum: 2026-12-07
Autor návrhu: Jan Harák (rozhodnutí delegováno), sepsal Claude

## Záměr a proč

Uživatel chce sdílet svou zahradu s dalšími lidmi, aby ji mohli společně
spravovat. Hlavní použití: **rodina** (partner/děti spravují jednu zahradu)
a **komunitní zahrádky** (víc lidí k jednomu pozemku). V obou případech se
sdílí celý pozemek, ne jednotlivé části odděleně.

## Cíle

- Vlastník může pozvat dalšího uživatele ke konkrétní zahradě.
- U každého pozvaného jde zvolit roli: **viewer** (čtení) nebo **editor** (čtení + úpravy).
- Pozvání probíhá **odkazem**, který pozvaný po přihlášení přijme.
- Sdílená zahrada se pozvanému objeví v přepínači zahrad a může s ní pracovat
  podle role (objekty, výsadby, deník té zahrady, kalendář té zahrady).
- Vlastník vidí seznam členů a může přístup odebrat.

## Ne-cíle (pro tuto verzi)

- **Oddělené sdílení deníku / kalendáře nezávisle na zahradě.** Obojí patří ke
  konkrétní zahradě; sdílí se s ní jako celek. (Uživatel původně zvolil oddělené,
  ale pro rodinu/komunitu je celek jednodušší, srozumitelnější a bezpečnější –
  rozhodnutí delegováno.)
- Jemná práva na úrovni jednotlivých objektů (např. „tenhle záhon smí jen Pepa").
- Přenos vlastnictví zahrady na jiného uživatele.
- Veřejný read-only odkaz `/sdileni/[token]` zůstává beze změny (jiný účel:
  anonymní náhled; tohle jsou jmenovití spolupracovníci s účtem).

## Anti-cíle (co by byl neúspěch, i kdyby to „fungovalo")

- **Únik dat mezi uživateli.** Člen nesmí nikdy vidět data zahrad, ke kterým
  nebyl pozván. RLS musí být správně na všech zahradou-vázaných tabulkách.
- Pozvánkový odkaz, který by po „vypršení" nebo odebrání stále fungoval.
- Rozbití stávajícího chování pro uživatele bez sdílení.

## Omezení / realita datového modelu (zjištěno z kódu)

- `gardens.user_id` = vlastník. `garden_items` → `garden_id`, `plantings` →
  `garden_item_id`. RLS už jede přes `private.owns_garden` / `private.owns_item`.
- `tasks` i `journal_entries` mají `user_id` (autor) **i** `garden_id`. RLS je dnes
  jen `user_id = auth.uid()`.
- **Úkoly (kalendář) se generují per uživatel** (`ensureTasks`, unikát
  `(user_id, garden_id, source_key)`). Sdílení kalendáře = člen vidí úkoly dané
  zahrady; generované úkoly zůstávají per uživatel, ale jsou viditelné členům.
- **Fotky deníku** jsou ve storage ve složce `user_id/...` a storage RLS je dnes
  „jen vlastní složka". Sdílený člen by cizí fotky bez úpravy neviděl → řešíme
  servírováním přes server s kontrolou členství (viz Fáze 3).

## Zvažované přístupy

1. **Sdílení celé zahrady, členství + role (ZVOLENO).** Nová tabulka
   `garden_members(garden_id, user_id, role)`. RLS rozšířena o „vlastník NEBO
   člen". Jednoduchý mentální model, sedí na rodinu i komunitu, nejmenší plocha
   pro chybu v zabezpečení.
2. Oddělené sdílení zahrada/deník/kalendář zvlášť. Nejflexibilnější, ale 3×
   více RLS cest a matoucí sémantika (deník bez zahrady). Zamítnuto jako
   zbytečně složité a rizikové pro bezpečnost.
3. Jen read-only rozšíření stávajícího `share_token`. Nesplňuje „úpravy" ani
   „role podle osoby". Zamítnuto.

## Jak to postavíme

### Datová vrstva (Fáze 1)

Nové tabulky:
- `garden_members (garden_id, user_id, role, created_at, invited_by)`,
  PK `(garden_id, user_id)`, `role` enum `garden_role` = `viewer` | `editor`.
- `garden_invites (id, garden_id, token unique, role, created_by, expires_at,
  accepted_by, accepted_at, created_at)` – jednorázová/časově omezená pozvánka.

RLS pomocné funkce (security definer, `search_path=''`), aby se předešlo
rekurzivní RLS a nekonečným joinům:
- `private.garden_access(g uuid) returns text` → `'owner' | 'editor' | 'viewer' | null`.
- `private.can_view_garden(g uuid) returns boolean` → access is not null.
- `private.can_edit_garden(g uuid) returns boolean` → access in ('owner','editor').
- `private.owns_item` rozšířit o členství (view/edit varianty přes garden přístup).

Přepis RLS (vlastník NEBO člen podle role):
- `gardens`: select = can_view; update = can_edit; delete = **jen owner**;
  insert = jen vlastní (beze změny).
- `garden_items`, `plantings`: select = can_view; zápisy = can_edit.
- `tasks`: select = `own OR can_view_garden`; insert/update = editor (nebo vlastní);
  delete = vlastní nebo editor.
- `journal_entries`: select = `own OR can_view_garden`; insert = can_edit;
  update/delete = **jen autor** (cizí zápisy se neupravují).
- `preferences.selected_garden_id`: povolit i sdílenou zahradu (can_view).

RPC (security definer, autorizace uvnitř):
- `create_garden_invite(garden_id, role, ttl)` – jen owner; vrátí token.
- `accept_garden_invite(token)` – přihlášený; vloží člena, označí přijato.
- `list_garden_members(garden_id)` / `remove_garden_member(garden_id, user_id)` –
  jen owner. `revoke_garden_invite(id)` – jen owner.

### Aplikační vrstva (Fáze 2)

- `getAppContext` / načítání zahrad: přidat zahrady sdílené se mnou (přes
  `garden_members`), u každé nést roli. Přepínač zahrad je ukáže (odliší „sdílená").
- Respektovat roli v UI: viewerovi skrýt editační ovládání (plánovač, nové
  zápisy, úkoly). Server-side zápisy stejně chrání RLS.

### UI (Fáze 3)

- Sekce **Sdílení** (v nastavení zahrady / nastavení): vytvořit pozvánkový
  odkaz s rolí, seznam členů + odebrání, seznam aktivních pozvánek + zrušení.
- Stránka `/pozvanka/[token]`: po přihlášení ukáže „Zahrada X tě zve jako
  editor/viewer" + tlačítko Přijmout → `accept_garden_invite`.
- **Fotky sdíleného deníku:** server vygeneruje podepsané URL přes admin klienta
  až po ověření `can_view_garden`; jinak storage RLS zůstává „jen vlastní složka".

## Zpětná kompatibilita

Všechny změny jsou aditivní. Dokud nikdo nevytvoří pozvánku a nikdo ji
nepřijme, `garden_members` je prázdná a nové RLS politiky se chovají shodně se
stávajícími (owner = jako dnes). Nasazení DB vrstvy je proto bezpečné samo o sobě.

## Co zbývá na builderovi

- Přesné názvy sloupců/akcí UI a umístění sekce Sdílení (nastavení zahrady vs. globální).
- TTL pozvánky (návrh: 14 dní, zrušitelná kdykoli).
- Zda editor smí i přidávat/odebírat objekty v plánovači (návrh: ano).
