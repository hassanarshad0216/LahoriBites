import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import { LogoMark } from "../../components/ui/LogoMark.jsx";

export default function CustomerRegister() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      const data = await register({
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });
      setSuccess(data.message || "Your account is waiting for admin approval.");
    } catch (err) {
      setError(err.message || "Unable to register.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex">
      <div className="hidden lg:flex lg:w-[44%] relative overflow-hidden bg-charcoal p-12 flex-col justify-between">
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 80% 20%, #E8640C 0%, transparent 35%), radial-gradient(circle at 20% 80%, #D6A84F 0%, transparent 30%)" }} />
        <div className="relative">
          <LogoMark light size="lg" />
        </div>
        <div className="relative max-w-md">
          <p className="text-gold text-sm font-semibold tracking-[0.25em] uppercase mb-4">Join Lahori Bites</p>
          <h1 className="text-4xl font-bold text-white leading-tight">
            Your table is <span className="text-accent">waiting.</span>
          </h1>
          <p className="mt-5 text-white/65 text-base leading-relaxed">
            Create an account to access the menu, your khata ledger, mess plans, and digital bills — all in one place.
          </p>
          <div className="mt-10 bg-white/5 border border-white/10 rounded-2xl p-5">
            <p className="text-white text-sm font-medium">How it works</p>
            <ol className="mt-4 space-y-3 text-sm text-white/65">
              <li className="flex gap-3"><span className="text-accent font-semibold">1.</span><span>Submit your registration details.</span></li>
              <li className="flex gap-3"><span className="text-accent font-semibold">2.</span><span>Our admin reviews and approves your account.</span></li>
              <li className="flex gap-3"><span className="text-accent font-semibold">3.</span><span>Sign in and start enjoying Lahori Bites.</span></li>
            </ol>
          </div>
        </div>
        <p className="relative text-white/35 text-xs">&copy; {new Date().getFullYear()} Lahori Bites.</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg">
          <div className="lg:hidden mb-8">
            <LogoMark />
          </div>
          <div className="bg-white border border-border rounded-2xl shadow-[0_8px_30px_rgba(20,20,20,0.06)] p-8">
            <div className="mb-8">
              <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Create Account</p>
              <h2 className="text-2xl font-bold text-ink mt-2">Register as a customer</h2>
              <p className="text-sm text-muted mt-2">Fill in your details to request access.</p>
            </div>

            {success ? (
              <div className="py-6">
                <div className="w-14 h-14 rounded-full bg-gold-soft text-[#A07A1A] flex items-center justify-center mb-5 mx-auto">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 3" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-ink text-center">Registration submitted</h3>
                <p className="mt-3 text-sm text-muted text-center leading-relaxed max-w-sm mx-auto">
                  {success}
                </p>
                <div className="mt-6 bg-cream border border-border rounded-xl px-4 py-3 text-sm text-ink text-center">
                  You’ll be able to sign in once an admin approves your account.
                </div>
                <div className="mt-6 flex justify-center">
                  <Link to="/login">
                    <Button>Back to Sign in</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {error && (
                  <div className="mb-5 rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">
                    {error}
                  </div>
                )}
                <form onSubmit={onSubmit} className="space-y-5">
                  <Input label="Full name" name="name" placeholder="e.g. Ayesha Khan" value={form.name} onChange={onChange} required />
                  <Input label="Email address" name="email" type="email" placeholder="you@example.com" value={form.email} onChange={onChange} required autoComplete="email" />
                  <Input label="Phone number" name="phone" type="tel" placeholder="03XX-XXXXXXX" value={form.phone} onChange={onChange} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <Input label="Password" name="password" type="password" placeholder="Min. 6 characters" value={form.password} onChange={onChange} required autoComplete="new-password" />
                    <Input label="Confirm password" name="confirm" type="password" placeholder="Re-enter password" value={form.confirm} onChange={onChange} required autoComplete="new-password" />
                  </div>
                  <p className="text-xs text-muted bg-cream rounded-lg px-3 py-2 border border-border">
                    After submitting, your account will be reviewed by the admin. Status: <span className="font-medium text-[#8A6820]">Pending approval</span>.
                  </p>
                  <Button type="submit" className="w-full" size="lg" disabled={loading}>
                    {loading ? "Submitting..." : "Create account"}
                  </Button>
                </form>
                <p className="mt-6 text-center text-sm text-muted">
                  Already have an account?{" "}
                  <Link to="/login" className="text-accent font-semibold hover:text-accent-hover">Sign in</Link>
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
