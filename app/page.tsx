const stats = [
  { label: "Today's Deliveries", value: "—", note: "Live data will appear after setup", icon: "↗" },
  { label: "Active Drivers", value: "—", note: "Driver accounts not connected", icon: "◎" },
  { label: "Vehicles on Duty", value: "—", note: "Fleet records not added", icon: "▣" },
  { label: "Pending Deliveries", value: "—", note: "Awaiting delivery data", icon: "◷" },
];

const steps = [
  ["01", "Connect Supabase", "Configure secure database access and authentication."],
  ["02", "Set up operations", "Add drivers, vehicles, delivery areas and user roles."],
  ["03", "Build driver app", "Create the Flutter app with offline delivery updates."],
  ["04", "Enable live tracking", "Track GPS only while a driver is on delivery duty."],
];

export default function Home() {
  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item active" href="/">▦ <span>Overview</span></a>
        <div className="nav-item muted">⇢ <span>Deliveries</span><small>SOON</small></div>
        <div className="nav-item muted">♙ <span>Drivers</span><small>SOON</small></div>
        <div className="nav-item muted">▣ <span>Vehicles</span><small>SOON</small></div>
        <div className="nav-item muted">⌖ <span>Live Tracking</span><small>SOON</small></div>
        <div className="sidebar-bottom"><div className="status-dot" /> <span>Project initialized</span><small>v0.1.0</small></div>
      </aside>

      <section className="main">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Overview</div><div className="top-right"><span className="environment">DEVELOPMENT</span><div className="avatar">AG</div></div></header>
        <div className="content">
          <div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Delivery operations</h1><p>One place to manage deliveries, drivers and your fleet.</p></div><div className="date-chip">INITIAL SETUP</div></div>
          <div className="section-heading"><div><h2>Operations overview</h2><p>Live operational metrics will appear here once connected.</p></div><span className="live-label"><i /> SYSTEM READY FOR SETUP</span></div>
          <div className="stats">{stats.map((item) => <article className="stat-card" key={item.label}><div className="stat-top"><span>{item.label}</span><b>{item.icon}</b></div><div className="stat-value">{item.value}</div><div className="stat-note">{item.note}</div></article>)}</div>
          <div className="lower-grid">
            <article className="panel setup-panel"><div className="panel-heading"><div><h2>Getting started</h2><p>Build your delivery platform in stages.</p></div><span className="progress-tag">0 / 4 COMPLETE</span></div><div className="steps">{steps.map(([number, title, description]) => <div className="step" key={number}><div className="step-number">{number}</div><div><h3>{title}</h3><p>{description}</p></div><span className="step-state">PENDING</span></div>)}</div></article>
            <article className="panel system-panel"><div className="panel-heading"><div><h2>System status</h2><p>Project infrastructure</p></div></div><div className="system-row"><span>Web dashboard</span><b className="good">INITIALIZED</b></div><div className="system-row"><span>Supabase project</span><b className="good">CREATED</b></div><div className="system-row"><span>Database schema</span><b className="waiting">NOT CONFIGURED</b></div><div className="system-row"><span>Driver application</span><b className="waiting">PLANNED</b></div><div className="notice"><strong>Security first</strong><p>Only the Supabase publishable key belongs in browser environment variables. Never expose service-role or secret keys.</p></div></article>
          </div>
          <footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
        </div>
      </section>
    </main>
  );
}
