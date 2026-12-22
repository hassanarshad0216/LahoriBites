import { NavLink, Outlet, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { LogoMark } from "../ui/LogoMark.jsx";
import { formatRs } from "../../lib/api.js";

const links = [
  { to: "/customer/home", label: "Home", icon: "home" },
  { to: "/customer/menu", label: "Menu", icon: "menu" },
  { to: "/customer/khata", label: "My Khata", icon: "wallet" },
  { to: "/customer/qr", label: "QR Scanner", icon: "qr" },
  { to: "/customer/mess", label: "Mess", icon: "mess" },
  { to: "/customer/bills", label: "My Bills", icon: "bill" },
  { to: "/customer/profile", label: "Profile", icon: "user" },
];

function Icon({ name }) {
  const c = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
  const m = {
    home: <svg {...c}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>,
    menu: <svg {...c}><path d="M4 3h16v18l-2-1-2 1-2-1-2 1-2-1-2 1-2-1-2 1V3Z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>,
    wallet: <svg {...c}><path d="M21 12V7.5A2.5 2.5 0 0 0 18.5 5h-13A2.5 2.5 0 0 0 3 7.5v9A2.5 2.5 0 0 0 5.5 19h13a2.5 2.5 0 0 0 2.5-2.5V15"/><path d="M16 12h6v4h-6a2 2 0 1 1 0-4Z"/></svg>,
    qr: <svg {...c}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM17 17h4v4h-4z"/></svg>,
    mess: <svg {...c}><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>,
    bill: <svg {...c}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M16 13H8M16 17H8"/></svg>,
    user: <svg {...c}><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/></svg>,
  };
  return m[name] || m.home;
}

export default function CustomerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const balance = user?.khata?.currentBalance;

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="bg-charcoal text-white sticky top-0 z-30 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <Link to="/customer/home" className="shrink-0">
            <LogoMark light />
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? "bg-white/10 text-white" : "text-white/70 hover:text-white hover:bg-white/5"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {user?.khataActive && (
              <div className="hidden sm:flex items-center gap-2 bg-white/8 border border-white/10 rounded-xl px-3 py-2">
                <span className="w-2 h-2 rounded-full bg-gold" />
                <div className="leading-none">
                  <p className="text-[10px] uppercase tracking-wider text-white/50">Udhaar Balance</p>
                  <p className="text-sm font-semibold text-gold mt-1">{formatRs(balance ?? 0)}</p>
                </div>
              </div>
            )}
            <div className="hidden md:flex items-center gap-3 pl-3 border-l border-white/10">
              <div className="text-right">
                <p className="text-sm font-medium text-white">{user?.name}</p>
                <button onClick={handleLogout} className="text-xs text-white/50 hover:text-accent transition-colors">
                  Logout
                </button>
              </div>
              <div className="w-9 h-9 rounded-full bg-accent text-white font-bold flex items-center justify-center text-sm">
                {user?.name?.charAt(0)?.toUpperCase() || "C"}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="md:hidden text-sm text-white/70 hover:text-white px-2 py-1"
            >
              Logout
            </button>
          </div>
        </div>
      </header>


      {user?.khataActive && (
        <div className="sm:hidden px-4 pt-3">
          <div className="bg-white border border-border rounded-xl px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold" />
              <span className="text-xs font-medium text-muted uppercase tracking-wider">Udhaar Balance</span>
            </div>
            <span className="text-sm font-bold text-accent">{formatRs(balance ?? 0)}</span>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-8">
        <Outlet />
      </main>

      <footer className="hidden lg:block border-t border-border bg-white">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-muted">
          <span>&copy; {new Date().getFullYear()} Lahori Bites. All rights reserved.</span>
          <span className="text-gold font-medium">Taste of Lahore, managed with care.</span>
        </div>
      </footer>


      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-charcoal border-t border-white/10 px-2 py-2 z-30">
        <div className="grid grid-cols-5 gap-1">
          {links.filter((l) => ["Home", "Menu", "My Khata", "QR Scanner", "Profile"].includes(l.label)).map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2 rounded-lg text-[10px] font-medium transition-colors ${
                  isActive ? "text-accent" : "text-white/60"
                }`
              }
            >
              <Icon name={l.icon} />
              <span className="truncate w-full text-center">{l.label === "QR Scanner" ? "Scan" : l.label === "My Khata" ? "Khata" : l.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
