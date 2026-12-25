"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AcceptInvitePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const prepare = async () => {
      try {
        const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");

        if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) throw sessionError;
          window.history.replaceState(null, "", window.location.pathname);
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !data.session) {
          throw new Error("This invitation link is invalid or expired. Ask the administrator to send a new invite.");
        }
        setReady(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not verify invitation.");
      }
    };
    void prepare();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await supabase.auth.signOut();
    router.replace("/login?success=Password%20created.%20Ask%20the%20AGYLE%20DRIVES%20administrator%20to%20grant%20your%20Admin%20access%20before%20signing%20in.");
  }

  return <main className="auth-page"><section className="auth-card">
    <div className="brand auth-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
    <div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div>
    <h1>Accept your invitation</h1>
    <p className="auth-description">Create a secure password to finish setting up your AGYLE DRIVES account.</p>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {!ready && !error && <p className="auth-description">Verifying your invitation link…</p>}
    {ready && <form onSubmit={handleSubmit} className="login-form">
      <label htmlFor="password">New password</label>
      <input id="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
      <label htmlFor="confirm-password">Confirm password</label>
      <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Create password"} <span>→</span></button>
    </form>}
    <div className="auth-foot">Authorised Agyle staff only · Secure sign-in</div>
  </section><div className="auth-copyright">© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC</div></main>;
}
