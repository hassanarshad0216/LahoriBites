import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import LoadingState from "../components/ui/LoadingState.jsx";
import { LogoMark } from "../components/ui/LogoMark.jsx";

const content = {
  customer: {
    eyebrow: "Customer Portal",
    title: "Sign in to your account",
    subtitle: "Order food, track khata, and manage your mess plan.",
    heroEyebrow: "Welcome to Lahori Bites",
    heroTitle: <>Good food, <span className="text-accent">beautifully</span> managed.</>,
    heroText: "Order from the menu, track your khata balance, scan your QR for quick payments, and manage your mess plan — all in one place.",
    features: [
      ["Digital Khata", "Keep track of your balance and spending."],
      ["Mess Plans", "Subscribe to daily meal plans with ease."],
      ["Quick QR Payments", "Pay at the counter in seconds."],
    ],
  },
  admin: {
    eyebrow: "Admin Portal",
    title: "Welcome back",
    subtitle: "Sign in to manage Lahori Bites operations.",
    heroEyebrow: "Lahori Bites",
    heroTitle: <>Run your restaurant with <span className="text-accent">confidence.</span></>,
    heroText: "Manage customers, khata, mess subscriptions, billing, and daily operations from one secure admin panel.",
    features: [
      ["Khata", "Digital customer ledger."],
      ["Mess", "Meal plan tracking."],
      ["POS", "Fast counter billing."],
    ],
  },
};

function home_path(role) {
  return role === "admin" ? "/admin/dashboard" : "/customer/home";
}

export default function LoginPage({ initialRole = "customer" }) {
  const { user, login, logout, loading } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState(initialRole);
  const [form, setForm] = useState({ email: "", password: "", remember: true });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setRole(initialRole);
    setError("");
  }, [initialRole]);

  const select_role = (next_role) => {
    setRole(next_role);
    setError("");
    setForm((prev) => ({ ...prev, email: "", password: "" }));
  };

  const onChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const signed_in = await login(form.email, form.password, form.remember);
      if (signed_in.role !== role) {
        logout();
        setError(`These credentials are for the ${signed_in.role} portal. Switch to the ${signed_in.role} login below.`);
        return;
      }
      if (signed_in.role === "customer" && signed_in.status !== "approved") {
        logout();
        setError("Your registration is still pending admin approval.");
        return;
      }
      navigate(home_path(signed_in.role), { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  const copy = content[role];

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <LoadingState label="Preparing sign in..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream flex">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-charcoal p-12 flex-col justify-between">
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 15% 25%, #E8640C 0%, transparent 35%), radial-gradient(circle at 75% 75%, #D6A84F 0%, transparent 30%)" }} />
        <div className="relative"><LogoMark light size="lg" /></div>
        <div className="relative max-w-md">
          <p className="text-gold text-sm font-semibold tracking-[0.25em] uppercase mb-4">{copy.heroEyebrow}</p>
          <h1 className="text-4xl font-bold text-white leading-tight">{copy.heroTitle}</h1>
          <p className="mt-5 text-white/65 text-base leading-relaxed">{copy.heroText}</p>
          <div className="mt-10 space-y-4">
            {copy.features.map(([title, description]) => (
              <div key={title} className="flex items-start gap-3">
                <span className="mt-1 w-5 h-5 rounded-full bg-accent/20 text-accent flex items-center justify-center text-xs shrink-0">&#10003;</span>
                <div>
                  <p className="text-white text-sm font-medium">{title}</p>
                  <p className="text-white/50 text-xs mt-0.5">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-white/35 text-xs">&copy; {new Date().getFullYear()} Lahori Bites. Taste of Lahore.</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8"><LogoMark /></div>
          <div className="bg-white border border-border rounded-2xl shadow-[0_8px_30px_rgba(20,20,20,0.06)] p-8">
            <div className="mb-6">
              <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Lahori Bites</p>
              <h2 className="text-2xl font-bold text-ink mt-2">{copy.title}</h2>
              <p className="text-sm text-muted mt-2">{copy.subtitle}</p>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream-dark">
              <button type="button" onClick={() => select_role("customer")}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-colors ${role === "customer" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
                Customer
              </button>
              <button type="button" onClick={() => select_role("admin")}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-colors ${role === "admin" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
                Admin
              </button>
            </div>

            {user && (
              <div className="mb-5 rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">
                <p>
                  Already signed in as <span className="font-semibold">{user.name}</span> ({user.role})
                  {user.role === "customer" && user.status !== "approved" ? " — registration pending approval." : "."}
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {(user.role !== "customer" || user.status === "approved") && (
                    <button type="button" onClick={() => navigate(home_path(user.role), { replace: true })} className="font-semibold underline">Continue</button>
                  )}
                  <button type="button" onClick={() => { logout(); setError(""); }} className="font-semibold underline">Sign out</button>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-5 rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div>
            )}

            <form onSubmit={onSubmit} className="space-y-5">
              <Input
                label="Email address"
                name="email"
                type="email"
                placeholder={role === "admin" ? "admin@lahoribites.pk" : "you@example.com"}
                value={form.email}
                onChange={onChange}
                required
                autoComplete="email"
              />
              <Input
                label="Password"
                name="password"
                type="password"
                placeholder="Enter your password"
                value={form.password}
                onChange={onChange}
                required
                autoComplete="current-password"
              />
              <div className="flex items-center justify-between gap-4">
                <label className="flex items-center gap-2 text-sm text-muted cursor-pointer select-none">
                  <input type="checkbox" name="remember" checked={form.remember} onChange={onChange}
                    className="w-4 h-4 rounded border-border accent-[#E8640C]" />
                  Remember me
                </label>
                {role === "customer" && (
                  <Link to="/register" className="text-sm text-accent hover:text-accent-hover font-medium">Create account</Link>
                )}
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting ? "Signing in..." : `Sign in as ${role}`}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              {role === "customer" ? "Are you an admin?" : "Are you a customer?"}{" "}
              <button type="button" onClick={() => select_role(role === "customer" ? "admin" : "customer")}
                className="text-ink font-semibold hover:text-accent">
                {role === "customer" ? "Switch to admin login" : "Switch to customer login"}
              </button>
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-muted">One secure sign-in for the whole Lahori Bites system.</p>
        </div>
      </div>
    </div>
  );
}
