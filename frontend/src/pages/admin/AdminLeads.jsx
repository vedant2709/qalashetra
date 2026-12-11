import { useEffect, useState } from "react";
import { api } from "../../api";
import { timeRange } from "../../lib/time";
import PageLoader from "../../components/PageLoader";
import CopyPayLink from "../../components/CopyPayLink";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");

function waLink(lead) {
  const phone = (lead.phone || lead.client?.phone || "").replace(/\D/g, "");
  if (!phone) return null;
  const items = lead.items.map((it) => `${it.packageLabel}${it.quantity > 1 ? ` ×${it.quantity}` : ""}`).join(", ");
  const msg =
    `Hi ${lead.client?.name || ""}, this is Qalashetra about your ${lead.occasion} ` +
    `on ${new Date(lead.eventDate).toLocaleDateString()}${timeRange(lead.startTime, lead.endTime) ? ` (${timeRange(lead.startTime, lead.endTime)})` : ""} for ${lead.guestCount} guests.\n` +
    `Services: ${items}. Total: ${RUPEE(lead.totalPrice)}. ` +
    `Shall we confirm your artist(s)?`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

export default function AdminLeads() {
  const [leads, setLeads] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminLeads().then((d) => setLeads(d.leads)).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Leads to follow up</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Hosts who asked to talk instead of paying — your warm list to close.
        </p>
      </div>

      {error && (
        <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>
      )}

      {!leads ? (
        <PageLoader fullscreen={false} />
      ) : leads.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-8 text-center text-on-surface-variant">
          No open leads right now.
        </div>
      ) : (
        <div className="space-y-4">
          {leads.map((b) => {
            const wa = waLink(b);
            const phone = (b.phone || b.client?.phone || "").replace(/\D/g, "");
            return (
              <div
                key={b._id}
                className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-headline-sm text-headline-sm text-primary">
                      {b.client?.name || "Unknown host"}
                    </div>
                    <div className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                      {b.client?.email}
                      {b.phone || b.client?.phone ? ` · ${b.phone || b.client.phone}` : " · no phone on file"}
                    </div>
                    <div className="font-body-sm text-body-sm text-on-surface-variant capitalize mt-1">
                      {b.occasion} · {b.guestCount} guests · {new Date(b.eventDate).toLocaleDateString()}
                      {timeRange(b.startTime, b.endTime) && ` · ${timeRange(b.startTime, b.endTime)}`}
                    </div>
                  </div>
                  <span className="text-label-sm font-label-sm px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container capitalize font-semibold">
                    {b.contactPreference}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {b.items.map((it, i) => (
                    <span key={i} className="text-label-sm font-label-sm bg-surface-container text-on-surface-variant rounded-full px-2.5 py-1">
                      {it.packageLabel}{it.quantity > 1 && ` ×${it.quantity}`}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-outline-variant/30 pt-3">
                  <span className="font-headline-sm text-headline-sm text-primary">{RUPEE(b.totalPrice)}</span>
                  <div className="flex flex-wrap gap-2 justify-end">
                    {phone && (
                      <a href={`tel:${phone}`} className="px-4 py-2 rounded-full border border-outline-variant/60 text-label-md font-label-md text-on-surface-variant hover:text-primary hover:border-secondary transition flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px]">call</span> Call
                      </a>
                    )}
                    <CopyPayLink booking={b} />
                    {wa ? (
                      <a href={wa} target="_blank" rel="noreferrer" className="btn-primary px-4 py-2">
                        <span className="material-symbols-outlined text-[18px]">chat</span> WhatsApp
                      </a>
                    ) : (
                      <span className="px-4 py-2 rounded-full bg-surface-container text-on-surface-variant text-label-md font-label-md">
                        No phone — email them
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
