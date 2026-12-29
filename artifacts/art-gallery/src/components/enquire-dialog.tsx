import { sized } from "@/lib/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "wouter";
import { X, Send, Loader2, MessageCircle, Mail } from "lucide-react";
import { useUser } from "@/lib/auth";
import { useContact, whatsappLink } from "@/lib/contact";
import { useCartSession } from "@/hooks/useCartSession";

/** One piece in an enquiry; `frame` = the frame the buyer chose for that artwork (shown to Admin and in the WhatsApp text). */
export type EnquiryItem = { artworkId: number; shopItemId?: number; title: string; artistName: string; imageUrl?: string;
  frame?: { shopItemId: number; name: string; price?: number } | null };
/** "Title" or "Title" with the "Gold Frame" frame. */
export const enquiryItemText = (i: EnquiryItem) => `"${i.title}"${i.frame ? ` with the "${i.frame.name}" frame` : ""}`;

/** Lists that show the buyer's enquiries refresh when this fires. */
export const ENQUIRY_SENT = "maf:enquiry-sent";

/**
 * "Enquire" button + window: signed-in buyers send an enquiry (Admin → Enquiries, and their own
 * My Enquiries list); everyone can also ask on WhatsApp or by email. Same for every account type.
 */
export function EnquireButton({ items, label = "Enquire", className = "" }: { items: EnquiryItem[]; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={items.length === 0}
        className={className || "w-full py-4 border border-primary text-primary font-display text-lg uppercase tracking-widest whitespace-nowrap hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-40 inline-flex items-center justify-center gap-2.5"}>
        <MessageCircle size={18} className="flex-shrink-0" /> {label}
      </button>
      {/* On <body>, so no page container (transforms, sticky panels) can put it under the menu bar. */}
      {open && createPortal(<EnquireDialog items={items} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function EnquireDialog({ items, onClose }: { items: EnquiryItem[]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/70" onClick={onClose} role="dialog" aria-modal="true" aria-label="Send an enquiry">
      <div className="relative bg-background border border-border w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 md:p-8" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 p-2 border border-border hover:text-primary"><X size={16} /></button>
        <p className="text-[10px] uppercase tracking-[0.3em] text-secondary mb-2">Enquiry</p>
        <h2 className="font-display text-2xl text-primary mb-5">Ask us about {items.length === 1 ? "this piece" : `these ${items.length} pieces`}</h2>
        <div className="space-y-2 mb-6">
          {items.map((it) => (
            <div key={it.shopItemId ? `s${it.shopItemId}` : it.artworkId} className="flex items-center gap-3">
              {it.imageUrl && <img src={sized(it.imageUrl, 480)} alt="" className="w-12 h-12 object-cover border border-border flex-shrink-0" />}
              <div className="min-w-0">
                <p className="text-sm font-display text-primary truncate">{it.title}</p>
                <p className="text-[11px] text-foreground/70 truncate">{it.shopItemId ? `Shop · ${it.artistName}` : `by ${it.artistName}`}</p>
                {it.frame && <p className="text-[11px] text-secondary truncate">Frame: {it.frame.name}</p>}
              </div>
            </div>
          ))}
        </div>
        <EnquiryForm items={items} />
      </div>
    </div>
  );
}

/**
 * The enquiry form (used in the Enquire window and in the shop item window).
 * Signed in: a message. Guests: name + phone or email + message — they see it later in
 * My Enquiries once they sign in on this browser. Everyone: WhatsApp and email links.
 */
export function EnquiryForm({ items }: { items: EnquiryItem[] }) {
  const { user } = useUser();
  const { data: contact } = useContact();
  const sessionId = useCartSession();
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [reach, setReach] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [already, setAlready] = useState(false);
  const busy = useRef(false); // stops a double click from sending twice
  const names = items.map(enquiryItemText).join(", ");
  const intro = `Assalam o Alaikum, I'd like to know more about ${names} at Maktaba Al-Fann.`;
  const here = window.location.pathname + window.location.search;

  const send = async () => {
    if (busy.current) return;
    busy.current = true;
    setState("sending"); setError(null);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, message: message.trim() || intro, ...(user ? {} : { sessionId, contactName: name, contact: reach }) }),
      });
      const b = await res.json().catch(() => null);
      if (!res.ok) throw new Error(b?.error ?? "Couldn't send your enquiry. Please try again.");
      setAlready(!!b?.duplicate);
      setState("sent");
      if (!b?.duplicate) window.dispatchEvent(new Event(ENQUIRY_SENT));
    } catch (e: any) { setState("error"); setError(e.message); }
    finally { busy.current = false; }
  };

  const outline = "w-full py-3 border border-border text-[10px] uppercase tracking-[0.25em] font-display hover:border-primary hover:text-primary flex items-center justify-center gap-2";
  const field = "w-full border border-border bg-card p-3 text-sm focus:outline-none focus:border-primary";
  const label = "block text-[10px] uppercase tracking-[0.2em] text-foreground/70 mb-1";
  return (
    <div className="space-y-3">
      {state === "sent" ? (
        <p className="text-sm border border-emerald-300 bg-emerald-50 text-emerald-900 p-3">
          {already ? "You have already sent an enquiry about this. Our team will contact you soon." : "Thank you — your enquiry has been sent. Our team will contact you soon."}{" "}
          {user ? <>You can follow it under <Link href="/cart" className="underline">Cart</Link> → My Enquiries.</>
            : <>To follow it on the site later, <Link href={`/sign-in?after=${encodeURIComponent("/cart")}`} className="underline">sign in or create an account</Link> on this browser.</>}
        </p>
      ) : (
        <>
          {!user && (
            <>
              <div>
                <label htmlFor="enq-name" className={label}>Your name</label>
                <input id="enq-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
              </div>
              <div>
                <label htmlFor="enq-reach" className={label}>Phone or email</label>
                <input id="enq-reach" value={reach} onChange={(e) => setReach(e.target.value)} placeholder="03xx xxxxxxx or you@example.com" className={field} />
              </div>
            </>
          )}
          <div>
            <label htmlFor="enq-msg" className={label}>Your message (optional)</label>
            <textarea id="enq-msg" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={intro} className={field} />
          </div>
          <button type="button" onClick={send} disabled={state === "sending" || (!user && (!name.trim() || !reach.trim()))}
            className="w-full py-3 bg-primary text-primary-foreground text-[10px] uppercase tracking-[0.25em] font-display hover:bg-primary/90 disabled:opacity-60 flex items-center justify-center gap-2">
            {state === "sending" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Send enquiry
          </button>
          {state === "error" && <p className="text-xs text-red-700">{error}</p>}
          {!user && (
            <p className="text-[11px] text-foreground/70">
              Have an account? <Link href={`/sign-in?after=${encodeURIComponent(here)}`} className="underline">Sign in</Link> to keep your enquiries in one place.
            </p>
          )}
        </>
      )}
      {contact?.whatsapp && (
        <a href={whatsappLink(contact.whatsapp, intro)} target="_blank" rel="noopener noreferrer" className={outline}><MessageCircle size={14} /> Ask on WhatsApp</a>
      )}
      {contact?.email && (
        <a href={`mailto:${contact.email}?subject=${encodeURIComponent("Enquiry — Maktaba Al-Fann")}&body=${encodeURIComponent(intro)}`} className={outline}><Mail size={14} /> Email us</a>
      )}
    </div>
  );
}
