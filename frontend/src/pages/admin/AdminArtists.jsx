import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import PageLoader from "../../components/PageLoader";

const APPROVAL = {
  draft: "bg-surface-variant text-on-surface-variant",
  pending: "bg-secondary-container text-on-secondary-container",
  approved: "bg-primary text-on-primary",
  rejected: "bg-error-container text-on-error-container",
};
const FILTERS = ["pending", "draft", "approved", "rejected", "all"];

export default function AdminArtists() {
  const [filter, setFilter] = useState("pending");
  const [artists, setArtists] = useState(null);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(null);

  const load = useCallback(() => {
    setError("");
    api
      .adminArtists(filter === "all" ? undefined : filter)
      .then((d) => setArtists(d.artists))
      .catch((e) => setError(e.message));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (id, status) => {
    setWorking(id);
    setError("");
    try {
      await api.setArtistApproval(id, status);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Artists</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Review and approve artists. Only approved artists can be assigned to gigs.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 rounded-full border text-label-md font-label-md capitalize cursor-pointer transition ${
              filter === f ? "border-secondary bg-secondary/10 text-secondary" : "border-outline-variant/60 text-on-surface-variant"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {error && <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>}

      {!artists ? (
        <PageLoader fullscreen={false} />
      ) : artists.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-8 text-center text-on-surface-variant">
          No “{filter}” artists.
        </div>
      ) : (
        <div className="space-y-4">
          {artists.map((a) => (
            <div key={a._id} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-headline-sm text-headline-sm text-primary">{a.name}</div>
                  <div className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                    {a.email}{a.phone ? ` · ${a.phone}` : ""}
                    {a.profile?.city ? ` · ${a.profile.city}` : ""}
                  </div>
                </div>
                <span className={`text-label-sm font-label-sm px-2.5 py-1 rounded-full capitalize font-semibold ${APPROVAL[a.approval]}`}>
                  {a.approval}
                </span>
              </div>

              {a.profile?.bio && (
                <p className="font-body-sm text-body-sm text-on-surface mt-3">{a.profile.bio}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {(a.profile?.services || []).map((s) => (
                  <span key={s} className="text-label-sm font-label-sm bg-surface-container text-on-surface-variant rounded-full px-2.5 py-1 capitalize">{s}</span>
                ))}
                {!a.profile?.services?.length && (
                  <span className="text-label-sm text-on-surface-variant italic">No services listed yet</span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/30 pt-3">
                {a.profile?.portfolio?.url ? (
                  <a href={a.profile.portfolio.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-secondary font-label-md">
                    <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                    View portfolio
                  </a>
                ) : (
                  <span className="text-label-md text-on-surface-variant">No portfolio uploaded</span>
                )}

                <div className="flex gap-2">
                  {a.approval !== "approved" && (
                    <button disabled={working === a._id} onClick={() => decide(a._id, "approved")} className="btn-primary px-4 py-2">
                      {working === a._id ? "…" : "Approve"}
                    </button>
                  )}
                  {a.approval !== "rejected" && (
                    <button disabled={working === a._id} onClick={() => decide(a._id, "rejected")} className="px-4 py-2 rounded-full border border-outline-variant/60 text-label-md font-label-md text-on-surface-variant hover:border-error hover:text-error transition cursor-pointer">
                      Reject
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
