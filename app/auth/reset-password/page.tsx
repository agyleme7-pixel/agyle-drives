"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" && session) {
        setReady(true);
        setChecking(false);
      }
    });

    async function verifyRecovery() {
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
          if (active) setReady(true);
        } else {
          const { data, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          if (active && data.session) setReady(true);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not verify the reset link.");
      } finally {
        if (active) setChecking(false);
      }
    }
    void verifyRecovery();
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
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
    setMessage("Your password has been updated. You can now sign in with your new password.");
    setPassword("");
    setConfirmPassword("");
  }

  return <main className="auth-page"><section className="auth-card">
    <div className="brand auth-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
    <div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div>
    <h1>Reset your password</h1>
    <p className="auth-description">Choose a new secure password for your AGYLE DRIVES account.</p>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {message && <div className="success-message" role="status">{message}</div>}
    {checking && <p className="auth-description">Verifying your reset link…</p>}
    {!checking && !ready && !message && <div className="auth-error" role="alert">This reset link is invalid or expired. Please request a new one.</div>}
    {ready && <form onSubmit={handleSubmit} className="login-form">
      <label htmlFor="password">New password</label>
      <input id="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
      <label htmlFor="confirm-password">Confirm new password</label>
      <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
      <button type="submit" disabled={saving}>{saving ? "Updating…" : "Update password"} <span>→</span></button>
    </form>}
    <div style={{ textAlign: "center", marginTop: 20, fontSize: 11 }}><Link href="/login" style={{ color: "var(--green)", fontWeight: 700 }}>← Back to sign in</Link></div>
    <div className="auth-foot">Authorised Agyle staff only · Secure sign-in</div>
  </section><div className="auth-copyright">© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC</div></main>;
}
