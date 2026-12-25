import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createDriverAccount, updateDriverPassword, signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function DriversPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (authError || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "admin") redirect("/unauthorized");

  const [{ data: drivers, error }, params] = await Promise.all([
    supabase.from("drivers").select("id, full_name, employee_code, phone, license_number, license_expiry, is_active, is_on_duty, created_at").order("created_at", { ascending: false }),
    searchParams,
  ]);
  const rows = drivers ?? [];

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item" href="/">▦ <span>Overview</span></a>
        <a className="nav-item" href="/deliveries">⇢ <span>Deliveries</span></a>
        <a className="nav-item active" href="/drivers">♙ <span>Drivers</span></a>
        <a className="nav-item" href="/vehicles">▣ <span>Vehicles</span></a>
        <a className="nav-item" href="/customers">♧ <span>Customers</span></a>
        <div className="nav-item muted">⌖ <span>Live Tracking</span><small>PLANNED</small></div>
        <div className="sidebar-bottom"><div className="status-dot" /><span>Secure admin session</span><small>v0.3.0</small></div>
      </aside>
      <section className="main">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Drivers</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
        <div className="content">
          <div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Drivers</h1><p>Register and review your delivery drivers.</p></div><div className="date-chip">{rows.length} REGISTERED</div></div>
          {params.error && <div className="auth-error" role="alert">{params.error}</div>}
          {params.success && <div className="success-message" role="status">{params.success}</div>}
          <div className="module-grid">
            <section className="panel">
              <div className="panel-heading"><div><h2>Create a driver account</h2><p>Create the driver profile and secure login together.</p></div></div>
              <form action={createDriverAccount} className="driver-form">
                <label htmlFor="full_name">Driver full name *</label><input id="full_name" name="full_name" required maxLength={120} placeholder="Enter full name" />
                <label htmlFor="employee_code">Employee code *</label><input id="employee_code" name="employee_code" required maxLength={40} placeholder="e.g. AGD-001" />
                <label htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" maxLength={30} placeholder="+971..." />
                <label htmlFor="license_number">Driving licence number</label><input id="license_number" name="license_number" maxLength={80} />
                <label htmlFor="license_expiry">Licence expiry</label><input id="license_expiry" name="license_expiry" type="date" />
                
                <label htmlFor="driver_password">Driver login password *</label><input id="driver_password" name="password" type="password" autoComplete="new-password" required minLength={12} placeholder="At least 12 characters" />
                <button type="submit">Create Driver Account <span>→</span></button>
              </form>
              <p className="form-note">Drivers sign in using their registered full name and password. No email address is needed. Keep the password private and share it securely with the driver.</p>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Driver directory</h2><p>Latest driver records from Supabase.</p></div></div>
              {error ? <div className="auth-error">Could not load drivers. Check database permissions.</div> : rows.length === 0 ? <div className="empty-state"><strong>No drivers added yet</strong><p>Add your first driver using the form.</p></div> :
                <div className="table-wrap"><table className="data-table"><thead><tr><th>DRIVER</th><th>EMPLOYEE CODE</th><th>PHONE</th><th>LICENCE EXPIRY</th><th>STATUS</th></tr></thead><tbody>
                  {rows.map((driver) => <tr key={driver.id}><td><strong>{driver.full_name}</strong><small>{driver.license_number || "No licence number"}</small></td><td>{driver.employee_code}</td><td>{driver.phone || "—"}</td><td>{driver.license_expiry || "—"}</td><td><span className={driver.is_active ? "table-status active-status" : "table-status"}>{driver.is_active ? "ACTIVE" : "INACTIVE"}</span>{driver.is_on_duty && <small className="duty-label">ON DUTY</small>}<details className="mt-2"><summary className="cursor-pointer text-sm font-medium">Change Password</summary><form action={updateDriverPassword} className="mt-2 flex flex-col gap-2"><input type="hidden" name="driver_id" value={driver.id} /><input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" placeholder="New password (12+ chars)" className="w-full rounded border px-2 py-1 text-sm" /><button type="submit" className="rounded px-3 py-1 text-sm">Save Password</button></form></details></td></tr>)}
                </tbody></table></div>}
            </section>
          </div>
          <footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
        </div>
      </section>
    </main>
  );
}
