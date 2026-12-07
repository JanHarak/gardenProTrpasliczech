import type { Database } from "@/lib/supabase/database.types";

type GardenSize = Database["public"]["Enums"]["garden_size"];
type GardenType = Database["public"]["Enums"]["garden_type"];
type ItemInsert = Omit<Database["public"]["Tables"]["garden_items"]["Insert"], "garden_id">;

/** Planner canvas in metres for the chosen size (width × length). */
export function gardenDimensions(type: GardenType | null, size: GardenSize | null): { width: number; length: number } {
  if (type === "balcony") return { width: 4, length: 2 };
  switch (size) {
    case "lt50":
      return { width: 8, length: 6 };
    case "50_200":
      return { width: 14, length: 10 };
    case "200_500":
      return { width: 22, length: 16 };
    case "gt500":
      return { width: 32, length: 22 };
    default:
      return { width: 12, length: 8 };
  }
}

const bed = (name: string, x: number, y: number, w = 3, l = 1.2): ItemInsert => ({ kind: "bed", name, x, y, width: w, length: l, plantable: true });

/**
 * A few sensible starter objects so the planner is not empty. Coordinates in
 * metres, x/y = top-left corner, all inside the canvas from gardenDimensions.
 */
export function starterItems(type: GardenType | null, size: GardenSize | null): ItemInsert[] {
  if (type === "balcony") {
    return [
      { kind: "raised_bed", name: "Truhlík 1", x: 0.3, y: 0.2, width: 1, length: 0.4, plantable: true },
      { kind: "raised_bed", name: "Truhlík 2", x: 1.6, y: 0.2, width: 1, length: 0.4, plantable: true },
    ];
  }
  switch (size) {
    case "lt50":
      return [bed("Záhon 1", 1, 1), bed("Záhon 2", 1, 3), { kind: "compost", name: "Kompost", x: 6.5, y: 4.5, width: 1, length: 1 }];
    case "200_500":
      return [
        bed("Záhon 1", 1, 1),
        bed("Záhon 2", 1, 3),
        bed("Záhon 3", 5, 1),
        bed("Záhon 4", 5, 3),
        { kind: "path", name: "Cesta", x: 0, y: 6, width: 22, length: 1 },
        { kind: "greenhouse", name: "Skleník", x: 10, y: 1, width: 3, length: 2, plantable: true },
        { kind: "rain_barrel", name: "Sud na dešťovku", x: 13.5, y: 1, width: 0.8, length: 0.8 },
        { kind: "compost", name: "Kompost", x: 20, y: 14, width: 1, length: 1 },
      ];
    case "gt500":
      return [
        bed("Záhon 1", 1, 1),
        bed("Záhon 2", 1, 3),
        bed("Záhon 3", 5, 1),
        bed("Záhon 4", 5, 3),
        bed("Záhon 5", 9, 1),
        { kind: "path", name: "Cesta", x: 0, y: 6, width: 32, length: 1 },
        { kind: "greenhouse", name: "Skleník", x: 14, y: 1, width: 3, length: 2, plantable: true },
        { kind: "rain_barrel", name: "Sud na dešťovku", x: 17.5, y: 1, width: 0.8, length: 0.8 },
        { kind: "fruit_tree", name: "Jabloň", x: 4, y: 12, width: 3, length: 3 },
        { kind: "fruit_tree", name: "Švestka", x: 10, y: 12, width: 3, length: 3 },
        { kind: "compost", name: "Kompost", x: 30, y: 20, width: 1, length: 1 },
      ];
    default:
      // 50–200 m² and unknown size
      return [
        bed("Záhon 1", 1, 1),
        bed("Záhon 2", 1, 3),
        bed("Záhon 3", 5, 1),
        { kind: "path", name: "Cesta", x: 0, y: 5.5, width: size === "50_200" ? 14 : 12, length: 1 },
        { kind: "rain_barrel", name: "Sud na dešťovku", x: 9, y: 1, width: 0.8, length: 0.8 },
        { kind: "compost", name: "Kompost", x: size === "50_200" ? 12.5 : 10.5, y: 6.8, width: 1, length: 1 },
      ];
  }
}
