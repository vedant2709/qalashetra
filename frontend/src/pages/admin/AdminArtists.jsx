import { useEffect, useState } from "react";
import { api } from "../../api";

export default function AdminArtists() {
  const [artists, setArtists] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminArtists().then((d) => setArtists(d.artists)).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Artists</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Everyone registered as an artist — your pool to assign from.
        </p>
      </div>

      {error && (
        <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>
      )}

      {!artists ? (
        <div className="text-on-surface-variant">Loading…</div>
      ) : artists.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-8 text-center text-on-surface-variant">
          No artists have signed up yet.
        </div>
      ) : (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container">
                  <th className="px-5 py-3 text-label-sm font-label-sm uppercase tracking-wide text-on-surface-variant">Name</th>
                  <th className="px-5 py-3 text-label-sm font-label-sm uppercase tracking-wide text-on-surface-variant">Email</th>
                  <th className="px-5 py-3 text-label-sm font-label-sm uppercase tracking-wide text-on-surface-variant">Phone</th>
                  <th className="px-5 py-3 text-label-sm font-label-sm uppercase tracking-wide text-on-surface-variant">Joined</th>
                </tr>
              </thead>
              <tbody>
                {artists.map((a) => (
                  <tr key={a._id} className="border-t border-outline-variant/30">
                    <td className="px-5 py-3 text-body-sm text-on-surface font-medium">{a.name}</td>
                    <td className="px-5 py-3 text-body-sm text-on-surface-variant">{a.email}</td>
                    <td className="px-5 py-3 text-body-sm text-on-surface-variant">{a.phone || "—"}</td>
                    <td className="px-5 py-3 text-body-sm text-on-surface-variant">
                      {a.createdAt ? new Date(a.createdAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
