
# ZahradniCzech – podklady pro implementaci
2026-11-29 · 
ZahradniCzech je webová aplikace pro české zahrádkáře, která se chová jako zahrádkářský deník: spojuje plánovač zahrady, kalendář prací, katalog plodin a počasí s upozorněními. Podkladem pro tento dokument je schválený vizuální směr A („Čistý přehled“) na Design plátně ZahradniCzech; každá obrazovka má desktopovou a mobilní verzi.
## Přehled produktu
Cílový uživatel je hobby zahrádkář v ČR, od začátečníka po zkušeného. Používá aplikaci hlavně z telefonu přímo na zahradě a z počítače při plánování.
Hlavní moduly MVP:
- 
Přehled – denní dashboard: datum a svátek, počasí, upozornění, doporučené úkoly na dnes.
- 
Deník – zápisy s typem, záhonem, fotkou a automaticky připojeným počasím.
- 
Plánovač zahrady – mapa v metrové mřížce, záhony a objekty, 2D/3D, roční období, kontrola sousedů a střídání plodin.
- 
Plodiny – katalog s termíny výsevu a sklizně, detail plodiny s návodem pěstování.
- 
Kalendář – měsíční a roční pohled, vrstvy úkolů, jmeniny, státní svátky, počasí a fáze Měsíce.
- 
Účet – registrace e-mailem nebo přes Google, průvodce po registraci, nastavení a profil.
Všechny moduly jsou propojené: úkol z kalendáře je i v přehledu, splněný úkol se může propsat do deníku a plodina v záhonu odkazuje na svůj detail.
Aplikace je od začátku responzivní web s instalací jako PWA, nativní aplikace se nepřipravuje.
## Design systém
Vzhled je čistý, bílý se zelenými prvky; písmo Plus Jakarta Sans (Google Fonts) v řezech 400–800. Hodnoty níže jsou převzaté přímo z návrhů a doporučujeme je zavést jako design tokeny.
### Barvy
 | 
Token | 
Hodnota | 
Použití
 | 
color-primary | 
#2E7D32 | 
Logo, hlavní tlačítka, aktivní stavy, odškrtnuté úkoly
 | 
color-primary-dark | 
#1F5F24 | 
Text na světle zeleném podkladu, hover odkazů
 | 
color-primary-tint | 
#EEF6EF | 
Aktivní položka menu, zvýraznění, vybraný den
 | 
color-ink | 
#17251A | 
Hlavní text
 | 
color-muted | 
#5B6B5E | 
Sekundární text, popisky (kontrast 5,6 : 1 na bílé)
 | 
color-border | 
#E2EBE3 | 
Okraje karet a oddělovače
 | 
color-surface | 
#FFFFFF | 
Karty, panely
 | 
color-background | 
#FAFCFA | 
Pozadí obsahu
 | 
color-warning-bg / text | 
#FFF4E5 / #6B3A00 | 
Upozornění na mráz a počasí
 | 
color-danger | 
#9A3412 | 
Chyby formulářů, mazání účtu, státní svátky
 | 
color-frost | 
#1F5FA8 | 
Záporné teploty
Typy úkolů a zápisů mají pevné dvojice podklad / text: Výsev #E9F5D8 / #3F6212, Sklizeň #FCE7D4 / #7A3A0B, Péče #DCE8F5 / #1D4A7A, Pozorování a vlastní úkoly #ECE4F6 / #4E3380, Práce #E3F1E4 / #1F5F24.
### Typografie
 | 
Styl | 
Velikost a řez
 | 
Nadpis stránky | 
26–34 px (clamp), 800, letter-spacing −0,02 em
 | 
Nadpis karty | 
17 px, 700
 | 
Text | 
15 px, 400–600, řádkování 1,5–1,6
 | 
Popisek | 
13 px, muted
 | 
Štítek | 
11–12 px, 700
### Rozměry a komponenty
- 
Rádiusy: karty 16 px, tlačítka a pole 10–12 px, štítky a filtry 999 px (pilulky).
- 
Rozestupy: mřížka 4 px; mezery mezi kartami 16–20 px, vnitřní okraj karet 18–22 px.
- 
Dotykové cíle: minimálně 44 × 44 px u všech tlačítek, odkazů a položek seznamu.
- 
Tlačítko primární: zelené #2E7D32, bílý text, výška 44–52 px. Sekundární: bílé s okrajem #D5E2D7.
- 
Přepínač (switch): 52 × 32 px, zapnuto #2E7D32, vypnuto #C9D6CB, role="switch" a aria-checked.
- 
Segmentový přepínač: šedý podklad #F2F6F2, vybraná položka bílá se stínem, nebo zelená výplň u hlavních přepínačů (2D/3D, Měsíc/Rok).
- 
Zaškrtávací úkol: čtverec 22 px, rádius 7 px; splněný = zelená výplň s fajfkou a přeškrtnutý text.
- 
Ikony: liniové SVG, tah 1,8–2 px, žádné emoji.
- 
Logo: zelená dlaždice se stylizovaným listem a slovní značka „ZahradniCzech“ v #2E7D32, 21–22 px, řez 800.
### Tmavý motiv
Tmavý motiv přepíná stejné tokeny na tmavé hodnoty; obrazovky se nenavrhují zvlášť. Výchozí volba je Podle systému.
 | 
