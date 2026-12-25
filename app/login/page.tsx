import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signIn } from "@/app/actions";
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const appMetadata = claims?.app_metadata as { role?: string } | undefined;
  if (claims?.sub) redirect(appMetadata?.role === "admin" ? "/" : appMetadata?.role === "driver" ? "/driver" : "/unauthorized");
  const params = await searchParams;
  return <main className="auth-page"><section className="auth-card">
    <div className="brand auth-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
    <div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div><h1>AGYLE DRIVES</h1>
    <p className="auth-description">Secure login for AGYLE administrators and drivers. Admins use their work email; drivers use their registered full name.</p>
    {params.error && <div className="auth-error" role="alert">{params.error}</div>}{params.success && <div className="success-message" role="status">{params.success}</div>}
    <form action={signIn} className="login-form">
      <label htmlFor="identifier">Admin email or Driver name</label><input id="identifier" name="identifier" type="text" autoComplete="username" placeholder="Enter your email or full driver name" required />
      <label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required />
      <button type="submit">Sign in <span>→</span></button>
    </form><div style={{ textAlign: "right", marginTop: 13, fontSize: 11 }}><a href="/forgot-password" style={{ color: "var(--green)", fontWeight: 700 }}>Forgot password?</a></div><div className="auth-foot">Authorised Agyle staff only · Secure sign-in</div>
  </section><div className="auth-copyright">© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC</div></main>;
}
