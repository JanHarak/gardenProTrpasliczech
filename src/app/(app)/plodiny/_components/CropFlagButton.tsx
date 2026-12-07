"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { setUserCropFlag } from "../actions";

/**
 * Toggle for user_crops flags with optimistic UI.
 *  - variant "heart": 40 px round icon button on catalog cards (favorite)
 *  - variant "button": labelled secondary button on the crop detail
 */
export function CropFlagButton({
  cropPk,
  cropName,
  field,
  initial,
  variant = "button",
  className = "",
}: {
  cropPk: number;
  cropName: string;
  field: "favorite" | "growing";
  initial: boolean;
  variant?: "heart" | "button";
  className?: string;
}) {
  const [value, setValue] = useState(initial);
  const [optimistic, setOptimistic] = useOptimistic(value);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = () => {
    const next = !optimistic;
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const res = await setUserCropFlag(cropPk, field, next);
      if ("error" in res) setError(res.error);
      else setValue(next);
    });
  };

  if (variant === "heart") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={optimistic}
        aria-label={`Oblíbené: ${cropName}`}
        title={error ?? (optimistic ? "Odebrat z oblíbených" : "Přidat do oblíbených")}
        className={`flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-surface text-primary shadow-sm ${className}`}
      >
        <Icon name="heart" size={20} fill={optimistic ? "currentColor" : "none"} />
      </button>
    );
  }

  const label = field === "favorite" ? (optimistic ? "V oblíbených" : "Do oblíbených") : optimistic ? "Pěstuji" : "Pěstuji tuto plodinu";
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={optimistic}
        aria-busy={pending}
        className={`btn ${optimistic ? "btn-secondary border-primary bg-primary-tint text-primary-dark" : "btn-secondary"} ${className}`}
      >
        <Icon name={field === "favorite" ? "heart" : optimistic ? "check" : "sprout"} size={18} fill={field === "favorite" && optimistic ? "currentColor" : "none"} className="text-primary" />
        {label}
      </button>
      {error ? (
        <span role="alert" className="text-[13px] text-danger">
          {error}
        </span>
      ) : null}
    </span>
  );
}