Token | 
Světlý | 
Tmavý
 | 
color-background | 
#FAFCFA | 
#0F1712
 | 
color-surface | 
#FFFFFF | 
#16201A
 | 
color-border | 
#E2EBE3 | 
#2A3A2F
 | 
color-ink | 
#17251A | 
#E6EEE7
 | 
color-muted | 
#5B6B5E | 
#9FB2A4
 | 
color-primary | 
#2E7D32 | 
#5DBB63 (text na něm #0F1712)
 | 
color-primary-tint | 
#EEF6EF | 
#1E3A24
 | 
color-warning-bg / text | 
#FFF4E5 / #6B3A00 | 
#3A2A12 / #F5C98A
 | 
color-danger | 
#9A3412 | 
#F08A65
 | 
color-frost | 
#1F5FA8 | 
#7FB3F0
Barvy objektů v plánovači a štítky typů úkolů dostanou v tmavém motivu tlumenější podklad se světlým textem; kontrast textu minimálně 4,5 : 1 ověřit u každé dvojice.
## Informační architektura a navigace
Aplikace má 10 obrazovek; každá má desktopovou verzi (1280 px) a mobilní verzi (390 px). Přehled je rozcestník, ze kterého vede menu do všech modulů.
Desktop: boční menu Přehled · Deník · Plánovač zahrady · Plodiny · Kalendář · Počasí · Tipy a triky, dole karta uživatele vedoucí do Nastavení. Mobil: spodní lišta Přehled · Deník · Zahrada · Plodiny · Více, kde Více obsahuje profil, nastavení, kalendář, počasí a tipy. Mezi moduly vedou i přímé odkazy: z kalendáře a plánovače do deníku, z plánovače do detailu plodiny a z detailu plodiny do plánovače.
## Úvod, přihlášení a průvodce
Nepřihlášený uživatel vidí úvodní stránku; registrace vede přes průvodce ve čtyřech krocích na přehled nebo do plánovače. Artboardy: úvod, přihlášení, průvodce (mobilní varianty s příponou -mobil).
### Úvodní stránka
- 
Hlavička: logo, kotvy Funkce / Jak to funguje / Plánovač / Plodiny, tlačítka Přihlásit se a Vytvořit účet.
- 
Hero: dnešní datum a svátek (dynamicky), nadpis, CTA Vytvořit účet a Pokračovat přes Google, náhled aplikace.
- 
Sekce: 6 funkcí, 3 kroky, ukázka plánovače ve 3D, „Co dělat na zahradě teď“ (podle aktuálního měsíce z katalogu), závěrečná výzva, patička s odkazy na podmínky a ochranu údajů.
- 
Mobil: stejný obsah zkrácený, CTA trvale připnutá dole.
- 
Nepoužívat smyšlené recenze ani statistiky.
### Přihlášení a registrace
Jedna obrazovka se záložkami Přihlásit se / Registrovat a stavy:
 | 
Stav | 
Pole a chování
 | 
Přihlášení | 
Google, e-mail, heslo (zobrazit/skrýt), Zůstat přihlášen, Zapomenuté heslo
 | 
Registrace | 
Google, jméno, e-mail, heslo s ukazatelem síly (4 úrovně), souhlas s podmínkami
 | 
Obnova hesla | 
E-mail, odeslání odkazu, stav „Zkontrolujte e-mail“
 | 
