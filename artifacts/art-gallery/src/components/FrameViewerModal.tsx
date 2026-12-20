import { useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { X, Loader2, Move3d, Sofa, Frame, ChevronLeft, ChevronRight, LayoutGrid, Search, ShoppingBag, Check } from "lucide-react";
import type { FrameSpec3D, ArtSizeMm, ViewMode } from "./FrameViewer3D";
import { formatMoney } from "@/lib/money";
import { EnquireButton, type EnquiryItem } from "@/components/enquire-dialog";

// The 3D viewer is heavy: load it only when the modal opens.
const FrameViewer3D = lazy(() => import("./FrameViewer3D"));

export type FrameOption = { id: number; name: string; price: number; spec: FrameSpec3D };

export interface FrameViewerModalProps {
  open: boolean;
  onClose: () => void;
  imageUrl: string;
  title: string;
  artistName: string;
  /** Old prop, ignored. */
  size?: string | null;
  artMm?: ArtSizeMm | null;
  /** A single frame to show (cart). */
  spec?: FrameSpec3D | null;
  frameName?: string | null;
  /** Frames to choose from (artwork page). */
  frames?: FrameOption[];
  initialFrameId?: number | null;
  initialMode?: ViewMode;
  /** Called whenever the visitor picks a frame (null = no frame), so the page can follow. */
  onFrameChange?: (frameId: number | null) => void;
  /** Shows "Add to Collection" for the artwork with the frame on screen. */
  onAddToCollection?: (frameId: number | null) => void;
  adding?: boolean;
  /** Set when the artwork can't be ordered (sold, reserved, price on request): the reason is shown instead. */
  addDisabledReason?: string | null;
  /** Cart: "OK — Select this frame for this painting" applies the frame on screen and closes the viewer. */
  onConfirmFrame?: (frameId: number | null) => void;
  /** The artwork, for an "Enquire" button (the frame on screen is added to the enquiry). */
  enquiry?: EnquiryItem | null;
}

/** Swatch for a frame: the photo of the frame itself, or its finish colour. */
function swatch(spec: FrameSpec3D | null): string {
  const f = spec?.look?.finish;
  if (!spec?.look) return "repeating-linear-gradient(45deg,#e8e2d7 0 4px,#d6cfc2 4px 8px)";
  if (f === "photo" && spec.look.textureUrl) return `#E7E3DC url(${spec.look.textureUrl}) center / 100% 100% no-repeat`;
  if (f === "gold") return "linear-gradient(135deg,#f4d98a,#b8893a 45%,#7a5518 70%,#e8c46e)";
  if (f === "silver") return "linear-gradient(135deg,#f6f7f9,#b9bdc4 45%,#7d828a 70%,#e6e8eb)";
  if (f === "walnut") return "repeating-linear-gradient(100deg,#6b4429 0 3px,#4a2c18 3px 5px,#5e3b22 5px 9px)";
  if (f === "natural") return "repeating-linear-gradient(100deg,#d2a874 0 3px,#a87d4b 3px 5px,#c79c66 5px 9px)";
  return spec.look.colourHex;
}
const cm = (mm: number) => Math.round(mm / 10);

// ── Grouping, so 100+ frames stay easy to browse ─────────────────────────────
const COLOURS = ["Gold", "Silver", "Black", "White", "Wood"] as const;
type Colour = (typeof COLOURS)[number];
const WIDTHS = ["Slim", "Medium", "Wide"] as const;
type Width = (typeof WIDTHS)[number];

/** Colour family of a frame: its finish, else words in its name, else its colour. */
function colourOf(f: FrameOption): Colour {
  const finish = f.spec.look?.finish;
  if (finish === "gold") return "Gold";
  if (finish === "silver") return "Silver";
  if (finish === "black") return "Black";
  if (finish === "white") return "White";
  if (finish === "walnut" || finish === "natural") return "Wood";
  const n = f.name.toLowerCase();
  if (/black|ebony/.test(n)) return "Black";
  if (/gold|gilt|brass/.test(n)) return "Gold";
  if (/silver|champagne|chrome|pewter/.test(n)) return "Silver";
  if (/white|ivory|cream/.test(n)) return "White";
  if (/wood|walnut|oak|teak|bronze|brown|sheesham/.test(n)) return "Wood";
  const hex = (f.spec.look?.colourHex ?? "#000000").replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  if (l < 0.2) return "Black";
  if (l > 0.8) return "White";
  if (s < 0.15) return "Silver";
  return r > b * 1.4 && l > 0.45 ? "Gold" : "Wood";
}
const widthOf = (f: FrameOption): Width => {
  const mm = f.spec.faceWidthMm ?? 40;
  return mm <= 28 ? "Slim" : mm <= 55 ? "Medium" : "Wide";
};

export default function FrameViewerModal({
  open, onClose, imageUrl, title, artistName, artMm, spec, frameName, frames, initialFrameId = null, initialMode = "closeup",
  onFrameChange, onAddToCollection, adding = false, addDisabledReason = null, enquiry = null, onConfirmFrame,
}: FrameViewerModalProps) {
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const [frameId, setFrameId] = useState<number | null>(initialFrameId);
  const [picked, setPicked] = useState(false);
  const [browse, setBrowse] = useState(false);
  const [query, setQuery] = useState("");
  const [colour, setColour] = useState<Colour | null>(null);
  const [width, setWidth] = useState<Width | null>(null);
  const [mountOnly, setMountOnly] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) { setMode(initialMode); setFrameId(initialFrameId); setPicked(initialFrameId !== null); setBrowse(false); }
    wasOpen.current = open;
  }, [open, initialMode, initialFrameId]);
  // Frames arrive after the modal opens: show the first one until the visitor chooses.
  useEffect(() => { if (open && !picked && frameId === null && frames?.length) setFrameId(frames[0]!.id); }, [open, picked, frameId, frames]);

  const choose = (id: number | null) => { setPicked(true); setFrameId(id); onFrameChange?.(id); };
  // Previous / next frame (arrows on screen and on the keyboard); "no frame" sits before the first.
  const step = (dir: 1 | -1) => {
    if (!frames?.length) return;
    const ids: (number | null)[] = [null, ...frames.map((f) => f.id)];
    const i = ids.indexOf(frameId);
    choose(ids[(i + dir + ids.length) % ids.length] ?? null);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // The enquiry window is open on top: its keys are its own.
      if (document.querySelector('[aria-label="Send an enquiry"]')) return;
      if (e.key === "Escape") { if (browse) setBrowse(false); else onClose(); return; }
      const typing = /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement | null)?.tagName ?? "");
      if (!typing && frames?.length && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  });

  // Keep the chosen frame in view in the strip.
  useEffect(() => {
    stripRef.current?.querySelector<HTMLElement>(`[data-frame="${frameId ?? "none"}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [frameId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (frames ?? []).filter((f) =>
      (!q || f.name.toLowerCase().includes(q)) && (!colour || colourOf(f) === colour) && (!width || widthOf(f) === width) && (!mountOnly || (f.spec.matWidthMm ?? 0) > 0));
  }, [frames, query, colour, width, mountOnly]);
  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const f of frames ?? []) { c.set(colourOf(f), (c.get(colourOf(f)) ?? 0) + 1); c.set(widthOf(f), (c.get(widthOf(f)) ?? 0) + 1); }
    return c;
  }, [frames]);

  if (!open) return null;

  const chosen = frames ? frames.find((f) => f.id === frameId) ?? null : null;
  const shownSpec = frames ? chosen?.spec ?? null : spec ?? null;
  const art = artMm ?? shownSpec?.artwork ?? null;
  const outer = shownSpec?.outer;
  const index = chosen && frames ? frames.indexOf(chosen) + 1 : 0;

  const chip = (active: boolean) =>
    `px-2.5 py-1 text-[10px] uppercase tracking-widest border transition-colors ${active ? "border-amber-300 bg-amber-300 text-black" : "border-white/20 text-white/70 hover:border-white/50"}`;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-[#14100b]" role="dialog" aria-modal="true" aria-label={`3D view of ${title}`}>
      {/* Top bar */}
      <div className="flex items-center justify-between gap-4 px-4 md:px-6 py-3 border-b border-white/10">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-white/40">View in 3D</p>
          <p className="font-display text-white text-lg leading-tight truncate">{title}</p>
          <p className="text-white/50 italic text-sm truncate">by {artistName}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-white/20" role="tablist" aria-label="View">
            {([["closeup", "Close-up", Frame], ["room", "In a room", Sofa]] as const).map(([m, label, Icon]) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                className={`flex items-center gap-1.5 px-3 py-2 text-[11px] uppercase tracking-widest transition-colors ${mode === m ? "bg-white text-black" : "text-white/70 hover:text-white"}`}>
                <Icon size={13} /> <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
          <button onClick={onClose} className="text-white/60 hover:text-white p-2" aria-label="Close 3D view"><X size={22} /></button>
        </div>
      </div>

      {/* 3D, with the frame browser beside it */}
      <div className="flex-1 relative overflow-hidden flex">
        <div className="flex-1 relative">
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center"><Loader2 size={32} className="text-amber-300/80 animate-spin" /></div>}>
            <FrameViewer3D imageUrl={imageUrl} artMm={art} spec={shownSpec} mode={mode} />
          </Suspense>
          {frames && frames.length > 0 && (<>
            <button onClick={() => step(-1)} aria-label="Previous frame"
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/50 hover:bg-black/70 text-white border border-white/20"><ChevronLeft size={20} /></button>
            <button onClick={() => step(1)} aria-label="Next frame"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/50 hover:bg-black/70 text-white border border-white/20"><ChevronRight size={20} /></button>
          </>)}
        </div>

        {frames && browse && (
          <aside className="absolute inset-0 md:static md:w-[520px] bg-[#1b1610] md:border-l border-white/10 flex flex-col z-10" aria-label="All frames">
            <div className="p-4 border-b border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-white font-display text-lg">All frames <span className="text-white/40 text-sm">({filtered.length} of {frames.length})</span></p>
                <button onClick={() => setBrowse(false)} className="text-white/60 hover:text-white p-1" aria-label="Close frame list"><X size={18} /></button>
              </div>
              <label className="flex items-center gap-2 border border-white/20 px-3 py-2">
                <Search size={14} className="text-white/40" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search frames" aria-label="Search frames"
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none" />
              </label>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Colour">
                <button className={chip(!colour)} onClick={() => setColour(null)}>All</button>
                {COLOURS.filter((c) => counts.get(c)).map((c) => (
                  <button key={c} className={chip(colour === c)} onClick={() => setColour(colour === c ? null : c)}>{c} {counts.get(c)}</button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Width">
                {WIDTHS.filter((w) => counts.get(w)).map((w) => (
                  <button key={w} className={chip(width === w)} onClick={() => setWidth(width === w ? null : w)}>{w}</button>
                ))}
                <button className={chip(mountOnly)} onClick={() => setMountOnly(!mountOnly)}>With mount</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2 content-start">
              <button onClick={() => choose(null)} className={`border p-1.5 text-left ${frameId === null ? "border-amber-300 bg-white/10" : "border-white/15 hover:border-white/40"}`}>
                <span className="block w-full aspect-square" style={{ background: swatch(null) }} />
                <span className="block mt-1 text-[10px] text-white/60">No frame</span>
              </button>
              {filtered.map((f) => (
                <button key={f.id} onClick={() => choose(f.id)} title={f.name} aria-label={f.name}
                  className={`relative border p-1.5 text-left ${f.id === frameId ? "border-amber-300 bg-white/10" : "border-white/15 hover:border-white/40"}`}>
                  {/* The frame itself (photo frames) or its finish */}
                  <span className="relative block w-full aspect-square" style={{ background: swatch(f.spec) }}>
                    {f.spec.look?.finish !== "photo" && <span className="absolute inset-[18%] bg-[#E7E3DC] shadow-inner" />}
                  </span>
                  {f.id === frameId && <Check size={14} className="absolute top-2 right-2 text-amber-300" />}
                  <span className="block mt-1 text-[10px] text-white/60">{formatMoney(f.price)}</span>
                </button>
              ))}
              {filtered.length === 0 && <p className="col-span-2 text-center text-white/50 text-sm py-8">No frames match.</p>}
            </div>
          </aside>
        )}
      </div>

      {/* Frames + size + add */}
      <div className="border-t border-white/10 px-4 md:px-6 py-3 space-y-3">
        {frames && (
          <div className="flex items-center gap-2">
            <div ref={stripRef} className="flex-1 flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Frame">
              {[null, ...frames].map((f) => {
                const active = (f?.id ?? null) === frameId;
                return (
                  <button key={f?.id ?? "none"} data-frame={f?.id ?? "none"} role="radio" aria-checked={active} onClick={() => choose(f?.id ?? null)}
                    aria-label={f ? f.name : "No frame"} title={f ? f.name : "No frame"}
                    className={`flex-shrink-0 flex flex-col items-center gap-1 p-1.5 border transition-colors ${active ? "border-amber-300 bg-white/10" : "border-white/15 hover:border-white/40"}`}>
                    <span className="w-[84px] h-[84px] border border-black/30 shadow-inner" style={{ background: swatch(f?.spec ?? null) }} />
                    <span className="text-[10px] text-white/60 leading-none">{f ? formatMoney(f.price) : "None"}</span>
                  </button>
                );
              })}
            </div>
            <button onClick={() => setBrowse(!browse)} aria-expanded={browse}
              className={`flex-shrink-0 flex items-center gap-2 px-3 py-2.5 border text-[11px] uppercase tracking-widest ${browse ? "border-amber-300 text-amber-300" : "border-white/25 text-white hover:border-white/60"}`}>
              <LayoutGrid size={14} /> All {frames.length} frames
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] uppercase tracking-widest space-y-1">
            <span className="flex items-center gap-2 text-white/40"><Move3d size={13} /> Drag to look around · scroll to zoom{frames?.length ? " · ← → change frame" : ""}</span>
            <span className="block text-white/60">
              {art ? `Painting ${cm(art.widthMm)} × ${cm(art.heightMm)} cm` : "Size not recorded — shown at about 60 cm"}
              {outer && <> · Frame{index ? ` ${index} of ${frames!.length}` : ""}: {cm(outer.widthMm)} × {cm(outer.heightMm)} cm framed</>}
              {mode === "room" && art && " · shown at real size"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {onConfirmFrame && frames && (
            <button onClick={() => { onConfirmFrame(frameId); onClose(); }}
              className="flex items-center gap-2 px-5 py-3 bg-amber-300 text-black text-[11px] uppercase tracking-widest font-semibold hover:bg-amber-200">
              <Check size={14} /> OK — {chosen ? "Select this frame for this painting" : "No frame for this painting"}
            </button>
          )}
          {enquiry && (
            <EnquireButton label="Enquire"
              items={[{ ...enquiry, frame: chosen ? { shopItemId: chosen.id, name: chosen.name, price: chosen.price } : null }]}
              className="flex items-center gap-2 px-5 py-3 border border-white/40 text-white text-[11px] uppercase tracking-widest hover:border-amber-300 hover:text-amber-300" />
          )}
          {onAddToCollection && (
            addDisabledReason
              ? <span className="text-[11px] uppercase tracking-widest text-amber-200/80">{addDisabledReason}</span>
              : (
                <button onClick={() => onAddToCollection(frames ? frameId : null)} disabled={adding}
                  className="flex items-center gap-2 px-5 py-3 bg-amber-300 text-black text-[11px] uppercase tracking-widest font-semibold hover:bg-amber-200 disabled:opacity-60">
                  {adding ? <Loader2 size={14} className="animate-spin" /> : <ShoppingBag size={14} />}
                  {chosen ? `Add to Collection with this frame · + ${formatMoney(chosen.price)}` : "Add to Collection without a frame"}
                </button>
              )
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
