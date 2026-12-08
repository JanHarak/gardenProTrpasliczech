import { Suspense } from "react";
import { BottomNav } from "@/components/shell/BottomNav";
import { NavProgress } from "@/components/shell/NavProgress";
import { Sidebar } from "@/components/shell/Sidebar";
import { TabletNav } from "@/components/shell/TabletNav";
import { displayName, getAppContext, initials } from "@/lib/app-context";

/**
 * Signed-in app shell: side menu ≥1024 px, wrapped top menu 600–1023 px,
 * bottom bar < 600 px. Pages render their own header (h1, garden switcher).
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await getAppContext();
  return (
    <div className="flex min-h-dvh bg-background">
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <Sidebar
        name={displayName(ctx.profile)}
        initials={initials(ctx.profile)}
        gardenName={ctx.garden?.name ?? null}
        avatarUrl={ctx.profile.avatar_url}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <TabletNav />
        <main id="obsah" className="flex-1 pb-24 min-[600px]:pb-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
