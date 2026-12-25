import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function DriverHome() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");
  const appMetadata = claims.app_metadata as { role?: string } | undefined;
  if (appMetadata?.role !== "driver") redirect(appMetadata?.role === "admin" ? "/" : "/unauthorized");

  const { data: driver, error: driverError } = await supabase
    .from("drivers")
    .select("full_name, employee_code, phone, license_number, license_expiry, is_active")
    .eq("user_id", claims.sub)
    .maybeSingle();

  return (
    <main className="auth-page">
      <section className="auth-card" style={{ maxWidth: 560 }}>
        <div className="brand auth-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
        <div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div>
        <h1>Driver workspace</h1>
        {driverError || !driver ? <div className="auth-error">Your driver profile could not be loaded. Please contact your administrator.</div> : <>
          <p className="auth-description">Welcome, {driver.full_name}. Your driver account is active.</p>
          <div className="system-row"><span>Employee code</span><b>{driver.employee_code}</b></div>
          <div className="system-row"><span>Mobile</span><b>{driver.phone || "Not added"}</b></div>
          <div className="system-row"><span>Driving licence</span><b>{driver.license_number || "Not added"}</b></div>
          <div className="system-row"><span>Licence expiry</span><b>{driver.license_expiry || "Not added"}</b></div>
          <div className="notice"><strong>Account ready</strong><p>Your login is linked to your driver profile. Delivery assignments and driver actions will appear here when enabled.</p></div>
        </>}
        <form action={signOut}><button className="logout-button" type="submit" style={{ marginTop: 18 }}>Sign out</button></form>
      </section>
      <div className="auth-copyright">© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC</div>
    </main>
  );
}