Úspěch | 
Po přihlášení → Přehled; po registraci → Průvodce
Validace probíhá po odeslání, chyby se zobrazují pod polem srozumitelnou větou (např. „E-mail nevypadá správně, zkontrolujte zavináč a tečku.“). Heslo má minimálně 8 znaků. Tlačítko Google musí použít oficiální podobu podle pravidel značky Google; v návrhu je místo loga jen zástupný rámeček.
### Průvodce po registraci
- 
Poloha – obec nebo PSČ s našeptáváním, případně „Použít moji polohu“ (geolokace prohlížeče). Povinné.
- 
Zahrada – typ (u domu, chata, zahrádkářská osada, balkon) povinně; velikost (do 50, 50–200, 200–500, nad 500 m²) volitelně.
- 
Plodiny – vícenásobný výběr ve skupinách, nebo „Zatím nevím“; krok lze přeskočit.
- 
Rady a upozornění – úroveň zkušeností povinně, přepínače upozornění a čas denního souhrnu.
- 
Hotovo – shrnutí, CTA Zakreslit zahradu a Přejít na přehled.
Na desktopu je vpravo živý náhled přehledu, který se mění podle odpovědí. „Dokončit později“ je dostupné vždy; neúplné nastavení se pak dokončí v Nastavení.
## Přehled a deník
Přehled odpovídá na otázku „co mám dnes na zahradě dělat“; deník je časová osa všeho, co se na zahradě stalo. Artboardy: přehled, deník.
### Přehled (dashboard)
- 
Přepínač zahrad v hlavičce (např. Zahrada u domu, Chata); pozdrav podle denní doby a jméno, datum a svátek.
- 
Upozornění (mráz, sucho, bouřka) jako oranžový pruh s doporučeným opatřením.
- 
Karty: počasí (aktuální + 7 dní), Doporučeno na dnes (odškrtávací seznam s průběhem „2 z 6 hotovo“), mini kalendář měsíce, plodiny v sezóně, tip dne, náhled mapy zahrady.
- 
Doporučené úkoly se generují z kalendáře prací, plodin uživatele, sezóny a předpovědi (např. při mrazu nahoru „Zakrýt jahodník“).
- 
Mobil: zkrácený přehled se 4 úkoly a spodní lištou Přehled · Deník · Zahrada · Plodiny · Více.
### Deník
- 
Nový zápis: text, typ (Výsev, Sklizeň, Péče, Pozorování), záhon, fotka. Počasí v okamžiku zápisu se připojí automaticky. Prázdný zápis nelze uložit.
- 
Časová osa: zápisy seskupené po dnech, nejnovější nahoře; u zápisu typ, záhon, čas, počasí, text, fotka a štítek „Splněno z doporučených úkolů“, pokud vznikl odškrtnutím úkolu.
- 
Filtry: podle typu s počty; vyhledávání a filtr podle záhonu v další fázi.
- 
Postranní panel: „Před rokem“ (zápis ze stejného dne loni), aktivita v měsíci (dny se zápisem), sklizeň za rok v kg, export do PDF.
- 
Mobil: filtry jako vodorovné čipy, plovoucí tlačítko „Zápis“ otevírá formulář zespodu.
## Plánovač zahrady
Plánovač je mapa pozemku v metrové mřížce, na kterou uživatel umisťuje záhony a objekty a sleduje, co kde roste v každém ročním období. Artboardy: desktop, mobil.
### Mapa a ovládání
- 
Mřížka: 1 čtverec = 1 m, rozměr pozemku z průvodce (v návrhu 12 × 8 m), kompas se severem, měřítko.
- 
Nástroje: Vybrat, Záhon (kreslení obdélníku), Cesta, Měřit, Stín.
- 
Přepínač 2D / 3D: 3D je izometrický pohled (náklon a otočení), objekty mají výšku podle typu. Pro produkci doporučujeme WebGL (three.js), CSS transformace z prototypu stačí jen na náhled.
- 
Roční období Jaro / Léto / Podzim / Zima mění obsah záhonů; aktuální období je označené „teď“.
- 
Průvodce nastavením (3 kroky) nahoře, lze skrýt.
### Objekty
 | 
Objekt | 
Výchozí rozměr | 
Lze sázet | 
Výška ve 3D | 
Rada „Vliv na zahradu“
 | 
Záhon | 
dle kreslení | 
ano | 
nízká | 
–
 | 
Vyvýšený záhon | 
2 × 1 m | 
ano | 
střední | 
Na jaře se prohřeje dřív, šetří záda
 | 
Skleník | 
3 × 2 m | 
ano | 
vysoká | 
Větrat i v zimě za slunečných dnů
 | 
Pařeniště | 
1,5 × 1 m | 
ano | 
nízká | 
Předpěstování sadby dřív než venku
 | 
Altán | 
3 × 2 m | 
ne | 
vysoká | 
Vrhá stín, k němu bylinky do polostínu
 | 
Bazén | 
4 × 2 m | 
ne | 
plochá | 
Vodu s chlórem nevypouštět na záhony
 | 
Jezírko | 
2 × 1,5 m | 
ne | 
plochá | 
Přiláká žáby, které loví slimáky
 | 
Terasa | 
4 × 3 m | 
ne | 
plochá | 
Bylinky v květináčích po ruce
 | 
Kůlna | 
2 × 2 m | 
ne | 
vysoká | 
Ze střechy svádět dešťovku do sudu
 | 
Sud na dešťovku | 
Ø 0,8 m | 
ne | 
střední | 
Měkčí a teplejší voda na zálivku
 | 
Ovocný strom | 
koruna Ø 3 m | 
ne | 
nejvyšší | 
Pod korunou stín a sucho
 | 
Kompost | 
1 × 1 m | 
ne | 
nízká | 
Do polostínu, aby nevysychal
 | 
