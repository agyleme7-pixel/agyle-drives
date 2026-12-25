import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";
import { updateMyDeliveryStatus } from "@/app/driver/actions";
import DriverMapTracker from "@/components/driver-map-tracker";
import DriverDeliveryMap from "@/components/driver-delivery-map";
import DriverWorkspaceTabs from "@/components/driver-workspace-tabs";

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
    .select("id,delivery_number,customer_name,invoice_number,delivery_address,area,city,customer_phone,scheduled_date,scheduled_from,scheduled_to,status,priority,delivery_notes,delivered_at,latitude,longitude")
    .eq("assigned_driver_id", driver.id)
    .in("status", ["pending","assigned","picked_up","in_transit"])
    .order("scheduled_date", { ascending: true });
  const deliveries = deliveryRows ?? [];
  const pendingDeliveries = deliveries.filter((item) => ["pending","assigned","picked_up","in_transit"].includes(item.status));
  const invoiceCount = new Set(deliveries.map((item) => item.invoice_number).filter(Boolean)).size;

  const deliveriesContent = (
    <>
      <div className="driver-delivery-heading">
        <div><h2>My deliveries</h2><p>All active deliveries assigned to your driver account.</p></div>
        <span>{deliveries.length} ACTIVE</span>
      </div>
      {deliveryError ? <div className="auth-error">Could not load your assigned deliveries. Please refresh.</div> :
        deliveries.length === 0 ? <div className="empty-state"><strong>No active deliveries assigned</strong><p>Your administrator will assign customer invoice deliveries here.</p></div> :
        <div className="driver-delivery-list">
          {deliveries.map((item, index) => {
            const nextOptions = item.status === "assigned" || item.status === "pending"
              ? [["picked_up","Picked up"],["in_transit","Out for delivery"],["failed","Failed"]]
              : item.status === "picked_up"
                ? [["in_transit","Out for delivery"],["delivered","Delivered"],["failed","Failed"]]
                : [["delivered","Delivered"],["failed","Failed"]];
            const destination = item.latitude !== null && item.longitude !== null
              ? item.latitude + "," + item.longitude
              : [item.delivery_address,item.area,item.city,"UAE"].filter(Boolean).join(", ");
            return <article className="driver-delivery-card" key={item.id}>
              <div className="driver-delivery-card-head"><div><strong>STOP {index + 1} · {item.delivery_number}</strong><small>Invoice: {item.invoice_number || "—"}</small></div><span className={"dashboard-status status-" + item.status}>{statusLabel[item.status] || item.status}</span></div>
              <div className="driver-customer"><b>{item.customer_name || "Customer"}</b><span>{item.customer_phone || "No contact number"}</span></div>
              <div className="driver-address">{item.delivery_address}<small>{[item.area,item.city].filter(Boolean).join(", ")}</small></div>
              <a className="map-navigation-link start-drive-link" href={"https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination) + "&travelmode=driving&dir_action=navigate"} target="_blank" rel="noreferrer">Start Drive · Open in Google Maps ↗</a>
              <div className="driver-schedule">{item.scheduled_date ? new Date(item.scheduled_date + "T00:00:00").toLocaleDateString("en-AE") : "Date not scheduled"}{item.scheduled_from ? " · " + item.scheduled_from.slice(0,5) : ""}{item.scheduled_to ? "–" + item.scheduled_to.slice(0,5) : ""}</div>
              {item.delivery_notes && <div className="driver-instructions"><b>Instructions</b><p>{item.delivery_notes}</p></div>}
              {(item.status === "picked_up" || item.status === "in_transit") && <form action={updateMyDeliveryStatus} className="driver-complete-form"><input type="hidden" name="delivery_id" value={item.id} /><input type="hidden" name="status" value="delivered" /><button type="submit">Complete Delivery ✓</button></form>}
              <form action={updateMyDeliveryStatus} className="driver-status-form">
                <input type="hidden" name="delivery_id" value={item.id} />
                <select name="status" aria-label={"New status for " + item.delivery_number} defaultValue={nextOptions[0][0]}>
                  {nextOptions.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <input name="status_notes" maxLength={500} placeholder="Note / failed reason (required for Failed)" aria-label="Delivery status note" />
                <button type="submit">Update</button>
              </form>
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
              <a href="#driver-tab-deliveries" onClick={(event) => { event.preventDefault(); document.getElementById("driver-tab-deliveries")?.click(); }}>Open delivery details →</a>
            </article>
          ))}
        </div>}
    </>
  );

  return (
    <main className="auth-page driver-workspace-page">
      <section className="auth-card driver-workspace-card">
        <div className="driver-workspace-top">
          <div className="brand auth-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
          <span className="environment">DRIVER</span>
        </div>
        <div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div>
        <h1>Driver workspace</h1>
        <p className="auth-description">Welcome, {driver.full_name}. Your driver account is active.</p>
        <div className="driver-profile-grid">
          <div><span>Employee code</span><b>{driver.employee_code || "—"}</b></div>
          <div><span>Mobile</span><b>{driver.phone || "Not added"}</b></div>
          <div><span>Driving licence</span><b>{driver.license_number || "Not added"}</b></div>
          <div><span>Licence expiry</span><b>{driver.license_expiry || "Not added"}</b></div>
        </div>
        {params.error && <div className="auth-error" role="alert">{params.error}</div>}
        {params.success && <div className="success-message" role="status">{params.success}</div>}
        <DriverMapTracker driverId={driver.id} deliveryId={deliveries[0]?.id ?? null} initialOnDuty={driver.is_on_duty} />
        <DriverWorkspaceTabs
          deliveryCount={deliveries.length}
          invoiceCount={invoiceCount}
          pendingCount={pendingDeliveries.length}
          deliveriesContent={deliveriesContent}
          mapContent={<DriverDeliveryMap deliveries={deliveries} />}
          pendingContent={pendingContent}
        />
        <form action={signOut}><button className="logout-button" type="submit" style={{ marginTop: 18 }}>Sign out</button></form>
      </section>
      <div className="auth-copyright">© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC</div>
    </main>
  );
}
