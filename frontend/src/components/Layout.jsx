import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import VerifyBanner from "./VerifyBanner";
import BottomNav from "./BottomNav";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/");
  };

  const link = ({ isActive }) =>
    `px-3 py-2 rounded-full text-label-md font-label-md transition-colors ${
      isActive ? "bg-secondary text-on-secondary" : "text-on-surface-variant hover:text-primary"
    }`;

  return (
    <div className="min-h-screen bg-surface texture-grain">
      <header className="sticky top-0 z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-5xl mx-auto px-margin flex items-center justify-between">
          <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">
            Qalashetra
          </Link>
          <nav className="hidden md:flex items-center gap-space-xs">
            <NavLink to="/book" className={link}>Book</NavLink>
            {user && <NavLink to="/bookings" className={link}>My Bookings</NavLink>}
            {user?.role === "admin" && (
              <NavLink to="/admin/queue" className={link}>Admin</NavLink>
            )}
            {user ? (
              <button
                onClick={onLogout}
                className="ml-2 flex items-center gap-1.5 text-label-md font-label-md text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span className="hidden sm:inline">Logout</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="ml-2 rounded-full bg-primary px-4 py-2 text-label-md font-label-md text-on-primary"
              >
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-margin pt-space-xl pb-28 md:pb-space-xl">
        <VerifyBanner />
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
