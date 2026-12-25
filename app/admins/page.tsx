"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminAccount, signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function AdminsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");
  const appMetadata = claims.app_metadata as { role?: string } | undefined;
  if (appMetadata?.role !== "admin") redirect("/unauthorized");
  const params = await searchParams;

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item" href="/">▦ <span>Overview</span></a>
        <a className="nav-item" href="/deliveries">⇢ <span>Deliveries</span></a>
        <a className="nav-item" href="/drivers">♙ <span>Drivers</span></a>
        <a className="nav-item" href="/vehicles">▣ <span>Vehicles</span></a>
        <a className="nav-item" href="/customers">♧ <span>Customers</span></a>
        <a className="nav-item active" href="/admins">⚙ <span>Admin Management</span></a>
        <div className="sidebar-bottom"><div className="status-dot" /><span>Secure admin session</span><small>v0.8.0</small></div>
      </aside>
      <section className="main">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Admin Management</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
        <div className="content">
          <div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Admin Management</h1><p>Create secure administrator accounts for the AGYLE DRIVES web dashboard.</p></div><div className="date-chip">RESTRICTED ACCESS</div></div>
          {params.error && <div className="auth-error" role="alert">{params.error}</div>}
          {params.success && <div className="success-message" role="status">{params.success}</div>}
          <div className="module-grid admin-module-grid">
            <section className="panel">
              <div className="panel-heading"><div><h2>Create an admin account</h2><p>New user receives the Admin role immediately.</p></div></div>
              <form action={createAdminAccount} className="driver-form">
                <label htmlFor="email">Email address *</label>
                <input id="email" name="email" type="email" autoComplete="off" required maxLength={254} placeholder="name@company.com" />
                <label htmlFor="password">Temporary password *</label>
                <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} placeholder="At least 12 characters" />
                <button type="submit">Create Admin Account <span>→</span></button>
              </form>
              <p className="form-note">Use a unique, strong password and share it securely with the account owner. The password is sent directly to Supabase over HTTPS and is not stored in the app database.</p>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Access & security</h2><p>How administrator access is protected.</p></div></div>
              <div className="system-row"><span>Who can create admins</span><b className="good">EXISTING ADMINS ONLY</b></div>
              <div className="system-row"><span>Role storage</span><b className="good">SUPABASE APP METADATA</b></div>
              <div className="system-row"><span>Secret key</span><b className="good">SERVER-SIDE ONLY</b></div>
              <div className="notice"><strong>Important</strong><p>Never share the admin password in a group chat. The new administrator should sign in and change the temporary password after the first login.</p></div>
            </section>
          </div>
          <footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
        </div>
      </section>
    </main>
  );
}
