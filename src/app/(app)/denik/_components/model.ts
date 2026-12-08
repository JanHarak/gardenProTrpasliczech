import type { JournalType } from "@/lib/types";

/** Serializable view models passed from the server page to client components. */

export type ItemOption = { id: string; name: string };
export type CropRef = { cropPk: number; name: string; slug?: string | null };
export type PhotoRef = { path: string; url: string | null };

export type TimelineEntry = {
  id: string;
  type: JournalType;
  text: string;
  /** Prague local date/time */
  date: string;
  time: string;
  item: ItemOption | null;
  crop: CropRef | null;
  weather: string | null;
  photos: PhotoRef[];
  fromTask: boolean;
  harvestKg: number | null;
  /** True when the signed-in user wrote this entry (only they may edit/delete it). */
  own: boolean;
  /** Author's name, shown on a shared garden's entries written by someone else. */
  author: string | null;
};

export type DayGroup = { date: string; label: string; entries: TimelineEntry[] };
export type MonthGroup = { key: string; label: string; days: DayGroup[] };

/** Initial values for the entry form */
export type Draft = {
  id: string | null;
  type: JournalType;
  date: string;
  time: string;
  text: string;
  gardenItemId: string | null;
  crop: CropRef | null;
  harvestKg: string;
  fromTaskId: string | null;
  fromTaskTitle: string | null;
  photos: PhotoRef[];
};