Pískoviště | 
2 × 2 m | 
ne | 
plochá | 
Přikrývat, když se nepoužívá
V prototypu se nový objekt umístí na první volné místo. V produkci je třeba přetahování, změna velikosti s přichytáváním k mřížce, otočení o 90° a kontrola překryvu.
### Detail vybraného prvku
- 
Plocha k pěstování: plodiny v sezóně (termíny výsevu a sklizně, dobří sousedé, odkaz na detail plodiny), střídání plodin za 3 roky + doporučení na příští rok, poslední zápisy z deníku k záhonu, tlačítko Zapsat do deníku.
- 
Objekt: délka a šířka v m, rada „Vliv na zahradu“, Otočit, Odstranit.
- 
Tečky v záhonu: počet rostlin podle plochy a sponu.
### Pravidla
- 
Sousedé: kontrola uvnitř záhonu i se sousedními záhony; konflikt = oranžový odznak „!“ na mapě a vysvětlení v detailu (např. „Fazole a cibule si nesedí (sousední Záhon 3)“). Pravidla se berou z katalogu plodin (dobří / špatní sousedé).
- 
Střídání plodin: záhon si pamatuje skupinu plodin po letech; doporučení na další rok podle osevního postupu (košťáloviny → plodová → kořenová → luštěniny), u česneku a cibule pauza 4 roky.
- 
Přidání plodiny: klepnutím na plodinu v knihovně se přidá do vybraného záhonu pro zvolené období; do objektů, kde se nesází, nelze přidat a aplikace vysvětlí proč.
- 
Mobil: mapa nahoře, detail ve vysouvacím panelu, knihovna Objekt / Plodina jako vodorovně posuvné dlaždice.
## Plodiny
Katalog plodin je zdroj dat pro kalendář, plánovač i doporučené úkoly, proto musí být obsahově přesný a spravovaný redakčně. Artboardy: seznam, detail.
### Seznam plodin
- 
Vyhledávání podle českého i latinského názvu.
- 
Filtry: kategorie (Zelenina, Ovoce, Bylinky, Květiny), Sázet teď, Sklízet teď (podle aktuálního měsíce), Pro začátečníky, Jen v mé zahradě.
- 
Karta: dlaždice s ikonou kategorie, odznak sezóny, název a latinský název, kategorie, náročnost, stanoviště, mini kalendář 12 měsíců (dva pruhy: výsev / sklizeň, aktuální měsíc orámovaný), „Roste u vás: Záhon 2“, srdíčko oblíbené.
- 
Prázdný výsledek filtrů: věta s radou vypnout některý filtr.
- 
Mobil: pruh „Teď v listopadu“ a seznam řádků s mini kalendářem.
### Detail plodiny
- 
Hlavička: ikona, štítky (sezóna, kategorie, náročnost), název, latinský název, krátký popis, CTA Přidat do záhonu (do plánovače) a Do oblíbených.
- 
Záložka Přehled: základní údaje (sázení, sklizeň, spon, hloubka, stanoviště, půda, zálivka, mrazuvzdornost), kalendář pěstování po řádcích Sázení / Péče / Sklizeň / Sušení, dobří sousedé a nesázet vedle, tipy a triky.
- 
Pěstování krok za krokem: číslované kroky s termínem.
- 
Choroby a škůdci: jak je poznat a prevence.
- 
Můj deník: zápisy uživatele k této plodině.
- 
Postranní panel „Ve vaší zahradě“: záhon, počet rostlin, datum výsadby, časová osa fází růstu s aktuální fází, očekávaná sklizeň, odkazy do plánovače a deníku; podobné plodiny.
V návrzích je jako vzor vyplněný česnek ozimý; data všech plodin dodá zadavatel z vlastního zdroje a aplikace je importuje do entity Crop.
## Kalendář
Kalendář spojuje zahradní práce, jmeniny, státní svátky, počasí a fáze Měsíce v jednom měsíčním pohledu s panelem vybraného dne. Artboardy: desktop, mobil.
### Měsíční pohled
- 
Navigace ‹ › mezi měsíci, tlačítko Dnes, přepínač Měsíc / Celý rok.
- 
Týden začíná pondělím (lze změnit v nastavení).
- 
Buňka dne: číslo (dnešek v zeleném kruhu), jmeniny, státní svátek oranžově, nejvýše 2 štítky úkolů + „+ N další“, počasí max/min pro dny s předpovědí (mráz modře), ikona fáze Měsíce v den novu, čtvrtí a úplňku.
- 
Vrstvy (zapínací filtry): Práce, Výsev a výsadba, Sklizeň, Moje úkoly, Počasí, Svátky a jmeniny, Fáze Měsíce, Lunární doporučení (dny vhodné pro výsev, výsadbu, sklizeň a řez podle lunárního kalendáře).
### Panel vybraného dne
- 
Relativní datum (Dnes, Zítra, Za 5 dní), celé datum, kdo má svátek, státní svátek.
- 
Počasí a fáze Měsíce (dorůstající / ubývající, nebo název fáze).
- 
Varování z počasí s doporučením.
- 
Úkoly k odškrtnutí se štítkem typu, přidání vlastního úkolu, odkaz Zapsat tento den do deníku.
### Celý rok
12 karet měsíců se 3 hlavními pracemi, aktuální měsíc zvýrazněný „Teď“; klepnutím se otevře měsíční pohled.
### Zdroje dat
- 
Úkoly: obecný kalendář prací z katalogu plodin + úkoly odvozené z plodin uživatele + vlastní úkoly + varování z počasí.
- 
Jmeniny a svátky: český občanský kalendář (366 jmen) a zákon o státních svátcích; v prototypu vyplněno listopad 2026 až leden 2027.
- 
Fáze Měsíce: v prototypu výpočet ze synodického měsíce (29,53 dne) s přesností zhruba na den; v produkci astronomická knihovna nebo služba. Lunární doporučení vycházejí z tradice, ne z vědeckého ověření: v aplikaci je označit „podle lunárního kalendáře“ a vrstvu nechat vypínatelnou; pravidla dodá zadavatel spolu s daty plodin.
- 
Mobil: kompaktní mřížka s barevnými tečkami a agenda dne pod ní; kalendář je v záložce Více.
## Nastavení a profil
Nastavení má šest sekcí a otevírá se z karty uživatele v bočním menu (desktop) nebo ze záložky Více (mobil). Artboardy: desktop, mobil.
 | 
