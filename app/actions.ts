"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createHash, randomUUID } from "node:crypto";

async function requireAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "admin") redirect("/unauthorized");
  return { supabase, userId: claims.sub };
}

export async function signIn(formData: FormData) {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!identifier || !password) redirect("/login?error=Enter%20your%20email%20or%20driver%20name%20and%20password");

  // Admins continue to use their email. Driver names map to a private,
  // deterministic Supabase Auth email that is never shown to the driver.
  const normalizedName = identifier.normalize("NFKC").trim().replace(/\\s+/g, " ").toLowerCase();
  const email = identifier.includes("@")
    ? identifier.toLowerCase()
    : "driver-" + createHash("sha256").update(normalizedName).digest("hex") + "@drivers.agyleme.com";

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=Invalid%20name%2Femail%20or%20password");
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (appMetadata?.role === "driver") {
    const { data: driver } = await supabase.from("drivers").select("is_active").eq("user_id", claims?.sub ?? "").maybeSingle();
    if (!driver?.is_active) {
      await supabase.auth.signOut();
      redirect("/login?error=This%20driver%20account%20is%20inactive.%20Contact%20your%20admin");
    }
    revalidatePath("/", "layout");
    redirect("/driver");
  }
  if (appMetadata?.role !== "admin") {
    await supabase.auth.signOut();
    redirect("/login?error=This%20account%20does%20not%20have%20dashboard%20access");
  }
  revalidatePath("/", "layout");
  redirect("/");
}


export async function createDriverAccount(formData: FormData) {
  const { supabase } = await requireAdmin();
  const full_name = String(formData.get("full_name") ?? "").normalize("NFKC").trim().replace(/\\s+/g, " ");
  const employee_code = String(formData.get("employee_code") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const license_number = String(formData.get("license_number") ?? "").trim();
  const license_expiry = String(formData.get("license_expiry") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!full_name || !employee_code) redirect("/drivers?error=Driver%20name%20and%20employee%20code%20are%20required");
  if (password.length < 12) redirect("/drivers?error=Password%20must%20be%20at%20least%2012%20characters");
  const normalizedName = full_name.toLowerCase();
  const internalEmail = "driver-" + createHash("sha256").update(normalizedName).digest("hex") + "@drivers.agyleme.com";
  const { data, error } = await supabase.functions.invoke("admin-create-driver", {
    body: { full_name, employee_code, phone, license_number, license_expiry, email: internalEmail, password },
  });
  if (error || !data?.success) {
    const message = data?.error || error?.message || "Could not create driver account";
    redirect("/drivers?error=" + encodeURIComponent(message).slice(0, 450));
  }
  revalidatePath("/drivers");
  revalidatePath("/");
  redirect("/drivers?success=" + encodeURIComponent("Driver login created for " + full_name));
}


export async function updateDriverPassword(formData: FormData) {
  const { supabase } = await requireAdmin();
  const driver_id = String(formData.get("driver_id") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!driver_id) redirect("/drivers?error=Select%20a%20valid%20driver");
  if (password.length < 12 || password.length > 128) {
    redirect("/drivers?error=Password%20must%20be%20between%2012%20and%20128%20characters");
  }
  const { data, error } = await supabase.functions.invoke("admin-update-driver-password", {
    body: { driver_id, password },
  });
  if (error || !data?.success) {
    const message = data?.error || error?.message || "Could not update driver password";
    redirect("/drivers?error=" + encodeURIComponent(message).slice(0, 450));
  }
  revalidatePath("/drivers");
  redirect("/drivers?success=" + encodeURIComponent("Password changed for " + data.driver.full_name));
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


export async function createAdminAccount(formData: FormData) {
  const { supabase } = await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/admins?error=Enter%20a%20valid%20email%20address");
  }
  if (password.length < 12) {
    redirect("/admins?error=Password%20must%20be%20at%20least%2012%20characters");
  }
  const { data, error } = await supabase.functions.invoke("admin-create-user", {
    body: { email, password },
  });
  if (error || !data?.success) {
    const message = data?.error || error?.message || "Could not create admin account";
    redirect("/admins?error=" + encodeURIComponent(message).slice(0, 450));
  }
  revalidatePath("/admins");
  redirect("/admins?success=" + encodeURIComponent("Admin account created for " + email));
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
  const city = String(formData.get("city") ?? "").trim() || "Dubai";
  const notes = String(formData.get("notes") ?? "").trim();
  const latValue = String(formData.get("latitude") ?? "").trim();
  const lngValue = String(formData.get("longitude") ?? "").trim();
  let latitude = latValue ? Number(latValue) : null;
  let longitude = lngValue ? Number(lngValue) : null;
  if (!customer_name) redirect("/customers?error=Customer%20or%20shop%20name%20is%20required");
  if ((latitude === null) !== (longitude === null) ||
      (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
      (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
    redirect("/customers?error=Enter%20valid%20latitude%20and%20longitude%20together");
  }
  if (latitude === null && address) {
    try {
      const query = [address, area, city, "United Arab Emirates"].filter(Boolean).join(", ");
      const response = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(query), {
        headers: { "User-Agent": "AGYLE-DRIVES/1.0" }, cache: "no-store",
      });
      if (response.ok) {
        const results = await response.json() as Array<{ lat: string; lon: string }>;
        if (results[0]) { latitude = Number(results[0].lat); longitude = Number(results[0].lon); }
      }
    } catch { /* Save the customer even if address geocoding is unavailable. */ }
  }
  const { error } = await supabase.from("customers").insert({
    customer_name, company_name: company_name || null, phone: phone || null,
    email: email || null, address: address || null, area: area || null,
    city, latitude, longitude, notes: notes || null,
  });
  if (error) redirect("/customers?error=Could%20not%20save%20customer");
  revalidatePath("/customers");
  revalidatePath("/deliveries");
  revalidatePath("/");
  redirect("/customers?success=" + encodeURIComponent(latitude !== null ? "Customer saved with map location" : "Customer saved. Add map coordinates if the address could not be located"));
}

function isValidGoogleMapsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "maps.app.goo.gl" || url.hostname === "goo.gl" || url.hostname === "maps.google.com" || url.hostname === "google.com" || url.hostname.endsWith(".google.com"));
  } catch { return false; }
}

