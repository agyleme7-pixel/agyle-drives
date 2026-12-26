"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updateMyDeliveryStatus(formData: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "driver") redirect("/unauthorized");

  const deliveryId = String(formData.get("delivery_id") ?? "").trim();
  const nextStatus = String(formData.get("status") ?? "").trim();
  const notes = String(formData.get("status_notes") ?? "").trim();
  if (!deliveryId || !["picked_up", "in_transit", "delivered", "failed"].includes(nextStatus)) {
    redirect("/driver?error=Invalid%20delivery%20status");
  }
  if (nextStatus === "failed" && !notes) {
    redirect("/driver?error=Please%20enter%20a%20reason%20for%20failed%20delivery");
  }

  const { error: updateError } = await supabase.rpc("driver_update_delivery_status", {
    p_delivery_id: deliveryId,
    p_next_status: nextStatus,
    p_notes: notes || null,
  });
  if (updateError) {
    redirect("/driver?error=" + encodeURIComponent(updateError.message).slice(0, 400));
  }
  revalidatePath("/driver");
  revalidatePath("/deliveries");
  revalidatePath("/");
  redirect("/driver?success=Delivery%20status%20updated");
}


export async function findUnassignedDeliveryByInvoice(invoiceNumber: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub || appMetadata?.role !== "driver") {
    return { success: false as const, error: "Please sign in with your driver account." };
  }
  const invoice = invoiceNumber.trim();
  if (!invoice) return { success: false as const, error: "Invoice number was not detected." };

  const { data: rows, error: lookupError } = await (supabase as any).rpc("driver_find_unassigned_delivery", {
    p_invoice_number: invoice,
  });
  if (lookupError) return { success: false as const, error: lookupError.message };
  const matches = (rows ?? []) as unknown as Array<{
    delivery_id: string;
    delivery_number: string;
    invoice_number: string;
    customer_name: string | null;
    customer_phone: string | null;
    delivery_address: string;
    area: string | null;
    city: string;
    latitude: number | null;
    longitude: number | null;
    status: string;
  }>;
  if (matches.length === 0) {
    return { success: false as const, error: "No unassigned delivery was found for this invoice." };
  }
  if (matches.length > 1) {
    return { success: false as const, error: "More than one unassigned delivery has this invoice number. Please contact Admin." };
  }
  return { success: true as const, delivery: matches[0] };
}

export async function claimScannedDelivery(deliveryId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub || appMetadata?.role !== "driver") {
    return { success: false as const, error: "Please sign in with your driver account." };
  }
  if (!deliveryId) return { success: false as const, error: "Invalid delivery." };

  const { error: claimError } = await (supabase as any).rpc("driver_claim_unassigned_delivery", {
    p_delivery_id: deliveryId,
  });
  if (claimError) return { success: false as const, error: claimError.message };
  revalidatePath("/driver");
  revalidatePath("/deliveries");
  revalidatePath("/");
  return { success: true as const };
}