Sekce | 
Obsah
 | 
Profil | 
Fotka, jméno, příjmení, přezdívka pro sdílení, e-mail (jen pro čtení u účtu Google), úroveň zkušeností
 | 
Moje zahrada | 
Poloha, typ, velikost, pěstované plodiny, Spustit průvodce znovu
 | 
Upozornění | 
Mráz, sucho, bouřky a krupobití, denní úkoly, svátek; kanály telefon a e-mail; čas souhrnu; tiché hodiny 22:00–7:00 (kromě varování před mrazem)
 | 
Vzhled a jednotky | 
Motiv světlý / tmavý / podle systému, velikost písma, °C / °F, první den týdne
 | 
Účet a zabezpečení | 
Propojený účet Google, heslo, přihlášená zařízení s odhlášením, Odhlásit se
 | 
Data a soukromí | 
Export deníku (PDF) a dat (CSV), sdílení plánu zahrady odkazem (bez deníku), smazání účtu
Pravidla chování:
- 
Změny profilu ukážou lištu „Máte neuložené změny“ se Zrušit / Uložit; ostatní přepínače se ukládají okamžitě.
- 
Účet Google nelze odpojit, dokud uživatel nemá nastavené heslo (jinak by se nemohl přihlásit).
- 
Aktuální zařízení nelze odhlásit ze seznamu, jen tlačítkem Odhlásit se.
- 
Smazání účtu má dvoukrokové potvrzení a doporučení nejdřív stáhnout deník.
- 
Mobil: seznam sekcí s kartou profilu nahoře, detail sekce s tlačítkem zpět; Kalendář, Počasí a Tipy jsou další položky v Více.
## Založení zahrady z katastru a mapy
Uživatel si může zahradu nechat předvyplnit z katastru a leteckého snímku, nebo ji nakreslit ručně v editoru; obě cesty končí ve stejném plánovači. Potřebná data poskytuje ČÚZK jako otevřená data zdarma pod licencí CC BY 4.0, katastrální parcely od roku 2012 a ortofoto ČR od 1. 7. 2023 (ČÚZK – otevřená data).
### Průběh pro uživatele
- 
Najít pozemek: adresa s našeptáváním, klepnutí do mapy, nebo katastrální území + parcelní číslo.
- 
Potvrdit hranice: hranice parcely se vykreslí přes ortofoto; jde přidat sousední parcely (zahrada přes víc parcel) nebo některou odebrat.
- 
Automatický návrh: aplikace z dat navrhne objekty (dům a stavby, zpevněné plochy, stromy, trávník, možné záhony) jako vrstvu k potvrzení.
- 
Kontrola návrhu: u každého navrženého objektu Ponechat / Upravit / Smazat; nejistým objektům dá aplikace štítek „Ověřte“.
- 
Pokračovat v editoru: obrys pozemku a potvrzené objekty se převedou do plánovače, kde se dál přidávají záhony, altán, bazén, plodiny a další komponenty.
Ruční cesta: zadat rozměry pozemku, nebo nahrát vlastní obrázek (plánek, snímek z dronu) jako podklad k obkreslení, a kreslit v editoru.
### Zdroje a technické řešení
 | 
Krok | 
Zdroj | 
Poznámka
 | 
Vyhledání adresy | 
RÚIAN (adresy, otevřená data ČÚZK) | 
Převod adresy na souřadnice a parcelu
 | 
