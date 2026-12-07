import type { Database } from "./supabase/database.types";

type Tables = Database["public"]["Tables"];
type Views = Database["public"]["Views"];
export type Enums = Database["public"]["Enums"];

export type Profile = Tables["profiles"]["Row"];
export type Preferences = Tables["preferences"]["Row"];
export type Garden = Tables["gardens"]["Row"];
export type GardenItem = Tables["garden_items"]["Row"];
export type Planting = Tables["plantings"]["Row"];
export type Task = Tables["tasks"]["Row"];
export type JournalEntry = Tables["journal_entries"]["Row"];
export type Tip = Tables["tips"]["Row"];
export type UserCrop = Tables["user_crops"]["Row"];
export type CropProfile = Tables["crop_profiles"]["Row"];
export type CropNeighbor = Tables["crop_neighbors"]["Row"];

/** Row of the public.crops view (encyclopedia + crop_profiles). View columns are nullable in generated types. */
export type Crop = Views["crops"]["Row"];
export type CropProtection = Views["crop_protection"]["Row"];
export type CropStorage = Views["crop_storage"]["Row"];

export type ItemKind = Enums["item_kind"];
export type TaskType = Enums["task_type"];
export type JournalType = Enums["journal_type"];
export type Season = Enums["season"];
export type AppCategory = Enums["app_category"];

export type CropStep = { title: string; when?: string; text: string };
export type GrowthStage = { name: string; days: number };
export type WeatherSnapshot = { temp: number; code: number; label: string };
