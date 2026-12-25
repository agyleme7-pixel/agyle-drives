import { signOut } from "@/app/actions";
export default function UnauthorizedPage() {
  return <main className="auth-page"><section className="auth-card">
    <div className="brand auth-brand"><div className="brand-mark">A</div><div><strong>AGYLE</strong><span>DRIVES</span></div></div>
    <h1>Access not available</h1><p className="auth-description">Your account is signed in, but it does not have permission to access this workspace. Please contact your administrator.</p>
    <form action={signOut}><button className="auth-submit" type="submit">Sign out</button></form>
  </section></main>;
}