Hranice parcel | 
WFS INSPIRE Parcely, services.cuzk.cz/wfs/inspire-cp-wfs.asp | 
Dotazy GetParcel (k. ú. + číslo), GetFeatureByPoint (klepnutí), GetNeighbourParcels (sousední parcely); data se aktualizují jednou denně (dokumentace WFS)
 | 
Letecký snímek | 
Ortofoto ČR, prohlížecí služba ČÚZK (WMS/WMTS) | 
Podklad v editoru a vstup pro rozpoznání objektů; v aplikaci uvádět zdroj „© ČÚZK, CC BY 4.0“
 | 
Budovy | 
RÚIAN budovy a stavební parcely | 
Spolehlivější než rozpoznání ze snímku, použít přednostně
 | 
Stromy, plochy, trávník | 
Segmentace ortofota (model strojového učení) | 
Beta funkce: výsledek je jen návrh, snímek může být starý nebo z jiné roční doby
- 
Souřadnice: WFS vrací S-JTSK (EPSG:5514) i WGS 84 (EPSG:4326); pro editor převést na lokální metry s počátkem v rohu pozemku a uložit natočení k severu.
- 
Přesnost hranic: atribut odhadované přesnosti z WFS zobrazit; kde jsou hranice méně přesné (původ v mapách z 19. století), upozornit „Hranice jsou orientační“.
- 
Osobní údaje: aplikace pracuje jen s geometrií parcel, údaje o vlastnících nenačítá ani neukládá.
- 
Datový model: Garden doplnit o seznam parcel (k. ú. + číslo), obrys pozemku (GeoJSON), počátek a natočení lokální soustavy; GardenItem o zdroj (ručně / katastr / rozpoznáno) a stav potvrzení. Nový typ objektu Dům.
- 
Obrazovky k návrhu: výběr pozemku na mapě, kontrola automatického návrhu; zatím nejsou na plátně.
## Počasí
Obrazovka Počasí převádí předpověď a výstrahy ČHMÚ do zahradnických rozhodnutí: zakrýt, zalít, nestříkat. Zdrojem jsou otevřená data ČHMÚ. Artboardy: desktop, mobil. Upozornění aplikace (z předpovědi a plodin uživatele) se vizuálně liší od oficiálních výstrah ČHMÚ, aby uživatel poznal zdroj.
### Obsah obrazovky
- 
Hlavička: vybraná zahrada a obec, čas poslední aktualizace.
- 
Výstrahy ČHMÚ: platné a nadcházející výstrahy pro obec zahrady (např. silný mráz, vítr, bouřky), barva podle stupně nebezpečí, platnost od–do a doporučení pro zahradu.
- 
Teď: teplota, pocitová teplota, vítr a nárazy, vlhkost, srážky za 24 h, východ a západ slunce.
- 
48 hodin: křivka teploty se sloupci srážek, zvýrazněné noční hodiny pod nulou.
- 
7 dní: ikona, max/min, srážky, vítr; mrazivé noci označené.
- 
Pro zahradu: karty Zálivka (srážky proti výparu za posledních a příštích dní), Postřik (vhodné hodiny bez deště a s mírným větrem), Mráz (nejnižší noční teplota a co zakrýt podle plodin v záhonech), Sázení a výsev (teplota půdy, pokud bude zdroj).
- 
Napojení: výstrahy a karty Pro zahradu generují úkoly v Přehledu a Kalendáři a notifikace podle Nastavení.
### Zdroje dat
 | 
Data | 
Zdroj | 
Poznámky
 | 
Předpověď 1.–3. den | 
Model ALADIN ČHMÚ, otevřená data na opendata.chmi.cz | 
Hodinový krok, aktualizace po 6 hodinách, rozlišení 1 km pro ČR (přehled modelu)
 | 
Předpověď 4.–7. den | 
Globální model, např. ECMWF | 
ALADIN pokrývá jen 3 dny
 | 
Výstrahy | 
Výstrahy ČHMÚ ve formátu CAP 1.2 na opendata.chmi.cz (dokumentace CAP) | 
Zprávy typu nová výstraha, aktualizace a zrušení; přiřadit k obci zahrady
 | 
