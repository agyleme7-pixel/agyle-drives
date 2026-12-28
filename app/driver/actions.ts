"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updateMyDeliveryStatusFast(deliveryId: string, nextStatus: string, notes: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub || appMetadata?.role !== "driver") {
    return { success: false as const, error: "Please sign in again." };
  }
  const id = deliveryId.trim();
  const status = nextStatus.trim();
  const cleanNotes = notes.trim();
  if (!id || !["picked_up", "in_transit", "delivered", "failed"].includes(status)) {
    return { success: false as const, error: "Invalid delivery status." };
  }
  if (status === "failed" && !cleanNotes) {
    return { success: false as const, error: "Please enter a reason for failed delivery." };
  }
  const { data: updated, error: updateError } = await supabase.rpc("driver_update_delivery_status", {
    p_delivery_id: id, p_next_status: status, p_notes: cleanNotes || null,
  });
  if (updateError) return { success: false as const, error: updateError.message };
  if (!updated) return { success: false as const, error: "Status was not changed. Please try again." };
  revalidatePath("/deliveries");
  revalidatePath("/");
  return { success: true as const };
}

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


export async function completeMyDeliveryFromScannedInvoice(deliveryId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub || appMetadata?.role !== "driver") {
    return { success: false as const, error: "Please sign in with your driver account." };
  }
  const id = deliveryId.trim();
  if (!id) return { success: false as const, error: "Delivery record was not found." };
  const { data: completed, error: completeError } = await (supabase as any).rpc("driver_update_delivery_status", {
    p_delivery_id: id,
    p_next_status: "delivered",
    p_notes: "Completed by driver after scanning invoice QR",
  });
  if (completeError) return { success: false as const, error: completeError.message };
  if (!completed) return { success: false as const, error: "Delivery could not be completed. Please contact Admin." };
  revalidatePath("/driver");
  revalidatePath("/deliveries");
  revalidatePath("/");
  return { success: true as const };
}


export async function canCreateDeliveryFromInvoice(invoiceNumber: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub || appMetadata?.role !== "driver") {
    return { success: false as const, canCreate: false, error: "Please sign in with your driver account." };
  }
  const invoice = invoiceNumber.trim();
  if (!invoice) return { success: false as const, canCreate: false, error: "Invoice number was not detected." };
  const { data: available, error: lookupError } = await (supabase as any).rpc("driver_can_create_invoice_delivery", {
    p_invoice_number: invoice,
  });
  if (lookupError) return { success: false as const, canCreate: false, error: lookupError.message };
  if (!available) return { success: false as const, canCreate: false, error: "This invoice already exists in the delivery system. Please contact Admin." };
  return { success: true as const, canCreate: true as const };
}

export async function createDeliveryFromScannedInvoice(input: {
  invoiceNumber: string;
  customerName: string;
  totalAmount: string;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub || appMetadata?.role !== "driver") {
    return { success: false as const, error: "Please sign in with your driver account." };
  }
  const invoiceNumber = input.invoiceNumber.trim();
  const customerName = input.customerName.trim();
  const totalAmount = Number(input.totalAmount);
  if (!invoiceNumber || !customerName || !Number.isFinite(totalAmount) || totalAmount < 0) {
    return { success: false as const, error: "Invoice number, customer name and valid total amount are required." };
  }
  const { data: deliveryId, error: createError } = await (supabase as any).rpc("driver_create_delivery_from_invoice", {
    p_invoice_number: invoiceNumber,
    p_customer_name: customerName,
    p_total_amount: totalAmount,
  });
  if (createError) return { success: false as const, error: createError.message };
  revalidatePath("/driver");
  revalidatePath("/deliveries");
  revalidatePath("/");
  return { success: true as const, deliveryId: deliveryId as string };
}
