"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

/** Reloads when the connection comes back (or on click). */
export function RetryButton() {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    const back = () => {
      setOnline(true);
      window.location.reload();
    };
    window.addEventListener("online", back);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", back);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={() => window.location.reload()} className="btn btn-primary min-h-[52px] rounded-xl px-6 text-base">
        <Icon name="rotate" size={18} />
        Zkusit znovu
      </button>
      <p className="caption m-0" aria-live="polite">
        {online === false ? "Čekáme na připojení, stránku pak obnovíme sami." : online ? "Připojení je zpět, načítáme…" : ""}
      </p>
    </div>
  );
}