const deliveryStatuses = ["pending", "assigned", "picked_up", "in_transit", "delivered", "failed", "cancelled", "rescheduled"] as const;
type DeliveryStatus = (typeof deliveryStatuses)[number];

export async function createDelivery(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const customer_id = String(formData.get("customer_id") ?? "").trim() || null;
  const entered_customer_name = String(formData.get("customer_name") ?? "").trim();
  const invoice_number = String(formData.get("invoice_number") ?? "").trim();
  const assigned_driver_id = String(formData.get("assigned_driver_id") ?? "").trim() || null;
  const vehicle_id = String(formData.get("vehicle_id") ?? "").trim() || null;
  let delivery_address = String(formData.get("delivery_address") ?? "").trim();
  let area = String(formData.get("area") ?? "").trim();
  let city = String(formData.get("city") ?? "").trim();
  const scheduled_date = String(formData.get("scheduled_date") ?? "").trim() || null;
  const scheduled_from = String(formData.get("scheduled_from") ?? "").trim() || null;
  const scheduled_to = String(formData.get("scheduled_to") ?? "").trim() || null;
  let customer_phone = String(formData.get("customer_phone") ?? "").trim();
  const reference_number = String(formData.get("reference_number") ?? "").trim();
  const priority = String(formData.get("priority") ?? "normal");
  const delivery_notes = String(formData.get("delivery_notes") ?? "").trim();
  const internal_notes = String(formData.get("internal_notes") ?? "").trim();
  const google_maps_url = String(formData.get("google_maps_url") ?? "").trim();

  if (!delivery_address && !customer_id) redirect("/deliveries?error=Delivery%20address%20or%20saved%20customer%20is%20required");
  if (!invoice_number) redirect("/deliveries?error=Invoice%20number%20is%20required");
  if (!["low", "normal", "high", "urgent"].includes(priority)) redirect("/deliveries?error=Invalid%20priority");
  if (scheduled_from && scheduled_to && scheduled_to < scheduled_from) redirect("/deliveries?error=End%20time%20must%20be%20after%20start%20time");

  let customer_name = entered_customer_name;
  if (customer_id) {
    const { data } = await supabase.from("customers").select("id,customer_name,address,area,city,phone").eq("id", customer_id).maybeSingle();
    if (!data) redirect("/deliveries?error=Selected%20customer%20was%20not%20found");
    customer_name = data.customer_name;
    delivery_address = delivery_address || data.address || "";
    area = area || data.area || "";
    city = city || data.city || "Dubai";
    customer_phone = customer_phone || data.phone || "";
  }
  if (!customer_name) redirect("/deliveries?error=Customer%20name%20is%20required");
  if (!delivery_address) redirect("/deliveries?error=Add%20a%20delivery%20address%20to%20the%20saved%20customer%20first");
  if (!city) city = "Dubai";
  if (assigned_driver_id) {
    const { data } = await supabase.from("drivers").select("id").eq("id", assigned_driver_id).eq("is_active", true).maybeSingle();
    if (!data) redirect("/deliveries?error=Selected%20driver%20is%20not%20active");
  }
  if (google_maps_url && !isValidGoogleMapsUrl(google_maps_url)) redirect("/deliveries?error=Enter%20a%20valid%20Google%20Maps%20link");
  if (vehicle_id) {
    const { data } = await supabase.from("vehicles").select("id").eq("id", vehicle_id).eq("is_active", true).maybeSingle();
    if (!data) redirect("/deliveries?error=Selected%20vehicle%20is%20not%20active");
  }

  const delivery_number = "AGD-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + randomUUID().slice(0, 6).toUpperCase();
  const status = assigned_driver_id ? "assigned" : "pending";
  let latitude: number | null = null;
  let longitude: number | null = null;
  let customerHasSavedPin = false;
  // Reuse the saved shop pin first; geocode the delivery address only for manual/unsaved customers.
  if (customer_id) {
    const { data: savedCustomer } = await supabase.from("customers")
      .select("latitude,longitude").eq("id", customer_id).maybeSingle();
    if (savedCustomer?.latitude !== null && savedCustomer?.longitude !== null && savedCustomer) {
      latitude = savedCustomer.latitude;
      longitude = savedCustomer.longitude;
      customerHasSavedPin = true;
    }
  }
  if (assigned_driver_id && !customerHasSavedPin && !google_maps_url) redirect("/deliveries?error=Google%20Maps%20link%20is%20required%20before%20assigning%20a%20driver%20when%20customer%20has%20no%20saved%20location");
  if (latitude === null && delivery_address) {
    try {
      const addressQuery = [delivery_address, area, city, "United Arab Emirates"].filter(Boolean).join(", ");
      const geoResponse = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(addressQuery), {
        headers: { "User-Agent": "AGYLE-DRIVES/1.0" }, cache: "no-store",
      });
      if (geoResponse.ok) {
        const geoResults = await geoResponse.json() as Array<{ lat: string; lon: string }>;
        if (geoResults[0]) { latitude = Number(geoResults[0].lat); longitude = Number(geoResults[0].lon); }
      }
    } catch { /* Delivery creation must still work if address lookup is unavailable. */ }
  }
  const { data: delivery, error } = await supabase.from("deliveries").insert({
    delivery_number, customer_id, customer_name, invoice_number, assigned_driver_id, vehicle_id, status,
    latitude, longitude, google_maps_url: google_maps_url || null,
    priority, delivery_address, area: area || null, city,
    scheduled_date, scheduled_from, scheduled_to,
    customer_phone: customer_phone || null,
    reference_number: reference_number || null,
    delivery_notes: delivery_notes || null,
    internal_notes: internal_notes || null,
    created_by: userId,
  }).select("id").single();

  if (error || !delivery) {
    const message = error?.code === "23505" ? "Delivery%20number%20already%20exists%2C%20please%20retry" : "Could%20not%20create%20delivery";
    redirect("/deliveries?error=" + message);
  }

  const { error: eventError } = await supabase.from("delivery_events").insert({
    delivery_id: delivery.id,
    event_type: "created",
    new_status: status,
    notes: assigned_driver_id ? "Delivery created and driver assigned" : "Delivery created",
    actor_user_id: userId,
  });
  if (eventError) {
    redirect("/deliveries?error=Delivery%20saved%20but%20activity%20log%20failed.%20Please%20contact%20support");
  }
  revalidatePath("/deliveries");
  revalidatePath("/");
  redirect("/deliveries?success=Delivery%20created%20successfully");
}

