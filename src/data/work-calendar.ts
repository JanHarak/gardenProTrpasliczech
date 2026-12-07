import type { TaskType } from "@/lib/types";

/**
 * General Czech garden work calendar (obecný kalendář prací), month by month.
 * `day` spreads the work across the month; `minutes` feeds the "· 20 min" meta.
 * Editorial content: replace with the client's own source when available.
 */
export type WorkItem = { key: string; title: string; meta: string; type: TaskType; day: number; minutes: number; main?: boolean };

export const WORK_CALENDAR: Record<number, WorkItem[]> = {
  1: [
    { key: "kontrola-uskladneni", title: "Zkontrolovat uskladněnou zeleninu a ovoce", meta: "Sklep", type: "work", day: 5, minutes: 15, main: true },
    { key: "setrast-snih", title: "Setřást mokrý sníh z keřů a jehličnanů", meta: "Ochrana dřevin", type: "care", day: 12, minutes: 15 },
    { key: "planovani-osevni-postup", title: "Naplánovat osevní postup na letošní rok", meta: "Plánování", type: "work", day: 18, minutes: 40, main: true },
    { key: "objednat-osivo", title: "Projít zásoby a objednat osivo", meta: "Příprava sezóny", type: "work", day: 25, minutes: 30, main: true },
  ],
  2: [
    { key: "vysev-papriky", title: "Vysít papriky a lilek na parapet", meta: "Předpěstování", type: "sow", day: 10, minutes: 30, main: true },
    { key: "rez-ovocnych-stromu", title: "Zimní řez jabloní a hrušní", meta: "Ovocné stromy", type: "care", day: 15, minutes: 60, main: true },
    { key: "priprava-substratu", title: "Připravit substrát a sadbovače", meta: "Předpěstování", type: "work", day: 5, minutes: 20 },
    { key: "kontrola-uskladneni-unor", title: "Vytřídit nahnilé hlízy a cibule", meta: "Sklep", type: "work", day: 22, minutes: 15 },
  ],
  3: [
    { key: "vysev-rajcat", title: "Vysít rajčata na předpěstování", meta: "Předpěstování", type: "sow", day: 8, minutes: 30, main: true },
    { key: "odkryt-zahony", title: "Odkrýt záhony a prokypřit půdu", meta: "Příprava půdy", type: "work", day: 18, minutes: 45, main: true },
    { key: "prvni-vysevy-ven", title: "První výsevy ven: ředkvičky, hrách, mrkev", meta: "Výsev", type: "sow", day: 25, minutes: 30, main: true },
    { key: "hnojeni-kompostem", title: "Zapravit vyzrálý kompost do záhonů", meta: "Půda", type: "work", day: 21, minutes: 40 },
  ],
  4: [
    { key: "vysadba-brambor", title: "Sázet brambory", meta: "Výsadba", type: "sow", day: 15, minutes: 60, main: true },
    { key: "pikyrovani", title: "Přepíchat (pikýrovat) předpěstovanou sadbu", meta: "Předpěstování", type: "care", day: 6, minutes: 30, main: true },
    { key: "trávník-jaro", title: "Vyhrabat a provzdušnit trávník", meta: "Trávník", type: "work", day: 20, minutes: 45, main: true },
    { key: "otuzovani", title: "Začít otužovat sadbu venku přes den", meta: "Předpěstování", type: "care", day: 26, minutes: 10 },
  ],
  5: [
    { key: "vysadba-po-mrazicich", title: "Po zmrzlých mužích vysadit rajčata a papriky", meta: "Výsadba", type: "sow", day: 16, minutes: 60, main: true },
    { key: "vysev-okurek", title: "Vysít okurky, cukety a fazol ven", meta: "Výsev", type: "sow", day: 18, minutes: 30, main: true },
    { key: "mulcovani", title: "Namulčovat záhony posekanou trávou", meta: "Péče", type: "care", day: 25, minutes: 30, main: true },
    { key: "pleti-kveten", title: "Plít a okopávat mladé výsevy", meta: "Péče", type: "care", day: 8, minutes: 30 },
  ],
  6: [
    { key: "vylamovani-rajcat", title: "Vylamovat zálistky u rajčat", meta: "Péče", type: "care", day: 10, minutes: 20, main: true },
    { key: "sklizen-jahod", title: "Sklízet jahody a podestlat slámou", meta: "Sklizeň", type: "harvest", day: 15, minutes: 30, main: true },
    { key: "zalivka-rano", title: "Zalévat ráno ke kořenům", meta: "Zálivka", type: "care", day: 20, minutes: 20, main: true },
    { key: "vysev-letni-salat", title: "Dosít salát a ředkvičky", meta: "Výsev", type: "sow", day: 5, minutes: 15 },
  ],
  7: [
    { key: "sklizen-cesneku", title: "Sklidit a usušit česnek", meta: "Sklizeň", type: "harvest", day: 10, minutes: 30, main: true },
    { key: "vysev-podzimni", title: "Vysít kapustu, čínské zelí a ředkev na podzim", meta: "Výsev", type: "sow", day: 15, minutes: 30, main: true },
    { key: "rez-jahodniku", title: "Odstranit odnože jahodníku", meta: "Péče", type: "care", day: 25, minutes: 25, main: true },
    { key: "kontrola-skudcu", title: "Zkontrolovat mšice a housenky na košťálovinách", meta: "Ochrana", type: "observe", day: 20, minutes: 15 },
  ],
  8: [
    { key: "sklizen-plodove", title: "Průběžně sklízet rajčata, papriky a okurky", meta: "Sklizeň", type: "harvest", day: 8, minutes: 20, main: true },
    { key: "vysadba-jahodniku", title: "Vysadit nový jahodník", meta: "Výsadba", type: "sow", day: 20, minutes: 40, main: true },
    { key: "zelene-hnojeni", title: "Na prázdné záhony vysít zelené hnojení", meta: "Půda", type: "sow", day: 26, minutes: 20, main: true },
    { key: "zalivka-srpen", title: "Zalévat dešťovkou ze sudu", meta: "Zálivka", type: "care", day: 14, minutes: 20 },
  ],
  9: [
    { key: "sklizen-brambor", title: "Sklidit brambory na uskladnění", meta: "Sklizeň", type: "harvest", day: 12, minutes: 60, main: true },
    { key: "sber-semen", title: "Sbírat semena na příští rok", meta: "Osivo", type: "work", day: 18, minutes: 20, main: true },
    { key: "vysev-zimni-spenat", title: "Vysít ozimý špenát a polníček", meta: "Výsev", type: "sow", day: 5, minutes: 15, main: true },
    { key: "trávník-podzim", title: "Přisít a pohnojit trávník", meta: "Trávník", type: "work", day: 25, minutes: 40 },
  ],
  10: [
    { key: "sazeni-cesneku", title: "Sázet ozimý česnek", meta: "Výsadba", type: "sow", day: 10, minutes: 30, main: true },
    { key: "sklizen-korenove", title: "Sklidit kořenovou zeleninu do písku", meta: "Sklizeň", type: "harvest", day: 20, minutes: 45, main: true },
    { key: "podzimni-ryti", title: "Zrýt prázdné záhony nahrubo", meta: "Příprava půdy", type: "work", day: 28, minutes: 60, main: true },
    { key: "listí-kompost", title: "Shrabat listí na kompost", meta: "Údržba", type: "work", day: 25, minutes: 30 },
  ],
  11: [
    { key: "prihrnout-ruze", title: "Přihrnout zeminu ke keřům růží", meta: "Ochrana před mrazem", type: "care", day: 8, minutes: 20, main: true },
    { key: "shrabat-listi", title: "Shrabat listí z trávníku na kompost", meta: "Údržba", type: "work", day: 14, minutes: 30, main: true },
    { key: "naradi", title: "Vyčistit a naolejovat nářadí", meta: "Zazimování", type: "work", day: 22, minutes: 25, main: true },
    { key: "kontrola-uskladneni-listopad", title: "Zkontrolovat uskladněnou zeleninu", meta: "Sklep", type: "work", day: 29, minutes: 10 },
    { key: "krmitka", title: "Doplnit krmítka pro ptáky", meta: "Zahrada", type: "work", day: 30, minutes: 5 },
  ],
  12: [
    { key: "zakryt-choulostive", title: "Zakrýt choulostivé trvalky chvojím", meta: "Ochrana před mrazem", type: "care", day: 3, minutes: 20, main: true },
    { key: "vypustit-vodu", title: "Vypustit vodu z hadic a sudů", meta: "Zazimování", type: "work", day: 6, minutes: 15, main: true },
    { key: "kontrola-uskladneni-prosinec", title: "Zkontrolovat uskladněnou zeleninu", meta: "Sklep", type: "work", day: 12, minutes: 10, main: true },
    { key: "krmitka-prosinec", title: "Doplnit krmítka pro ptáky", meta: "Zahrada", type: "work", day: 18, minutes: 5 },
  ],
};

/** The 3 main works of a month for the year view ("12 karet měsíců se 3 hlavními pracemi") */
export function mainWorks(month: number): WorkItem[] {
  const list = WORK_CALENDAR[month] ?? [];
  return [...list.filter((w) => w.main), ...list.filter((w) => !w.main)].slice(0, 3);
}
