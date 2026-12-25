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
