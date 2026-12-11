import { useState } from "react";
import { NavLink, Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const base =
  "flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[56px] text-[11px] font-medium transition-colors";
const navCls = ({ isActive }) => `${base} ${isActive ? "text-secondary" : "text-on-surface-variant"}`;

/**
 * App-style bottom tab bar — mobile only (hidden on md+ where the top nav shows).
 * Book · My Bookings · Account. Account opens a small sheet (profile + logout, or
 * a login link when signed out), since there's no dedicated account page yet.
 */
export default function BottomNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);

  // The booking flow has its own fixed Confirm bar — hide the tab bar there to
  // avoid two stacked bottom bars.
  if (pathname.startsWith("/book")) return null;

  const onLogout = async () => {
    setMenu(false);
    await logout();
    navigate("/");
  };

  return (
    <>
      {menu && (
        <>
          <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMenu(false)} />
          <div className="fixed bottom-[72px] right-3 z-50 md:hidden w-56 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest shadow-[0_12px_40px_-8px_rgba(10,41,71,0.22)] p-2">
            {user ? (
              <>
                <div className="px-3 py-2">
                  <div className="text-label-md font-label-md text-primary truncate">{user.name}</div>
                  <div className="text-body-sm text-on-surface-variant truncate">{user.email}</div>
                </div>
                <div className="h-px bg-outline-variant/40 my-1" />
                <button
                  onClick={onLogout}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-body-md text-on-surface hover:bg-surface-container flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[20px]">logout</span> Log out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMenu(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-body-md text-on-surface hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[20px]">login</span> Log in / Sign up
              </Link>
            )}
          </div>
        </>
      )}

      <nav className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-surface-container-lowest/95 backdrop-blur-xl border-t border-outline-variant/40 safe-bottom">
        <div className="flex items-stretch px-2">
          <NavLink to="/book" className={navCls}>
            <span className="material-symbols-outlined text-[24px]">palette</span>
            <span>Book</span>
          </NavLink>
          <NavLink to="/bookings" className={navCls}>
            <span className="material-symbols-outlined text-[24px]">confirmation_number</span>
            <span>Bookings</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            className={`${base} ${menu ? "text-secondary" : "text-on-surface-variant"}`}
          >
            <span className="material-symbols-outlined text-[24px]">person</span>
            <span>Account</span>
          </button>
        </div>
      </nav>
    </>
  );
}
