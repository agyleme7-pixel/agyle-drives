"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSending(true);
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    setSending(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setMessage("If an account exists for this email, a password reset link has been sent. Please check your inbox and spam folder.");
  }

  return <main className="auth-page"><section className="auth-card">
    <div className="brand auth-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
    <div className="eyebrow">AGYLE MIDDLE EAST · DUBAI, UAE</div>
    <h1>Forgot password?</h1>
    <p className="auth-description">Enter your registered work email. We’ll send you a secure link to reset your password.</p>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {message && <div className="success-message" role="status">{message}</div>}
    <form onSubmit={handleSubmit} className="login-form">
      <label htmlFor="email">Work email</label>
      <input id="email" type="email" autoComplete="email" placeholder="name@agyleme.com" value={email} onChange={e => setEmail(e.target.value)} required />
      <button type="submit" disabled={sending}>{sending ? "Sending…" : "Send reset link"} <span>→</span></button>
    </form>
    <div style={{ textAlign: "center", marginTop: 20, fontSize: 11 }}><Link href="/login" style={{ color: "var(--green)", fontWeight: 700 }}>← Back to sign in</Link></div>
    <div className="auth-foot">Authorised Agyle staff only · Secure sign-in</div>
  </section><div className="auth-copyright">© {new Date().getFullYear()} AGYLE MIDDLE EAST GENERAL TRADING LLC</div></main>;
}
