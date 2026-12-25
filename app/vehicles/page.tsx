import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createVehicle, signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (authError || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "admin") redirect("/unauthorized");

  const [{ data: vehicles, error }, params] = await Promise.all([
    supabase.from("vehicles").select("id, registration_number, make, model, color, vehicle_type, insurance_expiry, registration_expiry, is_active, created_at").order("created_at", { ascending: false }),
    searchParams,
  ]);
  const rows = vehicles ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const expiryLabel = (date: string | null) => {
    if (!date) return "Not entered";
    if (date < today) return "Expired";
    const days = Math.ceil((new Date(date + "T00:00:00").getTime() - new Date(today + "T00:00:00").getTime()) / 86400000);
    return days <= 30 ? "Expires soon" : date;
  };

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item" href="/">▦ <span>Overview</span></a>
        <a className="nav-item" href="/deliveries">⇢ <span>Deliveries</span></a>
        <a className="nav-item" href="/drivers">♙ <span>Drivers</span></a>
        <a className="nav-item active" href="/vehicles">▣ <span>Vehicles</span></a>
        <a className="nav-item" href="/customers">♧ <span>Customers</span></a>
        <div className="nav-item muted">⌖ <span>Live Tracking</span><small>PLANNED</small></div>
        <div className="sidebar-bottom"><div className="status-dot" /><span>Secure admin session</span><small>v0.4.0</small></div>
      </aside>
      <section className="main">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Vehicles</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
        <div className="content">
          <div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Vehicles</h1><p>Manage fleet registration, insurance and vehicle status.</p></div><div className="date-chip">{rows.length} REGISTERED</div></div>
          {params.error && <div className="auth-error" role="alert">{params.error}</div>}
          {params.success && <div className="success-message" role="status">{params.success}</div>}
          <div className="module-grid">
            <section className="panel">
              <div className="panel-heading"><div><h2>Add a vehicle</h2><p>Register a vehicle in your Agyle fleet.</p></div></div>
              <form action={createVehicle} className="driver-form">
                <label htmlFor="registration_number">Registration number *</label><input id="registration_number" name="registration_number" required maxLength={40} placeholder="e.g. Dubai A 12345" />
                <label htmlFor="make">Make</label><input id="make" name="make" maxLength={60} placeholder="e.g. Toyota" />
                <label htmlFor="model">Model</label><input id="model" name="model" maxLength={60} placeholder="e.g. Hiace" />
                <label htmlFor="vehicle_type">Vehicle type</label><select id="vehicle_type" name="vehicle_type" defaultValue=""><option value="">Select type</option><option>Car</option><option>Van</option><option>Pickup</option><option>Truck</option><option>Motorcycle</option><option>Other</option></select>
                <label htmlFor="color">Color</label><input id="color" name="color" maxLength={40} placeholder="Vehicle colour" />
                <label htmlFor="insurance_expiry">Insurance expiry</label><input id="insurance_expiry" name="insurance_expiry" type="date" />
                <label htmlFor="registration_expiry">Registration expiry (Mulkiya)</label><input id="registration_expiry" name="registration_expiry" type="date" />
                <label htmlFor="notes">Notes</label><textarea id="notes" name="notes" rows={3} maxLength={1000} placeholder="Optional fleet notes" />
                <button type="submit">Save vehicle <span>→</span></button>
              </form>
              <p className="form-note">Expiry dates are stored for fleet administration. Automatic reminder notifications can be added later.</p>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Fleet directory</h2><p>Vehicle records from your Supabase database.</p></div></div>
              {error ? <div className="auth-error">Could not load vehicles. Check database permissions.</div> : rows.length === 0 ? <div className="empty-state"><strong>No vehicles added yet</strong><p>Add your first fleet vehicle using the form.</p></div> :
                <div className="table-wrap"><table className="data-table"><thead><tr><th>VEHICLE</th><th>TYPE</th><th>INSURANCE</th><th>MULKIYA</th><th>STATUS</th></tr></thead><tbody>
                  {rows.map((vehicle) => <tr key={vehicle.id}><td><strong>{vehicle.registration_number}</strong><small>{[vehicle.make, vehicle.model, vehicle.color].filter(Boolean).join(" · ") || "Details not entered"}</small></td><td>{vehicle.vehicle_type || "—"}</td><td><span className={vehicle.insurance_expiry && vehicle.insurance_expiry < today ? "table-status" : vehicle.insurance_expiry && expiryLabel(vehicle.insurance_expiry) === "Expires soon" ? "table-status expiry-soon" : ""}>{expiryLabel(vehicle.insurance_expiry)}</span></td><td><span className={vehicle.registration_expiry && vehicle.registration_expiry < today ? "table-status" : vehicle.registration_expiry && expiryLabel(vehicle.registration_expiry) === "Expires soon" ? "table-status expiry-soon" : ""}>{expiryLabel(vehicle.registration_expiry)}</span></td><td><span className={vehicle.is_active ? "table-status active-status" : "table-status"}>{vehicle.is_active ? "ACTIVE" : "INACTIVE"}</span></td></tr>)}
                </tbody></table></div>}
            </section>
          </div>
          <footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
        </div>
      </section>
    </main>
  );
}