Výpar pro zálivku | 
Referenční evapotranspirace ET₀ (FAO-56) z teploty, vlhkosti, větru a záření | 
Počítat ze stejné předpovědi
Surová data ALADIN jsou v meteorologickém formátu a je potřeba je zpracovat na serveru. Pohodlnější je API Open-Meteo, které ALADIN zpřístupňuje a po 3. dni ho doplňuje modelem ECMWF; zdarma je pro nekomerční užití.
## Tipy a triky
Tipy a triky jsou krátké praktické rady, které se uživateli nabízejí podle sezóny, počasí a toho, co pěstuje; obsah pochází z vlastního zdroje dat zadavatele. Artboardy: desktop, mobil.
- 
Pro vás teď: výběr tipů podle aktuálního měsíce, plodin v zahradách uživatele, počasí (např. před mrazem) a úrovně zkušeností.
- 
Procházení: témata (Výsev a sadba, Péče a zálivka, Ochrana bez chemie, Zazimování, Sklizeň a uskladnění, Kompost a půda), vyhledávání, filtr podle plodiny a měsíce.
- 
Karta tipu: titulek, 1–2 věty, štítky (téma, plodina, měsíc), délka čtení, uložit do oblíbených, „Vyzkoušel jsem“ (zápis do deníku).
- 
Detail tipu: postup v krocích, kdy a k čemu, související plodiny (odkaz na detail plodiny), přidat jako úkol do kalendáře.
- 
Tip dne: stejný obsah napájí kartu Tip dne v Přehledu a tipy v detailu plodiny.
- 
Datový model: entita Tip (titulek, perex, text, kroky, téma, plodiny, měsíce, náročnost, zdroj) a vazba UserTip (uloženo, vyzkoušeno).
## Datový model
Jádrem je uživatel s jednou zahradou (více zahrad v další fázi), na zahradě leží prvky a v pěstebních plochách výsadby plodin z katalogu. Navržený model:
 | 
Entita | 
Klíčové atributy | 
Vztahy
 | 
User | 
id, jméno, příjmení, přezdívka, e-mail, avatar, úroveň zkušeností, vytvořen | 
1 : N AuthIdentity, 1 : 1 Preferences, 1 : N Garden
 | 
AuthIdentity | 
provider (google / password), provider_id, hash hesla | 
N : 1 User
 | 
Session | 
zařízení, prohlížeč, místo, poslední aktivita | 
N : 1 User
 | 
Preferences | 
upozornění (mráz, sucho, bouřky, úkoly, svátek), kanály, čas souhrnu, tiché hodiny, motiv, písmo, jednotky, první den týdne | 
1 : 1 User
 | 
Garden | 
název, obec, kraj, lat, lon, typ, velikost, šířka a délka v m, parcely, obrys pozemku (GeoJSON), natočení k severu, sdílecí odkaz | 
N : 1 User, 1 : N GardenItem
 | 
GardenItem | 
typ objektu, název, x, y, šířka, délka, otočení, lze sázet | 
N : 1 Garden, 1 : N Planting
 | 
Planting | 
plodina, rok, období, počet rostlin, datum výsadby, stav (fáze růstu) | 
N : 1 GardenItem, N : 1 Crop
 | 
Crop | 
název, latinský název, kategorie, náročnost, stanoviště, měsíce výsevu a sklizně, spon, hloubka, zálivka, mrazuvzdornost, skupina pro střídání, kroky pěstování, choroby, tipy | 
N : M Crop (sousedé dobří / špatní)
 | 
UserCrop | 
oblíbená, pěstuji | 
N : 1 User, N : 1 Crop
 | 
Task | 
datum, název, typ, zdroj (katalog / plodina / počasí / vlastní), vazba na prvek a plodinu, splněno | 
N : 1 User
 | 
JournalEntry | 
datum a čas, typ, text, prvek, plodina, počasí (snímek), fotky, vznikl z úkolu, sklizeň v kg | 
N : 1 User
 | 
NameDay, Holiday | 
den, měsíc, jméno / název | 
číselník
 | 
WeatherCache | 
lokalita, den, max, min, popis, výstrahy | 
podle Garden.lat/lon
Střídání plodin se odvozuje z historie Planting podle GardenItem a roku; doporučení počítá služba podle skupiny plodin v Crop.
## Integrace
Aplikace potřebuje sedm oblastí integrací; poskytovatele počasí a geokódování je třeba vybrat a ověřit podmínky jejich užití.
 | 
Oblast | 
Účel | 
Poznámky k implementaci
 | 
Přihlášení přes Google | 
Registrace a přihlášení jedním klepnutím | 
OpenID Connect, rozsahy jen profil a e-mail; oficiální tlačítko podle pravidel značky Google; propojení s existujícím účtem podle e-mailu
 | 
Počasí | 
Aktuální stav, předpověď na 7 dní, výstrahy | 
Otevřená data ČHMÚ (model ALADIN, výstrahy CAP), podrobnosti v sekci Počasí; podle souřadnic zahrady, cache po lokalitě
 | 
Geokódování | 
Našeptávání obce a PSČ, poloha z GPS | 
Převod na obec, kraj a souřadnice; pro ČR lze využít otevřená data RÚIAN
 | 
Jmeniny a svátky | 
Datum a svátek v přehledu a kalendáři | 
Statický číselník v databázi, žádná externí služba
 | 
Fáze Měsíce | 
Vrstva v kalendáři | 
Astronomická knihovna na serveru, výsledky lze předpočítat na roky dopředu
 | 
