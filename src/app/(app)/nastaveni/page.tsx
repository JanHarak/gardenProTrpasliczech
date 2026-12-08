import type { Metadata } from "next";
import { displayName, getAppContext, initials } from "@/lib/app-context";
import { MONTHS_GEN } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { requestOrigin } from "../../auth/_lib/redirect";
import { SettingsView, type GardenInviteInfo, type GardenMemberInfo, type SectionKey, type SessionInfo } from "./_components/SettingsView";

export const metadata: Metadata = { title: "Nastavení a profil" };

const SECTIONS: SectionKey[] = ["profil", "zahrady", "oznameni", "vzhled", "ucet", "data"];

/** Human-readable device from a user agent: "Chrome, Windows" */
function deviceName(ua: string | null | undefined): string {
  if (!ua) return "Neznámé zařízení";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : null;
  const os = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(ua)
            ? "Mac"
            : /Linux/.test(ua)
              ? "Linux"
              : null;
  return [browser, os].filter(Boolean).join(", ") || "Neznámé zařízení";
}

export default async function SettingsPage({ searchParams }: PageProps<"/nastaveni">) {
  const sp = await searchParams;
  const raw = typeof sp.sekce === "string" ? sp.sekce : null;
  const section = raw && (SECTIONS as string[]).includes(raw) ? (raw as SectionKey) : null;

  const ctx = await getAppContext();
  const supabase = await createClient();
  const [{ data: userData }, { data: sessions }, { data: claimsData }, { data: subs }, { data: growing }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("my_sessions"),
    supabase.auth.getClaims(),
    supabase.from("push_subscriptions").select("endpoint").eq("user_id", ctx.userId),
    supabase.from("user_crops").select("crop_pk").eq("user_id", ctx.userId).eq("growing", true),
  ]);
  const user = userData.user;
  const identities = user?.identities ?? [];
  const google = identities.find((i) => i.provider === "google");
  const hasPassword = identities.some((i) => i.provider === "email") || Boolean(user?.user_metadata?.zc_password_set);
  const currentSession = (claimsData?.claims as { session_id?: string } | undefined)?.session_id ?? null;

  const cropPks = (growing ?? []).map((g) => g.crop_pk);
  const { data: crops } = cropPks.length ? await supabase.from("crops").select("name").in("crop_pk", cropPks).order("name") : { data: [] };

  // Sharing: members and pending invites of the selected garden, only if the user owns it.
  let members: GardenMemberInfo[] = [];
  let invites: GardenInviteInfo[] = [];
  if (ctx.garden?.role === "owner") {
    const gardenId = ctx.garden.id;
    const [memberRes, inviteRes, origin] = await Promise.all([
      supabase.rpc("list_garden_members", { p_garden: gardenId }),
      supabase.rpc("list_garden_invites", { p_garden: gardenId }),
      requestOrigin(),
    ]);
    members = (memberRes.data ?? []).map((m) => ({ userId: m.user_id, name: m.name, role: m.role, createdAt: m.created_at }));
    invites = (inviteRes.data ?? []).map((i) => ({ id: i.id, role: i.role, url: `${origin}/pozvanka/${i.token}`, expiresAt: i.expires_at }));
  }

  const fmt = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  const sessionList: SessionInfo[] = (sessions ?? []).map((s) => ({
    id: s.id,
    name: deviceName(s.user_agent),
    meta: [s.ip, s.last_active ? `naposledy ${fmt.format(new Date(s.last_active))}` : null].filter(Boolean).join(" · "),
    current: s.id === currentSession,
  }));
  sessionList.sort((a, b) => Number(b.current) - Number(a.current));

  const since = new Date(ctx.profile.created_at);
  const sinceText = `${MONTHS_GEN[since.getMonth()]} ${since.getFullYear()}`;

  return (
    <SettingsView
      section={section}
      name={displayName(ctx.profile)}
      initials={initials(ctx.profile)}
      email={ctx.email ?? user?.email ?? ""}
      newEmail={user?.new_email ?? null}
      since={sinceText}
      profile={{
        first_name: ctx.profile.first_name,
        last_name: ctx.profile.last_name,
        nickname: ctx.profile.nickname ?? "",
        experience: ctx.profile.experience,
        avatar_url: ctx.profile.avatar_url,
      }}
      userId={ctx.userId}
      prefs={ctx.prefs}
      gardens={ctx.gardens.map((g) => ({
        id: g.id,
        name: g.name,
        municipality: g.municipality,
        region: g.region,
        garden_type: g.garden_type,
        size_category: g.size_category,
        share_token: g.share_token,
        role: g.role,
        shared: g.shared,
      }))}
      selectedGardenId={ctx.garden?.id ?? null}
      members={members}
      invites={invites}
      crops={(crops ?? []).map((c) => c.name ?? "").filter(Boolean)}
      googleEmail={google ? ((google.identity_data?.email as string | undefined) ?? ctx.email ?? "") : null}
      hasPassword={hasPassword}
      sessions={sessionList}
      pushEndpoints={(subs ?? []).map((s) => s.endpoint)}
      vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null}
    />
  );
}
