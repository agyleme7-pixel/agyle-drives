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

export async function createVehicle(formData: FormData) {
  const { supabase } = await requireAdmin();
  const registration_number = String(formData.get("registration_number") ?? "").trim().toUpperCase();
  const make = String(formData.get("make") ?? "").trim();
  const model = String(formData.get("model") ?? "").trim();
  const color = String(formData.get("color") ?? "").trim();
  const vehicle_type = String(formData.get("vehicle_type") ?? "").trim();
  const insurance_expiry = String(formData.get("insurance_expiry") ?? "").trim() || null;
  const registration_expiry = String(formData.get("registration_expiry") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim();
  if (!registration_number) redirect("/vehicles?error=Vehicle%20registration%20number%20is%20required");
  const { error } = await supabase.from("vehicles").insert({
    registration_number, make: make || null, model: model || null,
    color: color || null, vehicle_type: vehicle_type || null,
    insurance_expiry, registration_expiry, notes: notes || null,
  });
  if (error) {
    const message = error.code === "23505" ? "Registration%20number%20already%20exists" : "Could%20not%20save%20vehicle";
    redirect("/vehicles?error=" + message);
  }
  revalidatePath("/vehicles");
  revalidatePath("/");
  redirect("/vehicles?success=Vehicle%20added%20successfully");
}

export async function createCustomer(formData: FormData) {
  const { supabase } = await requireAdmin();
  const customer_name = String(formData.get("customer_name") ?? "").trim();
  const company_name = String(formData.get("company_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const address = String(formData.get("address") ?? "").trim();
  const area = String(formData.get("area") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  if (!customer_name) redirect("/customers?error=Customer%20name%20is%20required");
  const { error } = await supabase.from("customers").insert({
    customer_name, company_name: company_name || null, phone: phone || null,
    email: email || null, address: address || null, area: area || null,
    city: city || null, notes: notes || null,
  });
  if (error) redirect("/customers?error=Could%20not%20save%20customer");
  revalidatePath("/customers");
  revalidatePath("/");
  redirect("/customers?success=Customer%20added%20successfully");
}