Notifikace | 
Mráz, sucho, denní souhrn | 
Web Push a e-mail; plánovač úloh, který podle předpovědi a preferencí rozesílá výstrahy (mráz večer předem) a respektuje tiché hodiny
 | 
Ukládání fotek | 
Fotky v deníku | 
Objektové úložiště, zmenšené náhledy, odstranění EXIF polohy
## Responzivita, přístupnost a lokalizace
Mobil je hlavní zařízení, proto každá obrazovka má samostatně navržené mobilní rozložení, ne jen zmenšený desktop.
- 
Zlomy: desktop od 1024 px (boční menu 220 px + obsah), tablet 600–1023 px (menu se zalomí nad obsah), mobil do 599 px (spodní lišta, vysouvací panely). Návrhy desktopu jsou na 1280 px, mobilu na 390 px.
- 
Rozvržení: flex a grid s auto-fit, široké tabulky a mřížka kalendáře se posouvají vodorovně ve vlastním kontejneru, stránka nikdy.
- 
Spodní lišta mobilu: Přehled · Deník · Zahrada · Plodiny · Více; respektovat safe-area dole.
- 
Přístupnost: skutečné prvky button, a, input s label; aria-pressed u přepínacích tlačítek, role="switch" u přepínačů, role="alert" u varování, aria-live u změn měsíce a kroků průvodce; kontrast textu minimálně 4,5 : 1; barvy typů se liší i světlostí; dotykové cíle 44 px; viditelný fokus.
- 
Tmavý motiv: přepínač je v nastavení, barvy jsou v Design systému (Tmavý motiv).
- 
Lokalizace: čeština, formát data „29. 11. 2026“, desetinná čárka, jednotky °C, mm a m²; typografické uvozovky „ “ a nedělitelné mezery před jednotkami.
PWA: manifest s ikonou a zelenou barvou motivu, instalace na plochu, service worker s offline režimem pro deník (zápisy se uloží a odešlou po připojení, protože na zahradě bývá slabý signál), cache přehledu, kalendáře a katalogu plodin, Web Push pro výstrahy a denní souhrn, přístup k fotoaparátu pro fotky do deníku a k poloze v průvodci.
## Pořadí implementace a otevřené otázky
Doporučujeme stavět od dat a účtu k plánovači, protože katalog plodin a zahrada napájí všechny ostatní moduly.
- 
Design tokeny, komponenty a rozvržení (boční menu, spodní lišta).
- 
Účet: registrace e-mailem a Google, přihlášení, obnova hesla, relace.
- 
Katalog plodin a číselníky jmenin a svátků; seznam a detail plodiny.
- 
Průvodce po registraci a model zahrady (poloha, typ, velikost).
- 
Počasí a přehled s doporučenými úkoly.
- 
Kalendář (měsíc, rok, vrstvy, vlastní úkoly).
- 
Deník včetně fotek a vazby na úkoly.
- 
Plánovač 2D (objekty, přetahování, sezóny, sousedé, střídání plodin).
- 
Založení zahrady z katastru a ortofota, plánovač 3D, notifikace, nastavení, export a sdílení.
Rozhodnutí z 6. 12. 2026:
 | 
Otázka | 
Rozhodnutí | 
Dopad na implementaci
 | 
Víc zahrad (dům, chata)? | 
Ano | 
Garden 1 : N k uživateli od MVP; přepínač zahrad v hlavičce, data (úkoly, deník, počasí) vždy pro vybranou zahradu
 | 
Poskytovatel počasí a výstrah | 
Veřejné API pro Českou republiku | 
Viz sekce Počasí
 | 
Texty katalogu plodin | 
Vlastní zdroj dat zadavatele | 
Import a mapování do entity Crop; redakční správa mimo aplikaci
 | 
Zdarma, nebo placená verze? | 
Zatím neřešíme | 
Mimo rozsah této dokumentace
 | 
Lunární kalendář | 
Ano, fáze i doporučené dny | 
Vrstva Lunární doporučení v kalendáři; viz sekce Kalendář
 | 
Tmavý motiv | 
Ano | 
Barvy tmavého motivu v Design systému, obrazovky odvodit z tokenů
 | 
Počasí a Tipy a triky | 
Navrhnout | 
Viz sekce Počasí a Tipy a triky
 | 
Nativní aplikace, nebo web? | 
Responzivní web a PWA | 
Viz sekce Responzivita
 | 
Nové: zahrada z katastru a mapy | 
Ano, vedle ručního editoru | 
Viz sekce Založení zahrady z katastru a mapy
## Zdroje
- 
ČÚZK – Otevřená data, základní informace
- 
ČÚZK – Informace o stahovacích službách pro INSPIRE téma Parcely (WFS)
- 
ČHMÚ – otevřená data modelu ALADIN
- 
ČHMÚ – Dokumentace k CAP v1.2
- 
Open-Meteo – CHMI Aladin API
- 
Design plátno ZahradniCzech