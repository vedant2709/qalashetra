import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function AdminLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/");
  };

  const link = ({ isActive }) =>
    `flex items-center gap-2 px-3 py-2 rounded-full text-label-md font-label-md transition-colors ${
      isActive ? "bg-secondary text-on-secondary" : "text-on-surface-variant hover:text-primary"
    }`;

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-6xl mx-auto px-margin flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">
              Qalashetra
            </Link>
            <span className="text-label-sm font-label-sm uppercase tracking-widest text-secondary font-bold">
              Admin
            </span>
          </div>
          <nav className="flex items-center gap-space-xs">
            <NavLink to="/admin/queue" className={link}>
              <span className="material-symbols-outlined text-[18px]">inbox</span>
              <span className="hidden sm:inline">Queue</span>
            </NavLink>
            <NavLink to="/admin/leads" className={link}>
              <span className="material-symbols-outlined text-[18px]">call</span>
              <span className="hidden sm:inline">Leads</span>
            </NavLink>
            <NavLink to="/admin/artists" className={link}>
              <span className="material-symbols-outlined text-[18px]">palette</span>
              <span className="hidden sm:inline">Artists</span>
            </NavLink>
            <NavLink to="/admin/promos" className={link}>
              <span className="material-symbols-outlined text-[18px]">sell</span>
              <span className="hidden sm:inline">Promos</span>
            </NavLink>
            <NavLink to="/admin/earnings" className={link}>
              <span className="material-symbols-outlined text-[18px]">payments</span>
              <span className="hidden sm:inline">Earnings</span>
            </NavLink>
            <button
              onClick={onLogout}
              className="ml-2 flex items-center gap-1.5 text-label-md font-label-md text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
            </button>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-margin py-space-xl">
        <Outlet />
      </main>
    </div>
  );
}
