import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createDelivery, updateDeliveryStatus, updateDeliveryAssignment, signOut } from "@/app/actions";
import InvoiceQrScanner from "@/components/invoice-qr-scanner";

export const dynamic = "force-dynamic";

const statusOptions = [
  ["pending", "Pending"], ["assigned", "Assigned"], ["picked_up", "Picked up"],
  ["in_transit", "In transit"], ["delivered", "Delivered"], ["failed", "Failed"],
  ["rescheduled", "Rescheduled"], ["cancelled", "Cancelled"],
] as const;
const statusLabel = (status: string) => statusOptions.find(([value]) => value === status)?.[1] ?? status;
const statusClass = (status: string) => status === "delivered" ? "active-status" : status === "failed" || status === "cancelled" ? "table-status" : status === "in_transit" || status === "picked_up" ? "delivery-progress" : "delivery-pending";

export default async function DeliveriesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (authError || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "admin") redirect("/unauthorized");

  const [deliveryResult, customerResult, driverResult, vehicleResult, eventResult, params] = await Promise.all([
    supabase.from("deliveries").select("id, delivery_number, customer_id, customer_name, invoice_number, assigned_driver_id, vehicle_id, status, priority, delivery_address, area, city, scheduled_date, scheduled_from, scheduled_to, customer_phone, reference_number, delivered_at, latitude, longitude, google_maps_url, created_at").order("created_at", { ascending: false }).limit(200),
    supabase.from("customers").select("id, customer_name, company_name, phone, address, area, city, latitude, longitude").order("customer_name"),
    supabase.from("drivers").select("id, full_name, employee_code, is_active, is_on_duty").order("full_name"),
    supabase.from("vehicles").select("id, registration_number, make, model, is_active").order("registration_number"),
    supabase.from("delivery_events").select("id, delivery_id, event_type, old_status, new_status, notes, occurred_at").order("occurred_at", { ascending: false }).limit(300),
    searchParams,
  ]);
  const deliveries = deliveryResult.data ?? [];
  const customers = customerResult.data ?? [];
  const drivers = driverResult.data ?? [];
  const vehicles = vehicleResult.data ?? [];
  const activeDrivers = drivers.filter((item) => item.is_active);
  const activeVehicles = vehicles.filter((item) => item.is_active);
  const events = eventResult.data ?? [];
  const customerMap = new Map(customers.map((item) => [item.id, item]));
  const driverMap = new Map(drivers.map((item) => [item.id, item]));
  const vehicleMap = new Map(vehicles.map((item) => [item.id, item]));
  const eventMap = new Map<string, (typeof events)[number]>();
  for (const event of events) if (!eventMap.has(event.delivery_id)) eventMap.set(event.delivery_id, event);
  const activeCount = deliveries.filter((item) => !["delivered", "failed", "cancelled"].includes(item.status)).length;

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item" href="/">▦ <span>Overview</span></a>
        <a className="nav-item active" href="/deliveries">⇢ <span>Deliveries</span></a>
        <a className="nav-item" href="/drivers">♙ <span>Drivers</span></a>
        <a className="nav-item" href="/vehicles">▣ <span>Vehicles</span></a>
        <a className="nav-item" href="/customers">♧ <span>Customers</span></a>
        <a className="nav-item" href="/live-tracking">⌖ <span>Live Tracking</span></a>
        <div className="sidebar-bottom"><div className="status-dot" /><span>Secure admin session</span><small>v0.6.0</small></div>
      </aside>
      <section className="main">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Deliveries</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
        <div className="content">
          <div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Deliveries</h1><p>Create, assign and track customer deliveries.</p></div><div className="date-chip">{activeCount} ACTIVE · {deliveries.length} TOTAL</div></div>
          {params.error && <div className="auth-error" role="alert">{params.error}</div>}
          {params.success && <div className="success-message" role="status">{params.success}</div>}
          {(deliveryResult.error || customerResult.error || driverResult.error || vehicleResult.error || eventResult.error) && <div className="auth-error">Some delivery data could not be loaded. Please refresh or check database permissions.</div>}
          <div className="module-grid delivery-module-grid">
            <section className="panel">
              <div className="panel-heading"><div><h2>Create a delivery</h2><p>Select a saved shop to reuse its address and map pin, then assign your team.</p></div></div>
              <form action={createDelivery} className="driver-form">
                <InvoiceQrScanner />
                <label htmlFor="customer_id">Saved customer (optional)</label>
                <select id="customer_id" name="customer_id" defaultValue=""><option value="">Select customer (optional)</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.customer_name}{customer.company_name ? " · " + customer.company_name : ""}{customer.latitude !== null && customer.longitude !== null ? " · MAP PIN SAVED" : ""}</option>)}</select>
                <label htmlFor="customer_name">Customer name *</label><input id="customer_name" name="customer_name" maxLength={160} placeholder="Required if no saved customer is selected" />
                <label htmlFor="invoice_number">Agyle invoice number *</label><input id="invoice_number" name="invoice_number" required maxLength={100} placeholder="Enter invoice number" />
                <label htmlFor="invoice_total_amount">Invoice total (AED) — QR value</label><input id="invoice_total_amount" name="invoice_total_amount" inputMode="decimal" placeholder="Auto-filled from QR when available" readOnly />
                <label htmlFor="delivery_address">Delivery address (optional for saved customers)</label><textarea id="delivery_address" name="delivery_address" rows={3} maxLength={1000} placeholder="Leave blank to use the saved customer address..." />
                <label htmlFor="area">Area</label><input id="area" name="area" maxLength={100} placeholder="e.g. Al Qusais Industrial Area" />
                <label htmlFor="city">City / Emirate</label><input id="city" name="city" defaultValue="Dubai" maxLength={100} />
                <label htmlFor="customer_phone">Customer contact number</label><input id="customer_phone" name="customer_phone" type="tel" maxLength={30} placeholder="+971..." />
                <label htmlFor="google_maps_url">Google Maps link (required only if customer has no saved map location and a driver is assigned)</label><input id="google_maps_url" name="google_maps_url" type="url" maxLength={2000} placeholder="Paste Google Maps share link" />
                <label htmlFor="assigned_driver_id">Assign driver</label>
                <select id="assigned_driver_id" name="assigned_driver_id" defaultValue=""><option value="">Unassigned</option>{activeDrivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.full_name}{driver.employee_code ? " · " + driver.employee_code : ""}{driver.is_on_duty ? " · ON DUTY" : ""}</option>)}</select>
                <label htmlFor="vehicle_id">Assign vehicle</label>
                <select id="vehicle_id" name="vehicle_id" defaultValue=""><option value="">No vehicle selected</option>{activeVehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.registration_number} {[vehicle.make, vehicle.model].filter(Boolean).join(" ")}</option>)}</select>
                <label htmlFor="scheduled_date">Scheduled date</label><input id="scheduled_date" name="scheduled_date" type="date" />
                <div className="time-pair"><div><label htmlFor="scheduled_from">From</label><input id="scheduled_from" name="scheduled_from" type="time" /></div><div><label htmlFor="scheduled_to">To</label><input id="scheduled_to" name="scheduled_to" type="time" /></div></div>
                <label htmlFor="priority">Priority</label><select id="priority" name="priority" defaultValue="normal"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select>
                <label htmlFor="reference_number">Other reference (optional)</label><input id="reference_number" name="reference_number" maxLength={100} placeholder="PO / other reference" />
                <label htmlFor="delivery_notes">Driver instructions</label><textarea id="delivery_notes" name="delivery_notes" rows={2} maxLength={1000} placeholder="Instructions visible to delivery team" />
                <label htmlFor="internal_notes">Internal notes</label><textarea id="internal_notes" name="internal_notes" rows={2} maxLength={1000} placeholder="Office-only notes" />
                <button type="submit">Create delivery <span>→</span></button>
              </form>
              <p className="form-note">A unique AGD delivery number and activity entry are generated automatically. Assigned deliveries start with Assigned status.</p>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Delivery register</h2><p>Latest 200 delivery records and status history.</p></div></div>
              {deliveries.length === 0 ? <div className="empty-state"><strong>No deliveries created yet</strong><p>Create your first delivery using the form.</p></div> :
                <div className="delivery-list">{deliveries.map((delivery) => {
                  const customer = delivery.customer_id ? customerMap.get(delivery.customer_id) : null;
                  const driver = delivery.assigned_driver_id ? driverMap.get(delivery.assigned_driver_id) : null;
                  const vehicle = delivery.vehicle_id ? vehicleMap.get(delivery.vehicle_id) : null;
                  const latestEvent = eventMap.get(delivery.id);
                  return <article className="delivery-card" key={delivery.id}>
                    <div className="delivery-card-head"><div><strong>{delivery.delivery_number}</strong><small>{delivery.scheduled_date ? new Date(delivery.scheduled_date + "T00:00:00").toLocaleDateString("en-AE") : "No scheduled date"}{delivery.scheduled_from ? " · " + delivery.scheduled_from.slice(0,5) : ""}{delivery.scheduled_to ? "–" + delivery.scheduled_to.slice(0,5) : ""}</small></div><span className={statusClass(delivery.status)}>{statusLabel(delivery.status)}</span></div>
                    <div className="delivery-address"><small>INVOICE · {delivery.invoice_number || "—"}</small><strong>{delivery.customer_name || customer?.customer_name || "Customer not linked"}</strong><span>{delivery.delivery_address}</span><small>{[delivery.area, delivery.city].filter(Boolean).join(", ")}</small></div>
                    <div className="delivery-meta"><span>Driver <b>{driver?.full_name || "Unassigned"}</b></span><span>Vehicle <b>{vehicle?.registration_number || "—"}</b></span><span>Priority <b className={delivery.priority === "urgent" ? "priority-urgent" : ""}>{delivery.priority.toUpperCase()}</b></span></div>
                    <div className="delivery-last-event">{latestEvent ? "Last update · " + latestEvent.event_type.replaceAll("_", " ") + " · " + new Date(latestEvent.occurred_at).toLocaleString("en-AE") : "No activity history"}</div>
                    <form action={updateDeliveryAssignment} className="assignment-update-form"><input type="hidden" name="delivery_id" value={delivery.id} /><label>Google Maps link {!delivery.latitude && !delivery.longitude ? "(required to assign driver)" : "(optional — saved map location exists)"}<input name="google_maps_url" type="url" maxLength={2000} defaultValue={delivery.google_maps_url ?? ""} placeholder="Paste Google Maps share link" /></label><label>Driver<select name="assigned_driver_id" defaultValue={delivery.assigned_driver_id ?? ""}><option value="">Unassigned</option>{delivery.assigned_driver_id && !driverMap.get(delivery.assigned_driver_id)?.is_active ? <option value={delivery.assigned_driver_id}>{driverMap.get(delivery.assigned_driver_id)?.full_name ?? "Inactive driver"} · currently assigned (inactive)</option> : null}{activeDrivers.map((item) => <option key={item.id} value={item.id}>{item.full_name}{item.employee_code ? " · " + item.employee_code : ""}</option>)}</select></label><label>Vehicle<select name="vehicle_id" defaultValue={delivery.vehicle_id ?? ""}><option value="">No vehicle</option>{delivery.vehicle_id && !vehicleMap.get(delivery.vehicle_id)?.is_active ? <option value={delivery.vehicle_id}>{vehicleMap.get(delivery.vehicle_id)?.registration_number ?? "Inactive vehicle"} · currently assigned (inactive)</option> : null}{activeVehicles.map((item) => <option key={item.id} value={item.id}>{item.registration_number}</option>)}</select></label><button type="submit">Save assignment</button></form>
                    <form action={updateDeliveryStatus} className="status-update-form"><input type="hidden" name="delivery_id" value={delivery.id} /><select name="status" defaultValue={delivery.status} aria-label={"Update status for " + delivery.delivery_number}>{statusOptions.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select><input name="status_notes" aria-label="Status note" maxLength={500} placeholder="Optional status note" /><button type="submit">Update status</button></form>
                  </article>;
                })}</div>}
            </section>
          </div>
          <footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
        </div>
      </section>
    </main>
  );
}
