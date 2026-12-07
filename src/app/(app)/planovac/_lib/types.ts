import type { Enums, ItemKind, Season } from "@/lib/types";

/** Clockwise angle in degrees, 0 ≤ r < 360, 0.1° precision. */
export type Rotation = number;
export type RotationGroup = Enums["rotation_group"];

/** Planner object in local metres. x, y = top-left corner of the (rotated) footprint. */
export type PlanItem = {
  id: string;
  kind: ItemKind;
  name: string;
  x: number;
  y: number;
  /** Size along x at rotation 0 */
  width: number;
  /** Size along y at rotation 0 */
  length: number;
  rotation: Rotation;
  plantable: boolean;
  source: Enums["item_source"];
  confirmed: boolean;
  needs_check: boolean;
};

export type PlanPlanting = {
  id: string;
  garden_item_id: string;
  crop_pk: number;
  year: number;
  season: Season;
  plant_count: number | null;
};

/** The part of the plan that is autosaved and undoable. */
export type PlanSnapshot = {
  items: PlanItem[];
  plantings: PlanPlanting[];
  width: number;
  length: number;
};

export type CropInfo = {
  crop_pk: number;
  name: string;
  slug: string | null;
  icon: string;
  rotation_group: RotationGroup | null;
  rotation_pause_years: number | null;
  spacing_cm: number | null;
  row_spacing_cm: number | null;
  sow_months: number[];
  harvest_months: number[];
};

export type NeighborRel = { a: number; b: number; relation: "good" | "bad"; note: string | null };

export type DiaryEntry = { id: string; itemId: string; date: string; text: string };

export type Tool = "select" | "bed" | "path" | "measure";

export type SyncInput = {
  gardenId: string;
  garden?: { width_m: number; length_m: number };
  upsertItems: PlanItem[];
  deleteItemIds: string[];
  upsertPlantings: PlanPlanting[];
  deletePlantingIds: string[];
};
