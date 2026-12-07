import type { IconName } from "@/components/icons";

/** crop_profiles.icon is free text; only use names that exist in icons.tsx */
const CROP_ICONS = new Set<string>([
  "leaf", "sprout", "garlic", "carrot", "tomato", "apple", "flower", "herb", "bean", "onion", "cabbage",
  "leek", "potato", "pepper", "cucumber", "pumpkin", "strawberry", "tree",
]);

const CATEGORY_ICON: Record<string, IconName> = { vegetable: "leaf", fruit: "apple", herb: "herb", flower: "flower" };

export function cropIconName(icon: string | null | undefined, category?: string | null): IconName {
  if (icon && CROP_ICONS.has(icon)) return icon as IconName;
  if (category && CATEGORY_ICON[category]) return CATEGORY_ICON[category];
  return "leaf";
}