export async function updateDeliveryStatus(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const deliveryId = String(formData.get("delivery_id") ?? "").trim();
  const nextStatus = String(formData.get("status") ?? "") as DeliveryStatus;
  const notes = String(formData.get("status_notes") ?? "").trim();
  if (!deliveryId || !deliveryStatuses.includes(nextStatus)) redirect("/deliveries?error=Invalid%20delivery%20status%20request");

  const { data: current, error: readError } = await supabase.from("deliveries").select("id,status").eq("id", deliveryId).maybeSingle();
  if (readError || !current) redirect("/deliveries?error=Delivery%20record%20not%20found");
  if (current.status === nextStatus) redirect("/deliveries?success=No%20status%20change%20was%20needed");

  const delivered_at = nextStatus === "delivered" ? new Date().toISOString() : null;
  const { error } = await supabase.from("deliveries").update({
    status: nextStatus,
    delivered_at,
  }).eq("id", deliveryId);
  if (error) redirect("/deliveries?error=Could%20not%20update%20delivery%20status");

  const event_type = nextStatus === "delivered" ? "delivered" : nextStatus === "failed" ? "failed" : nextStatus === "rescheduled" ? "rescheduled" : "status_changed";
  const { error: eventError } = await supabase.from("delivery_events").insert({
    delivery_id: deliveryId, event_type, old_status: current.status,
    new_status: nextStatus, notes: notes || null, actor_user_id: userId,
  });
  if (eventError) redirect("/deliveries?error=Status%20updated%20but%20activity%20log%20failed");
  revalidatePath("/deliveries");
  revalidatePath("/");
  redirect("/deliveries?success=Delivery%20status%20updated");
}


