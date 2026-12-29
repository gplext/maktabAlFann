import { sized } from "@/lib/image";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { MessageCircle } from "lucide-react";
import { ENQUIRY_SENT } from "@/components/enquire-dialog";
import { useCartSession, HISTORY_CLAIMED } from "@/hooks/useCartSession";

/* ─── Enquiries (sent from artwork and shop pages) ───────────────────────── */
type MyEnquiry = {
  id: number; status: string; message: string | null; createdAt: string;
  items: { artworkId: number; shopItemId?: number; title: string; artistName: string; imageUrl?: string; frame?: { shopItemId: number; name: string } | null }[];
};
const ENQUIRY_STATUS: Record<string, { label: string; cls: string }> = {
  pending:   { label: "Sent",               cls: "text-amber-700 border-amber-200 bg-amber-50" },
  contacted: { label: "We've contacted you", cls: "text-sky-700 border-sky-200 bg-sky-50" },
  completed: { label: "Completed",          cls: "text-emerald-700 border-emerald-200 bg-emerald-50" },
};

/** The signed-in buyer's enquiries (shown in My Portal → My Orders and on the Cart page). */
export function EnquiriesList() {
  const [list, setList] = useState<MyEnquiry[] | null>(null);
  const sessionId = useCartSession();
  useEffect(() => {
    // Signed-in only (the server answers 401 to guests). sessionId moves this browser's guest enquiries to the account.
    const load = () => fetch(`/api/enquiries/me${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ""}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setList)
      .catch(() => setList([]));
    void load();
    window.addEventListener(ENQUIRY_SENT, load);
    window.addEventListener(HISTORY_CLAIMED, load);
    return () => { window.removeEventListener(ENQUIRY_SENT, load); window.removeEventListener(HISTORY_CLAIMED, load); };
  }, [sessionId]);
  if (!list || list.length === 0) return null;
  return (
    <div className="max-w-3xl mx-auto px-6 pb-20 space-y-6">
      <div className="text-center mb-10">
        <p className="text-[9px] uppercase tracking-[0.35em] text-secondary mb-3">Questions you sent us</p>
        <h2 className="font-display text-4xl text-primary">My Enquiries</h2>
      </div>
      {list.map((enq) => {
        const meta = ENQUIRY_STATUS[enq.status] ?? ENQUIRY_STATUS.pending!;
        return (
          <div key={enq.id} className="bg-card border border-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-border">
              <div>
                <p className="font-display text-lg text-primary">Enquiry #{enq.id}</p>
                <p className="text-[10px] uppercase tracking-widest text-foreground/40 mt-0.5">
                  {new Date(enq.createdAt).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })}
                </p>
              </div>
              <span className={`self-start sm:self-auto px-2.5 py-1 text-[10px] border uppercase tracking-widest ${meta.cls}`}>{meta.label}</span>
            </div>
            <div className="px-6 py-4 space-y-3">
              {enq.items.map((it) => (
                <Link key={it.shopItemId ? `s${it.shopItemId}` : it.artworkId} href={it.shopItemId ? `/shop?item=${it.shopItemId}` : `/art/${it.artworkId}`}
                  className="flex items-center gap-4 group">
                  {it.imageUrl && (
                    <div className="w-14 h-14 overflow-hidden bg-background flex-shrink-0 border border-border">
                      <img loading="lazy" decoding="async" src={sized(it.imageUrl, 480)} alt={it.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-display text-primary truncate group-hover:text-secondary transition-colors">{it.title}</p>
                    <p className="text-[11px] text-foreground/50 mt-0.5">{it.shopItemId ? `Shop · ${it.artistName}` : `by ${it.artistName}`}</p>
                    {it.frame && <p className="text-[11px] text-secondary mt-0.5">Frame: {it.frame.name}</p>}
                  </div>
                </Link>
              ))}
              {enq.message && (
                <div className="flex gap-3 bg-background border border-border p-3">
                  <MessageCircle size={14} className="text-secondary mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-foreground/70 italic">{enq.message}</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

