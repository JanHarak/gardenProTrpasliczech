import type { IconName } from "@/components/icons";
import type { AppCategory, ItemKind, JournalType, TaskType } from "./types";

/** Task / journal type → label and colour pair (design tokens --type-*) */
export const TYPE_STYLES: Record<TaskType | JournalType, { label: string; bg: string; fg: string }> = {
  sow: { label: "Výsev", bg: "var(--type-sow-bg)", fg: "var(--type-sow-fg)" },
  harvest: { label: "Sklizeň", bg: "var(--type-harvest-bg)", fg: "var(--type-harvest-fg)" },
  care: { label: "Péče", bg: "var(--type-care-bg)", fg: "var(--type-care-fg)" },
  observe: { label: "Pozorování", bg: "var(--type-observe-bg)", fg: "var(--type-observe-fg)" },
  work: { label: "Práce", bg: "var(--type-work-bg)", fg: "var(--type-work-fg)" },
  custom: { label: "Můj úkol", bg: "var(--type-observe-bg)", fg: "var(--type-observe-fg)" },
};

export const JOURNAL_TYPES: JournalType[] = ["sow", "harvest", "care", "observe"];

export const CATEGORY_LABELS: Record<AppCategory, string> = {
  vegetable: "Zelenina",
  fruit: "Ovoce",
  herb: "Bylinky",
  flower: "Květiny",
};

export const DIFFICULTY_LABELS = { easy: "Snadná", medium: "Střední", hard: "Náročná" } as const;
export const EXPERIENCE_LABELS = { beginner: "Začátečník", intermediate: "Mírně pokročilý", advanced: "Zkušený" } as const;
export const GARDEN_TYPE_LABELS = { house: "Zahrada u domu", cottage: "Chata", allotment: "Zahrádkářská osada", balcony: "Balkon" } as const;
export const GARDEN_SIZE_LABELS = { lt50: "do 50 m²", "50_200": "50–200 m²", "200_500": "200–500 m²", gt500: "nad 500 m²" } as const;

/** Access roles for a shared garden. */
export const GARDEN_ROLE_LABELS = { owner: "Vlastník", editor: "Úpravy", viewer: "Čtení" } as const;
/** Short description of what a role can do, for invite screens. */
export const GARDEN_ROLE_HINTS = { owner: "Může vše", editor: "Může prohlížet i upravovat", viewer: "Může jen prohlížet" } as const;

/**
 * Planner objects (docs/podklady.md, table "Objekty").
 * w × l in metres, plantable, 3D height in metres, advice "Vliv na zahradu".
 */
export const ITEM_KINDS: Record<
  ItemKind,
  { label: string; w: number; l: number; plantable: boolean; height: number; advice: string | null; icon: IconName; fill: string; text: string; round?: boolean; library: boolean }
> = {
  bed: { label: "Záhon", w: 3, l: 1.2, plantable: true, height: 0.15, advice: null, icon: "bed", fill: "#8BC48E", text: "#123A16", library: true },
  raised_bed: { label: "Vyvýšený záhon", w: 2, l: 1, plantable: true, height: 0.6, advice: "Na jaře se prohřeje dřív, šetří záda.", icon: "raisedBed", fill: "#A9784F", text: "#FFFFFF", library: true },
  greenhouse: { label: "Skleník", w: 3, l: 2, plantable: true, height: 2.4, advice: "Větrat i v zimě za slunečných dnů.", icon: "greenhouse", fill: "#CFE6F2", text: "#1D4A7A", library: true },
  cold_frame: { label: "Pařeniště", w: 1.5, l: 1, plantable: true, height: 0.4, advice: "Předpěstování sadby dřív než venku.", icon: "coldFrame", fill: "#DCEBC9", text: "#3F6212", library: true },
  gazebo: { label: "Altán", w: 3, l: 2, plantable: false, height: 2.8, advice: "Vrhá stín, k němu bylinky do polostínu.", icon: "gazebo", fill: "#E5D3B8", text: "#4A3F2A", library: true },
  pool: { label: "Bazén", w: 4, l: 2, plantable: false, height: 0.05, advice: "Vodu s chlórem nevypouštět na záhony.", icon: "pool", fill: "#9FD3EC", text: "#0E3A55", library: true },
  pond: { label: "Jezírko", w: 2, l: 1.5, plantable: false, height: 0.03, advice: "Přiláká žáby, které loví slimáky.", icon: "pond", fill: "#7FB8D8", text: "#0E3A55", round: true, library: true },
  terrace: { label: "Terasa", w: 4, l: 3, plantable: false, height: 0.1, advice: "Bylinky v květináčích po ruce.", icon: "terrace", fill: "#D9CBB5", text: "#4A3F2A", library: true },
  shed: { label: "Kůlna", w: 2, l: 2, plantable: false, height: 2.4, advice: "Ze střechy svádět dešťovku do sudu.", icon: "shed", fill: "#B49276", text: "#FFFFFF", library: true },
  rain_barrel: { label: "Sud na dešťovku", w: 0.8, l: 0.8, plantable: false, height: 1, advice: "Měkčí a teplejší voda na zálivku.", icon: "barrel", fill: "#5E8FB5", text: "#FFFFFF", round: true, library: true },
  fruit_tree: { label: "Ovocný strom", w: 3, l: 3, plantable: false, height: 4, advice: "Pod korunou stín a sucho.", icon: "tree", fill: "#6FAE73", text: "#0E2E12", round: true, library: true },
  compost: { label: "Kompost", w: 1, l: 1, plantable: false, height: 0.9, advice: "Do polostínu, aby nevysychal.", icon: "compost", fill: "#8A6E4B", text: "#FFFFFF", library: true },
  sandpit: { label: "Pískoviště", w: 2, l: 2, plantable: false, height: 0.25, advice: "Přikrývat, když se nepoužívá.", icon: "sandpit", fill: "#F0DFA8", text: "#5A4A12", library: true },
  path: { label: "Cesta", w: 1, l: 4, plantable: false, height: 0.02, advice: null, icon: "path", fill: "#E8E1D3", text: "#4A3F2A", library: false },
  house: { label: "Dům", w: 8, l: 6, plantable: false, height: 6, advice: "Stěna domu chrání před mrazem, u jižní strany je teplo.", icon: "house", fill: "#C9C2B8", text: "#2E2A24", library: false },
  fire_pit: { label: "Ohniště", w: 1.2, l: 1.2, plantable: false, height: 0.4, advice: "Aspoň 3 m od dřevin, stavby a kompostu. Popel ze dřeva se hodí na kompost.", icon: "fire", fill: "#B5643C", text: "#FFFFFF", round: true, library: true },
  custom: { label: "Vlastní objekt", w: 2, l: 2, plantable: false, height: 1, advice: null, icon: "shapes", fill: "#D8D2E8", text: "#2E2A44", library: false },
  lawn: { label: "Trávník", w: 4, l: 4, plantable: false, height: 0.02, advice: null, icon: "leaf", fill: "#DDEBDD", text: "#2E4A31", library: false },
};

export const CROP_ICON_FALLBACK: IconName = "leaf";
