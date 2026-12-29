import { useListShopItems } from "@workspace/api-client-react";
import type { ShopItem } from "@workspace/api-client-react";
import { useState, useMemo, useEffect } from "react";
import { m as motion } from "framer-motion";
import { Loader2, Package, X } from "lucide-react";
import { EnquiryForm } from "@/components/enquire-dialog";
import { usePageMeta, SITE_NAME } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "wouter";
import { WorkCard, type Work } from "@/components/work-card";
import { FramedThumb, usePreviewPaintings, type ThumbLook } from "@/components/framed-thumb";
import { formatMoney } from "@/lib/money";
import { SHOP_SIZES, uploadProps } from "@/lib/image";

/** Frames offered to customers, with their look, so each card can show a painting inside its frame. */
type FrameInfo = { id: number; mount: string; glass: boolean; price: number; look: ThumbLook };
function useFrameLooks() {
  const { data } = useQuery<FrameInfo[]>({
    queryKey: ["/frames"],
    queryFn: async () => { const r = await fetch("/api/frames"); return r.ok ? r.json() : []; },
    staleTime: 5 * 60_000,
  });
  return useMemo(() => new Map((data ?? []).map((f) => [f.id, f])), [data]);
}

const TYPES = ["All", "Reproductions", "AI Art", "Services", "Stationary", "Sculptures", "Handicrafts"] as const;
type FilterType = (typeof TYPES)[number];
// These two have their own address, and also show artworks of that kind (api-server/src/lib/specialty.ts).
const CRAFTS: Partial<Record<FilterType, { path: string; craft: string; text: string }>> = {
  Sculptures: { path: "/shop/sculptures", craft: "sculptures", text: "Original sculptures by Pakistani artists: work you can walk around, in clay, bronze, wood, stone or metal." },
  Handicrafts: { path: "/shop/handicrafts", craft: "handicrafts", text: "Traditional crafts from Pakistan, made by hand: things like pottery, woodwork, metalwork and textiles." },
};
const useCrafts = (craft: string | undefined) => useQuery<Work[]>({
  queryKey: ["/artworks", { craft }],
  queryFn: async () => { const r = await fetch(`/api/artworks?craft=${craft}&limit=200`); return r.ok ? r.json() : []; },
  enabled: !!craft,
});
// Frames and hanging supports are not sold in the Shop any more (framing is a service); they are
// still offered as add-ons with an artwork.
const HIDDEN_TYPES = new Set(["Frames", "Hanging Support"]);
// Order of the groups on the "All" view.
const TYPE_ORDER = ["Reproductions", "AI Art", "Services", "Stationary", "Sculptures", "Handicrafts"];