export async function updateDeliveryAssignment(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const deliveryId = String(formData.get("delivery_id") ?? "").trim();
  const driverValue = String(formData.get("assigned_driver_id") ?? "").trim();
  const vehicleValue = String(formData.get("vehicle_id") ?? "").trim();
  const assigned_driver_id = driverValue || null;
  const vehicle_id = vehicleValue || null;
  const google_maps_url = String(formData.get("google_maps_url") ?? "").trim();
  if (!deliveryId) redirect("/deliveries?error=Invalid%20delivery%20assignment");

  if (assigned_driver_id) {
    const { data } = await supabase.from("drivers").select("id").eq("id", assigned_driver_id).eq("is_active", true).maybeSingle();
    if (!data) redirect("/deliveries?error=Selected%20driver%20is%20not%20active");
  }
  if (google_maps_url && !isValidGoogleMapsUrl(google_maps_url)) redirect("/deliveries?error=Enter%20a%20valid%20Google%20Maps%20link");
  if (vehicle_id) {
    const { data } = await supabase.from("vehicles").select("id").eq("id", vehicle_id).eq("is_active", true).maybeSingle();
    if (!data) redirect("/deliveries?error=Selected%20vehicle%20is%20not%20active");
  }

  const { data: current, error: readError } = await supabase.from("deliveries")
    .select("id,status,assigned_driver_id,vehicle_id,customer_id,latitude,longitude,google_maps_url").eq("id", deliveryId).maybeSingle();
  if (readError || !current) redirect("/deliveries?error=Delivery%20record%20not%20found");
  if (["delivered", "failed", "cancelled"].includes(current.status)) {
    redirect("/deliveries?error=Completed%20or%20closed%20deliveries%20cannot%20be%20reassigned");
  }
  let hasSavedCustomerLocation = false;
  if (current.customer_id) {
    const { data: savedCustomer } = await supabase.from("customers").select("latitude,longitude").eq("id", current.customer_id).maybeSingle();
    hasSavedCustomerLocation = !!savedCustomer && savedCustomer.latitude !== null && savedCustomer.longitude !== null;
  }
  if (assigned_driver_id && !hasSavedCustomerLocation && !google_maps_url && !current.google_maps_url) redirect("/deliveries?error=Google%20Maps%20link%20is%20required%20before%20assigning%20a%20driver%20when%20customer%20has%20no%20saved%20location");
  if (current.assigned_driver_id === assigned_driver_id && current.vehicle_id === vehicle_id && (!google_maps_url || google_maps_url === current.google_maps_url)) {
    redirect("/deliveries?success=No%20assignment%20change%20was%20needed");
  }

  const nextStatus = assigned_driver_id && current.status === "pending" ? "assigned"
    : !assigned_driver_id && current.status === "assigned" ? "pending" : current.status;
  const { error } = await supabase.from("deliveries").update({
    assigned_driver_id, vehicle_id, status: nextStatus, google_maps_url: google_maps_url || current.google_maps_url || null,
  }).eq("id", deliveryId);
  if (error) redirect("/deliveries?error=Could%20not%20update%20delivery%20assignment");

  const { error: eventError } = await supabase.from("delivery_events").insert({
    delivery_id: deliveryId, event_type: "assignment_changed",
    old_status: current.status, new_status: nextStatus,
    notes: google_maps_url ? "Driver and vehicle assignment updated; Google Maps link saved" : "Driver and vehicle assignment updated", actor_user_id: userId,
  });
  if (eventError) redirect("/deliveries?error=Assignment%20saved%20but%20activity%20log%20failed");
  revalidatePath("/deliveries");
  revalidatePath("/");
  redirect("/deliveries?success=Delivery%20assignment%20updated");
}
