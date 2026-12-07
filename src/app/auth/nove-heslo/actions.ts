"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MIN_PASSWORD } from "@/app/prihlaseni/validation";

export type NewPasswordState = { errors?: { password?: string; confirm?: string }; message?: string };

/** Sets a new password for the session created by the recovery link. */
export async function updatePassword(_prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const errors: NewPasswordState["errors"] = {};
  if (!password) errors.password = "Vyplňte nové heslo.";
  else if (password.length < MIN_PASSWORD) errors.password = `Heslo musí mít aspoň ${MIN_PASSWORD} znaků.`;
  if (password && confirm !== password) errors.confirm = "Hesla se neshodují. Napište nové heslo ještě jednou.";
  if (errors.password || errors.confirm) return { errors };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { message: "Odkaz pro obnovu hesla vypršel. Nechte si prosím poslat nový." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { errors: { password: "Nové heslo musí být jiné než to původní." } };
    if (error.code === "weak_password") return { errors: { password: "Heslo je příliš slabé. Přidejte velká písmena, číslice nebo další znaky." } };
    return { message: "Heslo se nepodařilo změnit. Zkuste to prosím znovu." };
  }
  redirect("/prehled");
}