export default function Shop() {
  const { type } = useParams<{ type?: string }>();
  const [, navigate] = useLocation();
  const fromAddress = (Object.keys(CRAFTS) as FilterType[]).find((t) => CRAFTS[t]!.craft === type);
  const [picked, setPicked] = useState<FilterType>("All");
  const activeType: FilterType = fromAddress ?? picked;
  const craft = CRAFTS[activeType];
  const setActiveType = (t: FilterType) => {
    setPicked(CRAFTS[t] ? "All" : t);
    const path = CRAFTS[t]?.path ?? "/shop";
    if (path !== window.location.pathname) navigate(path);
  };
  // The item shown in the detail window; ?item=<id> opens it directly (links from Admin → Enquiries).
  const [openId, setOpenId] = useState<number | null>(() => {
    const v = Number(new URLSearchParams(window.location.search).get("item"));
    return Number.isInteger(v) && v > 0 ? v : null;
  });
  const open = (id: number | null) => {
    setOpenId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("item", String(id)); else url.searchParams.delete("item");
    window.history.replaceState(null, "", url.pathname + url.search);
  };

  const { data: rawItems, isLoading } = useListShopItems(
    activeType === "All" ? {} : { type: activeType }
  );
  const allItems = useMemo(() => rawItems?.filter((i) => !HIDDEN_TYPES.has(i.type)), [rawItems]);
  // Services → Frames: our frames made from photos of real frames, shown on their own (no painting inside).
  const { data: frameItems } = useListShopItems({ type: "Frames" });
  const frameLooks = useFrameLooks();
  const frameStyles = useMemo(() => (frameItems ?? []).filter((i) => frameLooks.get(i.id)?.look.finish === "photo"), [frameItems, frameLooks]);

  const { data: crafts, isLoading: loadingCrafts } = useCrafts(craft?.craft);
  const empty = !allItems?.length && !crafts?.length;
  usePageMeta(!craft
    ? type ? { title: `Page not found | ${SITE_NAME}`, noindex: true }
      : { title: `Reproductions, AI Art & Services | ${SITE_NAME}`, description: "Reproductions of Pakistani paintings, AI art prints, and our printing and framing services — from the Maktaba Al-Fann gallery shop." }
    : activeType === "Sculptures"
      ? { title: `Sculptures by Pakistani Artists | ${SITE_NAME}`, description: "Original sculptures by Pakistani artists, each with its material, its size and the story of the person who made it. Free delivery in Pakistan.", noindex: empty }
      : { title: `Pakistani Handicrafts, Made by Hand | ${SITE_NAME}`, description: "Traditional handicrafts from Pakistan, made by hand, each with its material and the story of its making. Free delivery in Pakistan.", noindex: empty });

  const grouped = useMemo<[string, ShopItem[]][]>(() => {
    if (!allItems || activeType !== "All") return [];
    const map = new Map<string, ShopItem[]>();
    for (const item of allItems) {
      if (!map.has(item.type)) map.set(item.type, []);
      map.get(item.type)!.push(item);
    }
    const rank = (t: string) => { const i = TYPE_ORDER.indexOf(t); return i < 0 ? TYPE_ORDER.length : i; };
    return [...map.entries()].sort((a, b) => rank(a[0]) - rank(b[0]));
  }, [allItems, activeType]);

  return (
    <div className="bg-background min-h-screen text-foreground pt-28 pb-24">
      <div className="container mx-auto max-w-7xl px-6 md:px-12">

        <header className="mb-12 text-center">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-xs uppercase tracking-[0.3em] text-secondary mb-3"
          >
            The Gallery Store
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-5xl md:text-6xl font-display text-primary mb-6"
          >
            {craft ? activeType : "Shop"}
          </motion.h1>
          <div className="w-24 h-[1px] bg-secondary mx-auto mb-8" />
          <p className="text-base text-foreground/70 max-w-2xl mx-auto italic">
            {craft?.text ?? "Reproductions, AI art prints and our printing & framing services — and stationery for the art lover."}
          </p>
        </header>

        <div className="flex items-center justify-center gap-2 mb-12 flex-wrap">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setActiveType(t)}
              className={`px-5 py-2 text-[10px] uppercase tracking-[0.2em] font-display border transition-all duration-200 ${
                activeType === t
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-foreground/70 hover:text-primary hover:border-primary"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {activeType === "Services" && <ServicesIntro />}
        {activeType === "AI Art" && (
          <p className="text-center text-sm text-foreground/70 max-w-2xl mx-auto -mt-4 mb-10 italic">
            Original digital artworks created with artificial intelligence and inspired by Pakistan — its monuments, landscapes,
            truck art and Sufi traditions — printed on canvas.
          </p>
        )}
        {!!craft && !!crafts?.length && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 md:gap-x-6 mb-12">{crafts.map((w) => <WorkCard key={w.id} w={w} />)}</div>
        )}
        {isLoading || loadingCrafts ? (
          <div className="flex justify-center py-32">
            <Loader2 className="animate-spin text-primary w-12 h-12" />
          </div>
        ) : craft && empty ? (
          <div className="text-center py-24 px-6 border border-border bg-card">
            <Package size={40} className="mx-auto mb-4 text-foreground/20" />
            <p className="text-xl text-primary font-display mb-3">{activeType} are coming soon</p>
            <p className="text-sm text-foreground/70 max-w-md mx-auto">
              We are choosing the first pieces now. If you make {activeType === "Sculptures" ? "sculpture" : "handicrafts"} yourself, you can <Link href="/portals" className="text-secondary underline underline-offset-4 hover:text-primary">show your work here</Link>.
            </p>
          </div>
        ) : craft && !allItems?.length ? null : !allItems || allItems.length === 0 ? (
          <div className="text-center py-32 border border-border bg-card">
            <Package size={40} className="mx-auto mb-4 text-foreground/20" />
            <p className="text-xl text-foreground/70 font-display">
              {activeType === "All" ? "No items in the shop yet." : `No ${activeType} items available.`}
            </p>
          </div>
        ) : activeType === "All" ? (
          <div className="space-y-20">
            {grouped.map(([type, items], idx) => (
              <motion.section
                key={type}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "200px" }}
                transition={{ duration: 0.3 }}
              >
                <div className="flex items-baseline gap-6 mb-8 border-b border-border pb-4">
                  <h2 className="font-display text-2xl md:text-3xl text-primary">{type}</h2>
                  <span className="text-xs uppercase tracking-widest text-secondary">
                    {items.length} {items.length === 1 ? "item" : "items"}
                  </span>
                  <div className="flex-1 h-[1px] bg-border hidden sm:block" />
                </div>
                <ItemGrid items={items} onOpen={open} />
              </motion.section>
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="sr-only">{activeType}</h2>
            <ItemGrid items={allItems} onOpen={open} />
          </motion.div>
        )}
        {activeType === "Services" && !!frameStyles?.length && (
          <section className="mt-16">
            <div className="flex items-baseline gap-6 mb-3 border-b border-border pb-4">
              <h2 className="font-display text-2xl md:text-3xl text-primary">Frames</h2>
              <span className="text-xs uppercase tracking-widest text-secondary">{frameStyles.length} styles</span>
              <div className="flex-1 h-[1px] bg-border hidden sm:block" />
            </div>
            <p className="text-sm text-foreground/70 mb-8 italic">
              Frames from our gallery walls. Every frame is made to measure — add one to any artwork on its page or in your collection, or send an enquiry for your own art.
            </p>
            <ItemGrid items={frameStyles} onOpen={open} empty />
          </section>
        )}
      </div>
      {openId != null && <ShopItemModal id={openId} onClose={() => open(null)} />}
    </div>
  );
}

function ItemGrid({ items, onOpen, empty = false }: { items: ShopItem[]; onOpen: (id: number) => void; empty?: boolean }) {
  const frames = useFrameLooks();
  const paintings = usePreviewPaintings();
  let n = 0;
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
      {items.map((item, i) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <ShopCard item={item} frame={frames.get(item.id)} onOpen={() => onOpen(item.id)}
            painting={!empty && frames.has(item.id) && paintings.length ? paintings[n++ % paintings.length]!.imageUrl : undefined} />
        </motion.div>
      ))}
    </div>
  );
}

function ShopCard({ item, frame, painting, onOpen }: { item: ShopItem; frame?: FrameInfo; painting?: string; onOpen: () => void }) {
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      aria-label={`View ${item.name}`}
      className="group bg-card border border-border flex flex-col hover:border-primary/40 transition-colors duration-300 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <div className="aspect-square overflow-hidden bg-background relative">
        {frame ? (
          // A frame is shown around one of the collection's paintings.
          <FramedThumb look={frame.look} mount={frame.mount} glass={frame.glass} imageUrl={painting}
            className="w-full h-full transition-transform duration-700 group-hover:scale-105" />
        ) : item.imageUrl ? (
          <img loading="lazy" decoding="async"
            {...uploadProps(item.imageUrl, SHOP_SIZES)}
            alt={item.name}
            className="w-full h-full object-cover grayscale-[10%] group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package size={40} className="text-foreground/15" />
          </div>
        )}
        <div className="absolute top-3 left-3">
          <span className="px-2 py-0.5 text-[9px] uppercase tracking-[0.2em] bg-background/90 backdrop-blur-sm border border-border/60 text-secondary">
            {item.type}
          </span>
        </div>
        {item.isAddon && (
          <div className="absolute top-3 right-3">
            <span className="px-2 py-0.5 text-[9px] uppercase tracking-[0.2em] bg-secondary/90 text-secondary-foreground">
              Add-on
            </span>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-display text-sm text-primary mb-1 group-hover:text-secondary transition-colors leading-tight">
          {item.name}
        </h3>
        {item.description && (
          <p className="text-xs text-foreground/70 italic line-clamp-2 mb-4 flex-1 leading-relaxed">
            {item.description}
          </p>
        )}
        {frame && <p className="text-sm font-display text-secondary mb-3">{formatMoney(frame.price)} <span className="text-[10px] text-foreground/70 uppercase tracking-widest">made to measure</span></p>}
        {!frame && Number(item.price) > 0 && <p className="text-sm font-display text-secondary mb-3">{formatMoney(Number(item.price))}</p>}
        <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }}
          className="mt-auto w-full py-2.5 border border-primary text-primary text-[9px] uppercase tracking-[0.25em] font-display hover:bg-primary hover:text-primary-foreground transition-all duration-200">
          Enquire
        </button>
      </div>
    </div>
  );
}

/** Detail window for one shop item: large picture, full description, price and ways to enquire. */
function ShopItemModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { data: items, isLoading } = useListShopItems({});
  const item = items?.find((i) => i.id === id);
  const frames = useFrameLooks();
  const frame = frames.get(id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  const price = frame ? frame.price : Number(item?.price ?? 0);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" onClick={onClose} role="dialog" aria-modal="true" aria-label={item?.name ?? "Shop item"}>
      <div className="relative bg-background border border-border w-full max-w-4xl max-h-[92vh] overflow-y-auto grid md:grid-cols-2" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 z-10 p-2 bg-background/90 border border-border hover:text-primary">
          <X size={16} />
        </button>
        {isLoading || !item ? (
          <div className="md:col-span-2 py-24 text-center">
            {isLoading ? <Loader2 className="animate-spin text-primary w-10 h-10 mx-auto" /> : <p className="font-display text-xl text-foreground/70">This item is no longer available.</p>}
          </div>
        ) : (<>
          <div className="bg-card flex items-center justify-center p-4 md:p-6 min-h-[280px]">
            {frame ? (
              // The frame on its own, as it is sold.
              <FramedThumb look={frame.look} mount={frame.mount} glass={frame.glass} className="w-full aspect-square" />
            ) : item.imageUrl ? (
              <img {...uploadProps(item.imageUrl, "(min-width: 768px) 430px, 92vw", [480, 640, 960], true)} alt={item.name} className="max-w-full max-h-[70vh] object-contain" />
            ) : (
              <Package size={56} className="text-foreground/15" />
            )}
          </div>
          <div className="p-6 md:p-8 flex flex-col">
            <p className="text-[10px] uppercase tracking-[0.3em] text-secondary mb-2">{item.type}</p>
            <h2 className="font-display text-2xl md:text-3xl text-primary mb-3 leading-tight">{item.name}</h2>
            <p className="font-display text-lg text-secondary mb-4">
              {price > 0 ? formatMoney(price) : "Price on request"}
              {frame && <span className="ml-2 text-[10px] text-foreground/70 uppercase tracking-widest">made to measure</span>}
            </p>
            {item.description && <p className="text-sm text-foreground/70 leading-relaxed mb-6 whitespace-pre-line">{item.description}</p>}

            <div className="mt-auto">
              <EnquiryForm items={[{ artworkId: 0, shopItemId: item.id, title: item.name, artistName: item.type, imageUrl: item.imageUrl }]} />
            </div>
          </div>
        </>)}
      </div>
    </div>
  );
}

/** Services tab: what we offer, above the two service cards (each opens its enquiry window). */
function ServicesIntro() {
  const points = [
    { title: "Printing", text: "Fine-art (giclée) prints on canvas or archival paper, in any size up to 150 cm — of works from our collection, your own paintings or photographs." },
    { title: "Framing", text: "Custom frames in wood and gold leaf, acid-free mounts, glass or acrylic, floating frames for canvases — fitted with hanging hardware, ready for the wall. See our frame styles below." },
    { title: "How it works", text: "Open a service below and send an enquiry with your size and idea. We reply with a quote, and collect or deliver in Lahore and ship across Pakistan." },
  ];
  return (
    <section className="mb-12 border border-border bg-card p-6 md:p-10">
      <p className="text-[10px] uppercase tracking-[0.3em] text-secondary mb-2 text-center">Our services</p>
      <h2 className="font-display text-3xl md:text-4xl text-primary text-center mb-3">Printing &amp; Framing by Maktaba Al-Fann</h2>
      <p className="text-center text-foreground/70 max-w-2xl mx-auto mb-8">
        The same care we give our gallery, for your own art: prints that are true to the original, and frames made to protect and show it at its best.
      </p>
      <div className="grid md:grid-cols-3 gap-6">
        {points.map((p) => (
          <div key={p.title} className="border-t-2 border-secondary pt-4">
            <h3 className="font-display text-lg text-primary mb-2">{p.title}</h3>
            <p className="text-sm text-foreground/70 leading-relaxed">{p.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
