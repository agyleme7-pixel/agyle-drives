import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";
import DriverDeliveryCard from "@/components/driver-delivery-card";
import DriverMapTracker from "@/components/driver-map-tracker";
import DriverDeliveryMap from "@/components/driver-delivery-map";
import DriverWorkspaceTabs from "@/components/driver-workspace-tabs";
import DriverOfflineManager from "@/components/driver-offline-manager";
import DriverInvoiceScanner from "@/components/driver-invoice-scanner";

export const dynamic = "force-dynamic";

const statusLabel: Record<string, string> = {
  pending: "Pending", assigned: "Assigned", picked_up: "Picked up",
  in_transit: "Out for delivery", delivered: "Delivered", failed: "Failed",
  rescheduled: "Rescheduled", cancelled: "Cancelled",
};

export default async function DriverHome({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");
  const appMetadata = claims.app_metadata as { role?: string } | undefined;
  if (appMetadata?.role !== "driver") redirect(appMetadata?.role === "admin" ? "/" : "/unauthorized");

  const [driverResult, params] = await Promise.all([
    supabase.from("drivers").select("id,full_name,employee_code,phone,license_number,license_expiry,is_active,is_on_duty").eq("user_id", claims.sub).maybeSingle(),
    searchParams,
  ]);
  const driver = driverResult.data;
  if (driverResult.error || !driver) {
    return <main className="auth-page"><section className="auth-card"><h1>Driver workspace</h1><div className="auth-error">Your driver profile could not be loaded. Please contact your administrator.</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></section></main>;
  }

  const { data: deliveryRows, error: deliveryError } = await supabase.from("deliveries")
    .select("id,delivery_number,customer_name,invoice_number,delivery_address,area,city,customer_phone,scheduled_date,scheduled_from,scheduled_to,status,priority,delivery_notes,delivered_at,latitude,longitude,google_maps_url")
    .eq("assigned_driver_id", driver.id)
    .in("status", ["pending","assigned","picked_up","in_transit"])
    .order("scheduled_date", { ascending: true });
  const deliveries = deliveryRows ?? [];
  const pendingDeliveries = deliveries.filter((item) => ["pending","assigned","picked_up","in_transit"].includes(item.status));
  const invoiceCount = new Set(deliveries.map((item) => item.invoice_number).filter(Boolean)).size;

  const deliveriesContent = (
    <>
      <DriverMapTracker driverId={driver.id} deliveryId={deliveries[0]?.id ?? null} initialOnDuty={driver.is_on_duty} />
      <DriverInvoiceScanner deliveries={deliveries} />
      <div className="driver-delivery-heading">
        <div><h2>My deliveries</h2><p>All active deliveries assigned to your driver account.</p></div>
        <span>{deliveries.length} ACTIVE</span>
      </div>
      {deliveryError ? <div className="auth-error">Could not load your assigned deliveries. Please refresh.</div> :
        deliveries.length === 0 ? <div className="empty-state"><strong>No active deliveries assigned</strong><p>Your administrator will assign customer invoice deliveries here.</p></div> :
        <div className="driver-delivery-list">
          {deliveries.map((item, index) => {
            return <article className="driver-delivery-card" key={item.id}>
              <DriverDeliveryCard
                deliveryId={item.id} deliveryNumber={item.delivery_number} invoiceNumber={item.invoice_number}
                customerName={item.customer_name} customerPhone={item.customer_phone}
                deliveryAddress={item.delivery_address} area={item.area} city={item.city}
                scheduledDate={item.scheduled_date} scheduledFrom={item.scheduled_from} scheduledTo={item.scheduled_to}
                deliveryNotes={item.delivery_notes} latitude={item.latitude} longitude={item.longitude}
                googleMapsUrl={item.google_maps_url} initialStatus={item.status} stopNumber={index + 1}
              />
            </article>;
          })}
        </div>}
    </>
  );

  const pendingContent = (
    <>
      <div className="driver-delivery-heading">
        <div><h2>Pending deliveries</h2><p>Deliveries that are not yet marked as completed.</p></div>
        <span>{pendingDeliveries.length} PENDING</span>
      </div>
      {pendingDeliveries.length === 0 ? <div className="empty-state"><strong>All caught up</strong><p>You have no pending deliveries right now.</p></div> :
        <div className="driver-pending-list">
          {pendingDeliveries.map((item, index) => (
            <article className="driver-pending-card" key={item.id}>
              <div className="driver-pending-top"><div><strong>{item.customer_name || "Customer"}</strong><small>{item.delivery_number}</small></div><span className={"dashboard-status status-" + item.status}>{statusLabel[item.status] || item.status}</span></div>
              <div className="driver-pending-meta"><span>Invoice <b>{item.invoice_number || "—"}</b></span><span>Phone <b>{item.customer_phone || "—"}</b></span></div>
              <p>{item.delivery_address}{[item.area,item.city].filter(Boolean).length ? " · " + [item.area,item.city].filter(Boolean).join(", ") : ""}</p>
              <a href="/driver">Open delivery details →</a>
            </article>
          ))}
        </div>}
    </>
  );

  return (
    <main className="driver-fullscreen-app">
      <header className="driver-fullscreen-header">
        <div className="brand driver-fullscreen-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="driver-fullscreen-user"><span>{driver.full_name}</span><form action={signOut}><button type="submit" className="logout-button">Sign out</button></form></div>
      </header>
      <DriverOfflineManager />
      <DriverWorkspaceTabs
        deliveryCount={deliveries.length}
        invoiceCount={invoiceCount}
        pendingCount={pendingDeliveries.length}
        deliveriesContent={deliveriesContent}
        mapContent={<DriverDeliveryMap deliveries={deliveries} driverId={driver.id} isOnDuty={driver.is_on_duty} />}
        pendingContent={pendingContent}
      />
    </main>
  );
}
