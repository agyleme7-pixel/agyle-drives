import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createCustomer, signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (authError || !claims?.sub) redirect("/login");
  if (appMetadata?.role !== "admin") redirect("/unauthorized");

  const [{ data: customers, error }, params] = await Promise.all([
    supabase.from("customers").select("id, customer_name, company_name, phone, email, address, area, city, latitude, longitude, notes, created_at").order("created_at", { ascending: false }),
    searchParams,
  ]);
  const rows = customers ?? [];

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item" href="/">▦ <span>Overview</span></a>
        <a className="nav-item" href="/deliveries">⇢ <span>Deliveries</span></a>
        <a className="nav-item" href="/drivers">♙ <span>Drivers</span></a>
        <a className="nav-item" href="/vehicles">▣ <span>Vehicles</span></a>
        <a className="nav-item active" href="/customers">♧ <span>Customers</span></a>
        <a className="nav-item" href="/live-tracking">⌖ <span>Live Tracking</span></a>
        <div className="sidebar-bottom"><div className="status-dot" /><span>Secure admin session</span><small>v0.5.0</small></div>
      </aside>
      <section className="main">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Customers</div><div className="top-right"><span className="environment">ADMIN</span><div className="avatar">AG</div><form action={signOut}><button className="logout-button" type="submit">Sign out</button></form></div></header>
        <div className="content">
          <div className="welcome"><div><div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>Customers</h1><p>Manage delivery contacts and customer addresses.</p></div><div className="date-chip">{rows.length} REGISTERED</div></div>
          {params.error && <div className="auth-error" role="alert">{params.error}</div>}
          {params.success && <div className="success-message" role="status">{params.success}</div>}
          <div className="module-grid">
            <section className="panel">
              <div className="panel-heading"><div><h2>Add a customer</h2><p>Save the delivery contact and location.</p></div></div>
              <form action={createCustomer} className="driver-form">
                <label htmlFor="customer_name">Customer name *</label><input id="customer_name" name="customer_name" required maxLength={160} placeholder="Contact person / customer" />
                <label htmlFor="company_name">Company name</label><input id="company_name" name="company_name" maxLength={160} placeholder="Business name (optional)" />
                <label htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" maxLength={30} placeholder="+971..." />
                <label htmlFor="email">Email</label><input id="email" name="email" type="email" maxLength={254} placeholder="name@company.com" />
                <label htmlFor="address">Delivery address</label><textarea id="address" name="address" rows={3} maxLength={1000} placeholder="Building, street, warehouse, landmark..." />
                <label htmlFor="area">Area</label><input id="area" name="area" maxLength={100} placeholder="e.g. Al Qusais" />
                <label htmlFor="city">City / Emirate</label><input id="city" name="city" defaultValue="Dubai" maxLength={100} placeholder="e.g. Dubai" />
                <div className="time-pair"><div><label htmlFor="latitude">Map latitude (optional)</label><input id="latitude" name="latitude" type="number" step="any" min="-90" max="90" placeholder="25.2048" /></div><div><label htmlFor="longitude">Map longitude (optional)</label><input id="longitude" name="longitude" type="number" step="any" min="-180" max="180" placeholder="55.2708" /></div></div>
                <p className="form-note">Enter exact map coordinates if available. Otherwise, the app will try to locate the shop from its address.</p>
                <label htmlFor="notes">Notes</label><textarea id="notes" name="notes" rows={3} maxLength={1000} placeholder="Delivery instructions or other notes" />
                <button type="submit">Save customer <span>→</span></button>
              </form>
              <p className="form-note">Shop coordinates are saved with the customer and copied into each delivery for driver navigation.</p>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Customer directory</h2><p>Customer contact and delivery details from Supabase.</p></div></div>
              {error ? <div className="auth-error">Could not load customers. Check database permissions.</div> : rows.length === 0 ? <div className="empty-state"><strong>No customers added yet</strong><p>Add your first customer using the form.</p></div> :
                <div className="table-wrap"><table className="data-table"><thead><tr><th>CUSTOMER</th><th>CONTACT</th><th>DELIVERY LOCATION</th><th>ADDED</th></tr></thead><tbody>
                  {rows.map((customer) => <tr key={customer.id}><td><strong>{customer.customer_name}</strong><small>{customer.company_name || "Individual customer"}</small></td><td>{customer.phone || "—"}<small>{customer.email || ""}</small></td><td><strong>{[customer.area, customer.city].filter(Boolean).join(", ") || "Location not entered"}</strong><small>{customer.address || ""}</small>{customer.latitude !== null && customer.longitude !== null ? <small><a href={"https://www.google.com/maps/search/?api=1&query=" + customer.latitude + "," + customer.longitude} target="_blank" rel="noreferrer">Open shop map ↗</a></small> : <small>Map pin not saved</small>}</td><td>{new Date(customer.created_at).toLocaleDateString("en-AE")}</td></tr>)}
                </tbody></table></div>}
            </section>
          </div>
          <footer>© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC <span>AGYLE DRIVES · INTERNAL SYSTEM</span></footer>
        </div>
      </section>
    </main>
  );
}
