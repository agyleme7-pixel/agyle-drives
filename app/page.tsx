import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

async function getCount(client: Awaited<ReturnType<typeof createClient>>, table: "deliveries" | "drivers" | "vehicles" | "customers") {
  const { count, error } = await client.from(table).select("*", { count: "exact", head: true });
  return error ? 0 : (count ?? 0);
}

export default async function Home() {
  const supabase = await createClient();
  const { data: { claims }, error } = await supabase.auth.getClaims();
  if (error || !claims?.sub) redirect("/login");
  const appMetadata = claims.app_metadata as { role?: string } | undefined;
  if (appMetadata?.role !== "admin") redirect("/unauthorized");

  const [deliveries, drivers, vehicles, customers, pendingResult, todayResult] = await Promise.all([
    getCount(supabase, "deliveries"), getCount(supabase, "drivers"), getCount(supabase, "vehicles"), getCount(supabase, "customers"),
    supabase.from("deliveries").select("*", { count: "exact", head: true }).in("status", ["pending", "assigned"]),
    supabase.from("deliveries").select("*", { count: "exact", head: true }).gte("created_at", new Date(new Date().setHours(0,0,0,0)).toISOString()),
  ]);
  const stats = [
    { label: "Total Deliveries", value: deliveries.toLocaleString(), note: "All delivery records", icon: "↗" },
    { label: "Registered Drivers", value: drivers.toLocaleString(), note: "Driver profiles", icon: "◎" },
    { label: "Registered Vehicles", value: vehicles.toLocaleString(), note: "Fleet records", icon: "▣" },
    { label: "Registered Customers", value: customers.toLocaleString(), note: "Customer and delivery contacts", icon: "♧" },
  ];
  return (
    <main className="shell"><aside className="sidebar">
      <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
      <div className="nav-label">WORKSPACE</div><a className="nav-item active" href="/">▦ <span>Overview</span></a>
      <a className="nav-item" href="/deliveries">⇢ <span>Deliveries</span></a><a className="nav-item" href="/drivers">♙ <span>Drivers</span></a>
      <a className="nav-item" href="/vehicles">▣ <span>Vehicles</span></a><a className="nav-item" href="/customers">♧ <span>Customers</span></a>
      <div className="nav-item muted">⌖ <span>Live Tracking</span><small>PLANNED</small></div>
      <div className="sidebar-bottom"><div className="status-dot" /> <span>Secure admin session</span><small>v0.2.0</small></div>
    </aside><section className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Overview</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
      <div className="content"><div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Delivery operations</h1><p>Manage deliveries, drivers, customers and your fleet.</p></div><div className="date-chip">ADMIN WORKSPACE</div></div>
        <div className="section-heading"><div><h2>Operations overview</h2><p>Live counts from your AGYLE DRIVES database.</p></div><span className="live-label"><i /> CONNECTED TO SUPABASE</span></div>
        <div className="stats">{stats.map((item) => <article className="stat-card" key={item.label}><div className="stat-top"><span>{item.label}</span><b>{item.icon}</b></div><div className="stat-value">{item.value}</div><div className="stat-note">{item.note}</div></article>)}</div>
        <div className="lower-grid"><article className="panel setup-panel"><div className="panel-heading"><div><h2>Quick access</h2><p>Core administration modules</p></div><span className="progress-tag">ADMIN</span></div><div className="quick-links">
          <a href="/deliveries"><span>⇢</span><div><b>Deliveries</b><small>View and manage delivery records</small></div><strong>→</strong></a>
          <a href="/drivers"><span>♙</span><div><b>Drivers</b><small>Driver profiles and duty status</small></div><strong>→</strong></a>
          <a href="/vehicles"><span>▣</span><div><b>Vehicles</b><small>Fleet and registration records</small></div><strong>→</strong></a>
          <a href="/customers"><span>♧</span><div><b>Customers</b><small>Customer and delivery addresses</small></div><strong>→</strong></a>
        </div></article><article className="panel system-panel"><div className="panel-heading"><div><h2>System status</h2><p>Project infrastructure</p></div></div>
          <div className="system-row"><span>Web dashboard</span><b className="good">AUTHENTICATED</b></div><div className="system-row"><span>Supabase database</span><b className="good">CONNECTED</b></div>
          <div className="system-row"><span>Database security</span><b className="good">RLS ENABLED</b></div><div className="system-row"><span>Today's new deliveries</span><b>{todayResult.count ?? 0}</b></div>
          <div className="notice"><strong>GPS privacy</strong><p>Driver location tracking will be enabled only while the driver is on delivery duty.</p></div>
        </article></div><footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
      </div></section></main>
  );
}
