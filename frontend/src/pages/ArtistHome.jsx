import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ArtistHome() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-5xl mx-auto px-margin flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">
              Qalashetra
            </Link>
            <span className="text-label-sm font-label-sm uppercase tracking-widest text-secondary font-bold">
              Artist
            </span>
          </div>
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 text-label-md font-label-md text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-margin py-space-xl">
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/40 p-10 text-center shadow-[0_8px_32px_-8px_rgba(10,41,71,0.1)]">
          <div className="w-16 h-16 rounded-2xl bg-secondary/10 text-secondary grid place-items-center mx-auto mb-5">
            <span className="material-symbols-outlined text-[32px]">palette</span>
          </div>
          <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">
            Welcome, {user?.name}!
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-3 leading-relaxed">
            You're registered as an artist on Qalashetra. We’ll start sending you gigs as hosts book.
            Your full dashboard — assigned events, transparent earnings, and your portfolio — is on the way.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-secondary-container text-on-secondary-container px-4 py-2 text-label-md font-label-md font-semibold">
            <span className="material-symbols-outlined text-[18px]">schedule</span>
            Dashboard coming soon
          </div>
        </div>
      </main>
    </div>
  );
}
