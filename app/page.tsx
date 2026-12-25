import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

async function getCount(client: Awaited<ReturnType<typeof createClient>>, table: "deliveries" | "drivers" | "vehicles" | "customers") {
  const { count, error } = await client.from(table).select("*", { count: "exact", head: true });
  return error ? 0 : (count ?? 0);
}

const closedStatuses = ["delivered", "failed", "cancelled"];

export default async function Home() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");
  const appMetadata = claims.app_metadata as { role?: string } | undefined;
  if (appMetadata?.role !== "admin") redirect("/unauthorized");

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());

  const [deliveries, drivers, vehicles, customers, todayResult, activeResult, pendingResult,
    transitResult, deliveredResult, upcomingResult, recentResult] = await Promise.all([
    getCount(supabase, "deliveries"),
    getCount(supabase, "drivers"),
    getCount(supabase, "vehicles"),
    getCount(supabase, "customers"),
    supabase.from("deliveries").select("*", { count: "exact", head: true }).gte("created_at", new Date(new Date().setHours(0,0,0,0)).toISOString()),
    supabase.from("deliveries").select("*", { count: "exact", head: true }).not("status", "in", '("delivered","failed","cancelled")'),
    supabase.from("deliveries").select("*", { count: "exact", head: true }).in("status", ["pending", "assigned"]),
    supabase.from("deliveries").select("*", { count: "exact", head: true }).in("status", ["picked_up", "in_transit"]),
    supabase.from("deliveries").select("*", { count: "exact", head: true }).eq("status", "delivered"),
    supabase.from("deliveries").select("id, delivery_number, status, delivery_address, area, city, scheduled_date, scheduled_from")
      .gte("scheduled_date", today).not("status", "in", '("delivered","failed","cancelled")')
      .order("scheduled_date", { ascending: true }).order("scheduled_from", { ascending: true }).limit(6),
    supabase.from("deliveries").select("id, delivery_number, status, delivery_address, created_at")
      .order("created_at", { ascending: false }).limit(6),
  ]);

  const stats = [
    { label: "Total Deliveries", value: deliveries, note: "All delivery records", icon: "↗" },
    { label: "Active Deliveries", value: activeResult.count ?? 0, note: "Not yet closed", icon: "◷" },
    { label: "Registered Drivers", value: drivers, note: "Driver profiles", icon: "◎" },
    { label: "Registered Vehicles", value: vehicles, note: "Fleet records", icon: "▣" },
  ];
  const statusStats = [
    { label: "Pending / Assigned", value: pendingResult.count ?? 0 },
    { label: "Picked up / In transit", value: transitResult.count ?? 0 },
    { label: "Delivered", value: deliveredResult.count ?? 0 },
  ];

  return (
    <main className="shell"><aside className="sidebar">
      <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
      <div className="nav-label">WORKSPACE</div><a className="nav-item active" href="/">▦ <span>Overview</span></a>
      <a className="nav-item" href="/deliveries">⇢ <span>Deliveries</span></a><a className="nav-item" href="/drivers">♙ <span>Drivers</span></a>
      <a className="nav-item" href="/vehicles">▣ <span>Vehicles</span></a><a className="nav-item" href="/customers">♧ <span>Customers</span></a><a className="nav-item" href="/admins">⚙ <span>Admin Management</span></a>
      <div className="nav-item muted">⌖ <span>Live Tracking</span><small>PLANNED</small></div>
      <div className="sidebar-bottom"><div className="status-dot" /> <span>Secure admin session</span><small>v0.7.0</small></div>
    </aside><section className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Overview</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
      <div className="content"><div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Delivery operations</h1><p>Manage deliveries, drivers, customers and your fleet.</p></div><div className="date-chip">ADMIN WORKSPACE</div></div>
        <div className="section-heading"><div><h2>Operations overview</h2><p>Live counts from your AGYLE DRIVES database.</p></div><span className="live-label"><i /> CONNECTED TO SUPABASE</span></div>
        <div className="stats">{stats.map((item) => <article className="stat-card" key={item.label}><div className="stat-top"><span>{item.label}</span><b>{item.icon}</b></div><div className="stat-value">{item.value.toLocaleString()}</div><div className="stat-note">{item.note}</div></article>)}</div>
        <section className="panel status-overview"><div className="panel-heading"><div><h2>Delivery status</h2><p>Current workload by operational stage.</p></div><a className="panel-link" href="/deliveries">Open register →</a></div><div className="status-metrics">{statusStats.map((item) => <div className="status-metric" key={item.label}><span>{item.label}</span><strong>{item.value.toLocaleString()}</strong></div>)}</div></section>
        <div className="lower-grid"><article className="panel"><div className="panel-heading"><div><h2>Upcoming deliveries</h2><p>Scheduled from today onwards.</p></div><span className="progress-tag">{upcomingResult.data?.length ?? 0} SHOWN</span></div>
          {upcomingResult.error ? <p className="dashboard-empty">Upcoming deliveries could not be loaded.</p> : upcomingResult.data?.length ? <div className="dashboard-list">{upcomingResult.data.map((item) => <div className="dashboard-list-row" key={item.id}><div><b>{item.delivery_number}</b><small>{item.delivery_address}{item.area ? " · " + item.area : ""}</small></div><div className="dashboard-row-meta"><span>{item.scheduled_date}</span><b>{item.scheduled_from ? item.scheduled_from.slice(0,5) : "Time TBC"}</b></div></div>)}</div> : <p className="dashboard-empty">No upcoming deliveries scheduled.</p>}
        </article><article className="panel"><div className="panel-heading"><div><h2>Quick access</h2><p>Core administration modules</p></div><span className="progress-tag">ADMIN</span></div><div className="quick-links">
          <a href="/deliveries"><span>⇢</span><div><b>Deliveries</b><small>Create, assign and update deliveries</small></div><strong>→</strong></a>
          <a href="/drivers"><span>♙</span><div><b>Drivers</b><small>{drivers} registered driver profiles</small></div><strong>→</strong></a>
          <a href="/vehicles"><span>▣</span><div><b>Vehicles</b><small>{vehicles} fleet records</small></div><strong>→</strong></a>
          <a href="/customers"><span>♧</span><div><b>Customers</b><small>{customers} customer records</small></div><strong>→</strong></a>
          <a href="/admins"><span>⚙</span><div><b>Admin Management</b><small>Create administrator accounts</small></div><strong>→</strong></a>
        </div></article></div>
        <div className="lower-grid dashboard-bottom"><article className="panel"><div className="panel-heading"><div><h2>Recently created</h2><p>Latest delivery records.</p></div></div>
          {recentResult.error ? <p className="dashboard-empty">Recent deliveries could not be loaded.</p> : recentResult.data?.length ? <div className="dashboard-list">{recentResult.data.map((item) => <div className="dashboard-list-row" key={item.id}><div><b>{item.delivery_number}</b><small>{item.delivery_address}</small></div><span className={"dashboard-status status-" + item.status}>{item.status.replaceAll("_", " ")}</span></div>)}</div> : <p className="dashboard-empty">No deliveries created yet.</p>}
        </article><article className="panel system-panel"><div className="panel-heading"><div><h2>System status</h2><p>Project infrastructure</p></div></div>
          <div className="system-row"><span>Web dashboard</span><b className="good">AUTHENTICATED</b></div><div className="system-row"><span>Supabase database</span><b className="good">CONNECTED</b></div>
          <div className="system-row"><span>Database security</span><b className="good">RLS ENABLED</b></div><div className="system-row"><span>New deliveries today</span><b>{todayResult.count ?? 0}</b></div>
          <div className="notice"><strong>GPS privacy</strong><p>Driver location tracking will be enabled only while the driver is on delivery duty.</p></div>
        </article></div><footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
      </div></section></main>
  );
}
