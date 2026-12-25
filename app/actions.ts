"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) redirect("/login?error=Please%20enter%20your%20email%20and%20password");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=Invalid%20email%20or%20password");
  const { data: { claims } } = await supabase.auth.getClaims();
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (!["admin", "dispatcher", "driver"].includes(appMetadata?.role ?? "")) {
    await supabase.auth.signOut();
    redirect("/login?error=Your%20account%20does%20not%20have%20an%20application%20role");
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
