import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { api } from "../api";
import PageLoader from "../components/PageLoader";

export default function ArtistHome() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [catalog, setCatalog] = useState(null);
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ bio: "", city: "", services: [], availability: true });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.catalog(), api.artistProfile()])
      .then(([cat, { profile }]) => {
        setCatalog(cat);
        setProfile(profile);
        if (profile) {
          setForm({
            bio: profile.bio || "",
            city: profile.city || "",
            services: profile.services || [],
            availability: profile.availability ?? true,
          });
        }
      })
      .catch((e) => setError(e.message));
  }, []);

  const onLogout = async () => {
    await logout();
    navigate("/");
  };

  const toggleService = (key) =>
    setForm((f) => ({
      ...f,
      services: f.services.includes(key)
        ? f.services.filter((s) => s !== key)
        : [...f.services, key],
    }));

  const save = async () => {
    setSaving(true);
    setMsg("");
    setError("");
    try {
      const { profile } = await api.updateArtistProfile(form);
      setProfile(profile);
      setMsg("Profile saved ✓");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      setError("Please choose a PDF file.");
      return;
    }
    setUploading(true);
    setMsg("");
    setError("");
    try {
      const { profile } = await api.uploadPortfolio(file);
      setProfile(profile);
      setMsg("Portfolio uploaded ✓");
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-3xl mx-auto px-margin flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">Qalashetra</Link>
            <span className="text-label-sm font-label-sm uppercase tracking-widest text-secondary font-bold">Artist</span>
          </div>
          <button onClick={onLogout} className="flex items-center gap-1.5 text-label-md font-label-md text-on-surface-variant hover:text-primary transition-colors cursor-pointer">
            <span className="material-symbols-outlined text-[18px]">logout</span>
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-margin py-space-xl space-y-5">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Your profile</h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Keep this fresh — it's how we match you to events and what hosts see as confirmation.
          </p>
        </div>

        {error && <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>}
        {msg && <div className="text-body-sm text-on-secondary bg-secondary rounded-xl px-3 py-2">{msg}</div>}

        {!catalog ? (
          <PageLoader fullscreen={false} />
        ) : (
          <>
            {/* Profile */}
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline-sm text-headline-sm text-primary">About you</h2>
                <label className="flex items-center gap-2 cursor-pointer">
                  <span className="text-label-md font-label-md text-on-surface-variant">Available for bookings</span>
                  <input
                    type="checkbox"
                    className="w-5 h-5 accent-secondary"
                    checked={form.availability}
                    onChange={(e) => setForm({ ...form, availability: e.target.checked })}
                  />
                </label>
              </div>

              <div>
                <label className="text-label-md font-label-md text-on-surface-variant">Bio</label>
                <textarea
                  className="input mt-1 min-h-[90px] resize-y"
                  placeholder="Tell hosts about your craft, experience, and style…"
                  value={form.bio}
                  maxLength={1000}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </div>

              <div className="max-w-xs">
                <label className="text-label-md font-label-md text-on-surface-variant">City</label>
                <input className="input mt-1" placeholder="Pune" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>

              <div>
                <label className="text-label-md font-label-md text-on-surface-variant">Services you offer</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {Object.entries(catalog.services).map(([key, svc]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleService(key)}
                      className={`px-3.5 py-2 rounded-full border text-label-md font-label-md cursor-pointer transition ${
                        form.services.includes(key)
                          ? "border-secondary bg-secondary/10 text-secondary"
                          : "border-outline-variant/60 text-on-surface-variant"
                      }`}
                    >
                      {svc.label}
                    </button>
                  ))}
                </div>
              </div>

              <button onClick={save} disabled={saving} className="btn-primary px-6 py-2.5">
                {saving ? "Saving…" : "Save profile"}
              </button>
            </div>

            {/* Portfolio */}
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
              <h2 className="font-headline-sm text-headline-sm text-primary mb-1">Portfolio (PDF)</h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant mb-4">
                Upload your work as a single PDF (max 10 MB). Hosts see this as confirmation once you're assigned.
              </p>

              {profile?.portfolio?.url && (
                <a
                  href={profile.portfolio.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-secondary/5 border border-secondary/20 px-4 py-3 mb-4 text-secondary font-label-md"
                >
                  <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
                  View current portfolio
                </a>
              )}

              <div>
                <input ref={fileRef} type="file" accept="application/pdf" onChange={onFile} className="hidden" id="pdf-input" />
                <label htmlFor="pdf-input" className={`btn-dark px-5 py-2.5 ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
                  <span className="material-symbols-outlined text-[18px]">upload_file</span>
                  {uploading ? "Uploading…" : profile?.portfolio?.url ? "Replace PDF" : "Upload PDF"}
                </label>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
