/**
 * Gets a page ready when a visitor points at a link to it (or touches it): its data and first pictures are
 * on their way before the click. The server answers with everything the page needs (api-server/src/lib/page-data.ts).
 */
import type { QueryClient } from "@tanstack/react-query";
import { addTiny } from "@/lib/image";

type Early = { src: string; srcset?: string; sizes?: string };
type PageData = { data: [unknown[], unknown][]; early: Early[]; tiny: Record<string, string> };
const HAS_DATA = /^\/(shop(\/\w+)?|art|artists|gallery|paintings|guides|about|ur|(art|artists)\/\d+|(paintings|guides|gallery|ur)\/[a-z0-9-]+)?$/;

export function readyOnHover(client: QueryClient): () => void {
  const asked = new Map<string, number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const get = (path: string) => {
    if (Date.now() - (asked.get(path) ?? 0) < 60_000) return;
    asked.set(path, Date.now());
    fetch(`/api/page-data?path=${encodeURIComponent(path)}`).then((r) => (r.ok ? r.json() as Promise<PageData> : null)).then((d) => {
      if (!d) return;
      addTiny(d.tiny);
      for (const [key, data] of d.data) {
        if (client.getQueryData(key) !== undefined) continue; // the page has it already
        client.setQueryDefaults(key, { staleTime: 20_000 });
        client.setQueryData(key, data);
      }
      for (const e of d.early) {
        const img = new Image();
        if (e.sizes) img.sizes = e.sizes;
        if (e.srcset) img.srcset = e.srcset;
        if (e.src) img.src = e.src;
      }
    }).catch(() => asked.delete(path));
  };
  const path = (e: Event) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || a.origin !== window.location.origin || a.search || a.target === "_blank") return null;
    const p = a.pathname.length > 1 ? a.pathname.replace(/\/+$/, "") : a.pathname;
    return p !== window.location.pathname && HAS_DATA.test(p) ? p : null;
  };
  const over = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const p = path(e);
    clearTimeout(timer);
    if (p) timer = setTimeout(() => get(p), 80); // not for a mouse that only passes over
  };
  const touch = (e: TouchEvent) => { const p = path(e); if (p) get(p); };
  document.addEventListener("pointerover", over);
  document.addEventListener("touchstart", touch, { passive: true });
  return () => { clearTimeout(timer); document.removeEventListener("pointerover", over); document.removeEventListener("touchstart", touch); };
}
