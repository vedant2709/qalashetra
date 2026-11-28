import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ArtistLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const approval = user?.artistApproval;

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
        <div className="h-20 max-w-3xl mx-auto px-margin flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">Qalashetra</Link>
            <span className="text-label-sm font-label-sm uppercase tracking-widest text-secondary font-bold">Artist</span>
          </div>
          <nav className="flex items-center gap-space-xs">
            {approval === "approved" && (
              <NavLink to="/artist/dashboard" className={link}>
                <span className="material-symbols-outlined text-[18px]">dashboard</span>
                <span className="hidden sm:inline">Dashboard</span>
              </NavLink>
            )}
            <NavLink to="/artist/profile" className={link}>
              <span className="material-symbols-outlined text-[18px]">person</span>
              <span className="hidden sm:inline">Profile</span>
            </NavLink>
            <button onClick={onLogout} className="ml-2 flex items-center gap-1.5 text-label-md font-label-md text-on-surface-variant hover:text-primary transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[18px]">logout</span>
            </button>
          </nav>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-margin py-space-xl">
        <Outlet />
      </main>
    </div>
  );
}
