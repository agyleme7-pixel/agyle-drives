import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";
import FleetLiveMap from "@/components/fleet-live-map";

export const dynamic = "force-dynamic";

export default async function LiveTrackingPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (error || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "admin") redirect("/unauthorized");

  const [driverResult, locationResult] = await Promise.all([
    supabase.from("drivers").select("id,full_name,employee_code,is_on_duty,is_active").eq("is_active", true).order("full_name"),
    supabase.from("driver_locations").select("id,driver_id,latitude,longitude,accuracy_m,recorded_at").order("recorded_at", { ascending: false }).limit(500),
  ]);
  const drivers = driverResult.data ?? [];
  const locations = locationResult.data ?? [];
  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
      <div className="nav-label">WORKSPACE</div>
      <a className="nav-item" href="/">▦ <span>Overview</span></a>
      <a className="nav-item" href="/deliveries">⇢ <span>Deliveries</span></a>
      <a className="nav-item" href="/drivers">♙ <span>Drivers</span></a>
      <a className="nav-item" href="/vehicles">▣ <span>Vehicles</span></a>
      <a className="nav-item" href="/customers">♧ <span>Customers</span></a>
      <a className="nav-item active" href="/live-tracking">⌖ <span>Live Tracking</span></a>
      <a className="nav-item" href="/admins">⚙ <span>Admin Management</span></a>
      <div className="sidebar-bottom"><div className="status-dot" /><span>Secure admin session</span><small>GPS MAP</small></div>
    </aside>
    <section className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Live Tracking</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
      <div className="content">
        <div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Live driver map</h1><p>View the latest GPS position shared by your drivers.</p></div><div className="date-chip">AUTO REFRESH · 15 SEC</div></div>
        {driverResult.error || locationResult.error ? <div className="auth-error">Could not load live tracking data. Check driver location permissions and database access.</div> :
          <section className="panel"><div className="panel-heading"><div><h2>Fleet locations</h2><p>Green markers are on-duty drivers. Grey markers are off duty or not currently sharing.</p></div><span className="progress-tag">{drivers.length} ACTIVE DRIVERS</span></div>
            <FleetLiveMap drivers={drivers} initialLocations={locations} />
          </section>}
        <div className="notice"><strong>Location privacy</strong><p>Driver GPS is collected only after the driver starts duty and grants browser location permission. The map shows the latest reported position, not continuous background tracking.</p></div>
        <footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
      </div>
    </section>
  </main>;
}
