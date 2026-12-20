import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/lib/auth";

const KEY = "maktaba_session_id";          // this browser's cart / guest id
const SEEN = "maktaba_session_seen";       // last time the site was used here (ms)
const PREV = "maktaba_prev_sessions";      // earlier guest ids, claimed when the visitor signs in
const VISIT_GAP = 24 * 60 * 60 * 1000;     // a guest back after a day starts with an empty cart
export const HISTORY_CLAIMED = "maf:history-claimed";

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const remove = (k: string) => { try { localStorage.removeItem(k); } catch { /* private mode */ } };
const userKey = (uid: string) => `maktaba_cart:${uid}`; // each account's own cart on this browser
const prevList = (): string[] => { try { return JSON.parse(read(PREV) ?? "[]"); } catch { return []; } };
const newId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

let claiming: Promise<void> | null = null;
/** Signed in: move the cart, orders and enquiries of earlier guest visits on this browser to the account. */
async function claimEarlierVisits(current: string) {
  const prev = prevList().filter((p) => p && p !== current);
  if (!prev.length) return;
  for (const p of prev) {
    await fetch(`/api/orders?sessionId=${encodeURIComponent(p)}`).catch(() => undefined);           // claims guest orders
    await fetch(`/api/enquiries/me?sessionId=${encodeURIComponent(p)}`).catch(() => undefined);     // claims guest enquiries
    const cart = await fetch(`/api/cart?sessionId=${encodeURIComponent(p)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    for (const it of cart?.items ?? []) {
      await fetch("/api/cart/items", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ artworkId: it.artworkId, sessionId: current, notes: it.notes || undefined }),
      }).catch(() => undefined);
    }
  }
  write(PREV, "[]");
}

/**
 * The id that holds the cart (and links guest orders and enquiries).
 * Signed in: the account's own cart on this browser — it is not shown after signing out and
 * comes back when the account signs in again. Guests: a separate cart, kept while they browse;
 * back after a day without signing in, they start empty. Whatever a guest added, ordered or
 * asked about moves to the account when they sign in on this browser.
 */
export function useCartSession() {
  const { user, isLoaded } = useUser();
  const qc = useQueryClient();
  const [sessionId, setSessionId] = useState<string>("");

  useEffect(() => {
    if (!isLoaded) return;
    let id: string | null;
    if (user) {
      const guest = read(KEY);
      id = read(userKey(user.id));
      if (!id) {
        // First sign-in on this browser: the guest cart becomes the account's cart.
        id = guest ?? newId();
        write(userKey(user.id), id);
      } else if (guest && guest !== id) {
        // Things done as a guest before signing in move to the account.
        write(PREV, JSON.stringify([...prevList(), guest].slice(-20)));
      }
      remove(KEY); // the next guest on this browser starts with an empty cart
    } else {
      id = read(KEY);
      // One-time switch to per-account carts: a cart left from before may belong to a signed-out
      // account, so it is put aside (it moves to the account that next signs in here).
      if (!read("maktaba_cart_v2")) {
        if (id) write(PREV, JSON.stringify([...prevList(), id].slice(-20)));
        id = null;
      }
      const seen = Number(read(SEEN) ?? 0);
      if (id && seen && Date.now() - seen > VISIT_GAP) {
        write(PREV, JSON.stringify([...prevList(), id].slice(-20)));
        id = null;
      }
      if (!id) { id = newId(); write(KEY, id); }
    }
    write(SEEN, String(Date.now()));
    write("maktaba_cart_v2", "1");
    setSessionId(id);
    if (user && prevList().length) {
      claiming ??= claimEarlierVisits(id).finally(() => {
        claiming = null;
        void qc.invalidateQueries();
        window.dispatchEvent(new Event(HISTORY_CLAIMED));
      });
    }
  }, [isLoaded, user?.id]);

  return sessionId;
}
