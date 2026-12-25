"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { claims }, error } = await supabase.auth.getClaims();
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "admin") redirect("/unauthorized");
  return { supabase, userId: claims.sub };
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) redirect("/login?error=Please%20enter%20your%20email%20and%20password");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=Invalid%20email%20or%20password");
  const { data: { claims } } = await supabase.auth.getClaims();
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (appMetadata?.role !== "admin") {
    await supabase.auth.signOut();
    redirect("/login?error=This%20web%20dashboard%20is%20currently%20for%20admins%20only");
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function createDriver(formData: FormData) {
  const { supabase } = await requireAdmin();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const employee_code = String(formData.get("employee_code") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const license_number = String(formData.get("license_number") ?? "").trim();
  const license_expiry = String(formData.get("license_expiry") ?? "").trim() || null;
  if (!full_name || !employee_code) redirect("/drivers?error=Driver%20name%20and%20employee%20code%20are%20required");
  const { error } = await supabase.from("drivers").insert({
    full_name, employee_code, phone: phone || null,
    license_number: license_number || null, license_expiry,
  });
  if (error) {
    const message = error.code === "23505" ? "Employee%20code%20already%20exists" : "Could%20not%20save%20driver";
    redirect("/drivers?error=" + message);
  }
  revalidatePath("/drivers");
  revalidatePath("/");
  redirect("/drivers?success=Driver%20added%20successfully");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
