import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import PageLoader from "../components/PageLoader";

export default function ArtistProfile() {
  const { user, refresh } = useAuth();
  const approval = user?.artistApproval;
  const fileRef = useRef(null);
  const [catalog, setCatalog] = useState(null);
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ bio: "", city: "", services: [], availability: true });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadProfile = (p) => {
    setProfile(p);
    if (p) setForm({ bio: p.bio || "", city: p.city || "", services: p.services || [], availability: p.availability ?? true });
  };

  useEffect(() => {
    if (approval === "pending") return; // under review — no editor needed
    Promise.all([api.catalog(), api.artistProfile()])
      .then(([cat, { profile }]) => {
        setCatalog(cat);
        loadProfile(profile);
      })
      .catch((e) => setError(e.message));
  }, [approval]);

  // ---- PENDING: under review, no editing ----
  if (approval === "pending") {
    return (
      <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/40 p-10 text-center shadow-[0_8px_32px_-8px_rgba(10,41,71,0.1)]">
        <div className="w-16 h-16 rounded-2xl bg-secondary/10 text-secondary grid place-items-center mx-auto mb-5">
          <span className="material-symbols-outlined text-[32px]">hourglass_top</span>
        </div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Profile under review</h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-3 leading-relaxed">
          Thanks for submitting! Our team is reviewing your profile and portfolio. You'll get access to your
          dashboard and start receiving gigs as soon as you're approved.
        </p>
      </div>
    );
  }

  const toggleService = (key) =>
    setForm((f) => ({
      ...f,
      services: f.services.includes(key) ? f.services.filter((s) => s !== key) : [...f.services, key],
    }));

  const save = async () => {
    setSaving(true); setMsg(""); setError("");
    try {
      const { profile } = await api.updateArtistProfile(form);
      setProfile(profile);
      setMsg("Profile saved ✓");
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") { setError("Please choose a PDF file."); return; }
    setUploading(true); setMsg(""); setError("");
    try {
      const { profile } = await api.uploadPortfolio(file);
      setProfile(profile);
      setMsg("Portfolio uploaded ✓");
    } catch (err) { setError(err.message); } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = async () => {
    setSubmitting(true); setError("");
    try {
      await api.submitForApproval();
      await refresh(); // flips approval → pending → re-renders as "under review"
    } catch (e) { setError(e.message); } finally { setSubmitting(false); }
  };

  // Completeness is based on the SAVED profile (what the backend will check)
  const has = {
    bio: !!profile?.bio,
    services: (profile?.services?.length || 0) > 0,
    portfolio: !!profile?.portfolio?.url,
  };
  const complete = has.bio && has.services && has.portfolio;
  const canSubmit = approval === "draft" || approval === "rejected";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">
          {approval === "approved" ? "Your profile" : "Complete your profile"}
        </h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          {approval === "approved"
            ? "Keep this fresh — it's what hosts see as confirmation."
            : "Fill in your details and upload your portfolio, then submit for approval to start getting gigs."}
        </p>
      </div>

      {approval === "rejected" && (
        <div className="flex items-start gap-2 rounded-xl bg-error-container border border-error/30 px-4 py-3 text-body-sm text-on-error-container">
          <span className="material-symbols-outlined text-[18px]">info</span>
          <span><b>Your application wasn't approved.</b> Update your profile or portfolio and resubmit.</span>
        </div>
      )}

      {error && <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>}
      {msg && <div className="text-body-sm text-on-secondary bg-secondary rounded-xl px-3 py-2">{msg}</div>}

      {!catalog ? (
        <PageLoader fullscreen={false} />
      ) : (
        <>
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-sm text-headline-sm text-primary">About you</h2>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-label-md font-label-md text-on-surface-variant">Available for bookings</span>
                <input type="checkbox" className="w-5 h-5 accent-secondary" checked={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.checked })} />
              </label>
            </div>
            <div>
              <label className="text-label-md font-label-md text-on-surface-variant">Bio</label>
              <textarea className="input mt-1 min-h-[90px] resize-y" placeholder="Tell hosts about your craft, experience, and style…" value={form.bio} maxLength={1000} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </div>
            <div className="max-w-xs">
              <label className="text-label-md font-label-md text-on-surface-variant">City</label>
              <input className="input mt-1" placeholder="Pune" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <label className="text-label-md font-label-md text-on-surface-variant">Services you offer</label>
              <div className="flex flex-wrap gap-2 mt-2">
                {Object.entries(catalog.services).map(([key, svc]) => (
                  <button key={key} type="button" onClick={() => toggleService(key)} className={`px-3.5 py-2 rounded-full border text-label-md font-label-md cursor-pointer transition ${form.services.includes(key) ? "border-secondary bg-secondary/10 text-secondary" : "border-outline-variant/60 text-on-surface-variant"}`}>
                    {svc.label}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={save} disabled={saving} className="btn-primary px-6 py-2.5">
              {saving ? "Saving…" : "Save profile"}
            </button>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
            <h2 className="font-headline-sm text-headline-sm text-primary mb-1">Portfolio (PDF)</h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant mb-4">
              Upload your work as a single PDF (max 10 MB). Hosts see this as confirmation once you're assigned.
            </p>
            {profile?.portfolio?.url && (
              <a href={profile.portfolio.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-secondary/5 border border-secondary/20 px-4 py-3 mb-4 text-secondary font-label-md">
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

          {/* Submit for approval (draft / rejected only) */}
          {canSubmit && (
            <div className="bg-surface-container-lowest rounded-2xl border border-secondary/30 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
              <h2 className="font-headline-sm text-headline-sm text-primary mb-3">Submit for approval</h2>
              <ul className="space-y-1.5 mb-4">
                <Check done={has.bio} label="Bio added" />
                <Check done={has.services} label="At least one service selected" />
                <Check done={has.portfolio} label="Portfolio PDF uploaded" />
              </ul>
              {!complete && (
                <p className="font-body-sm text-body-sm text-on-surface-variant mb-3">
                  Complete and <b>save</b> the items above, then submit. Our team will review and approve you.
                </p>
              )}
              <button onClick={submit} disabled={!complete || submitting} className="btn-primary px-6 py-2.5">
                {submitting ? "Submitting…" : "Submit for approval →"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Check({ done, label }) {
  return (
    <li className="flex items-center gap-2 text-body-sm">
      <span className={`material-symbols-outlined text-[18px] ${done ? "text-secondary" : "text-on-surface-variant/50"}`}>
        {done ? "check_circle" : "radio_button_unchecked"}
      </span>
      <span className={done ? "text-on-surface" : "text-on-surface-variant"}>{label}</span>
    </li>
  );
}
