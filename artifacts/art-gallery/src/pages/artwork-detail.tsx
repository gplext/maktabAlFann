import { BuyingFacts } from "@/components/buying-facts";
import {
  useGetArtwork,
  getGetArtworkQueryKey,
  useAddToCart,
  useGetArtworkAddons,
  getGetArtworkAddonsQueryKey,
} from "@workspace/api-client-react";
import { useParams } from "wouter";
import { m as motion, useScroll, useTransform } from "framer-motion";
import { useRef, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Package, MapPin, Tag, Info, Frame, Sofa } from "lucide-react";
import FrameViewerModal, { type FrameOption } from "@/components/FrameViewerModal";
import { Link } from "wouter";
import { useCartSession } from "@/hooks/useCartSession";
import { useToast } from "@/hooks/use-toast";
import { formatMoney } from "@/lib/money";
import { EnquireButton } from "@/components/enquire-dialog";
import { FramedThumb } from "@/components/framed-thumb";
import Timeline from "@/components/timeline";
import { usePageMeta, artworkText } from "@/lib/seo";
import { CARD_SIZES, MAIN_SIZES, MAIN_WIDTHS, picture, sized } from "@/lib/image";
import { CollectionLinks, type CollectionLink, type Work } from "@/components/work-card";

/** Shop items of type "Frames" (any capitalisation). */
const isFrameType = (t: string) => /^frames?$/i.test(t.trim());

export default function ArtworkDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: artwork, isLoading } = useGetArtwork(Number(id), {
    query: { enabled: !!id, queryKey: getGetArtworkQueryKey(Number(id)) },
  });

  const { data: addons } = useGetArtworkAddons(Number(id), {
    query: { enabled: !!id, queryKey: getGetArtworkAddonsQueryKey(Number(id)) },
  });
  usePageMeta(artwork ? {
    ...artworkText({
      ...artwork, titleNumber: (artwork as { titleNumber?: number }).titleNumber, category: artwork.artCategory ?? "", style: artwork.artStyle, material: artwork.paintMaterial, base: artwork.baseType,
      price: artwork.displayPrice, sold: (artwork as { availability?: string }).availability === "sold",
    }),
    image: artwork.imageUrl,
  } : null);

  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  // The frame chosen on this page (added to the collection with the artwork, shown in 3D).
  const [frameId, setFrameId] = useState<number | null>(null);

  const sessionId = useCartSession();
  const addToCart = useAddToCart();
  const { toast } = useToast();

  // 3D view: the painting with any of the site's frames, close up or in a living room.
  const [viewer, setViewer] = useState<null | "closeup" | "room">(null);
  const { data: frameData } = useQuery<{ frames: { compatible: boolean; spec: FrameOption["spec"] & { shopItemId: number; name: string; price: number } }[] }>({
    queryKey: ["/artworks/compatible-frames", Number(id)],
    queryFn: async () => { const r = await fetch(`/api/artworks/${id}/compatible-frames`); if (!r.ok) throw new Error("frames"); return r.json(); },
    enabled: !!id,
    staleTime: 60_000,
  });
  // Frames that fit this artwork; our frames from photos of real frames first.
  const frameOptions = useMemo<FrameOption[]>(
    () => (frameData?.frames ?? []).filter((f) => f.compatible)
      .map((f) => ({ id: f.spec.shopItemId, name: f.spec.name, price: f.spec.price, spec: f.spec }))
      .sort((a, b) => Number(b.spec.look?.finish === "photo") - Number(a.spec.look?.finish === "photo")),
    [frameData],
  );
  const chosenFrame = frameOptions.find((f) => f.id === frameId) ?? null;
  // The page shows 6 frames (the chosen one always among them); all of them are in the 3D view.
  const shownFrames = useMemo(() => {
    const first = frameOptions.slice(0, 6);
    return chosenFrame && !first.includes(chosenFrame) ? [...first.slice(0, 5), chosenFrame] : first;
  }, [frameOptions, chosenFrame]);

  const toggleAddon = (addonId: number) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((i) => i !== addonId) : [...prev, addonId]
    );
  };

  const handleEnquire = () => addToCollection(chosenFrame);
  /** Adds the artwork with a frame (or none) and the ticked add-ons — from the page or the 3D view. */
  const addToCollection = (frame: FrameOption | null) => {
    if (!artwork || !sessionId) return;
    const chosenFrame = frame;
    const selectedAddons = (addons ?? []).filter((a) => selectedAddonIds.includes(a.id) && !isFrameType(a.type));
    // Same format the cart uses (Your Collection → frame and add-ons per artwork).
    const picked = [
      ...(chosenFrame ? [{ shopItemId: chosenFrame.id, name: chosenFrame.name, price: chosenFrame.price, type: "Frames" }] : []),
      ...selectedAddons.map((a) => ({ shopItemId: a.id, name: a.name, price: Number(a.price), type: a.type })),
    ];
    const notesValue = picked.length > 0 ? JSON.stringify({ selectedAddons: picked }) : undefined;
    addToCart.mutate(
      { data: { artworkId: artwork.id, sessionId, notes: notesValue } },
      {
        onSuccess: () => {
          toast({
            title: "Added to Collection",
            description: chosenFrame
              ? `Artwork with the ${chosenFrame.name}${selectedAddons.length ? ` and ${selectedAddons.length} add-on${selectedAddons.length > 1 ? "s" : ""}` : ""} added.`
              : selectedAddons.length > 0
              ? `Artwork + ${selectedAddons.length} add-on${selectedAddons.length > 1 ? "s" : ""} added.`
              : "This artwork has been added to your enquiry list.",
          });
          setSelectedAddonIds([]);
          setViewer(null);
        },
      }
    );
  };

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], [-50, 50]);
  // The artwork's shape, for the frame previews.
  const artAspect = artwork?.widthCm && artwork?.heightCm ? `${artwork.widthCm} / ${artwork.heightCm}` : "4 / 3";

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="animate-spin text-primary w-12 h-12" />
      </div>
    );
  }

  if (!artwork) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-2xl font-display text-primary">
        Artwork not found
      </div>
    );
  }

  // Storage display
  const isWithArtist = !artwork.storageLocation || artwork.storageLocation.toLowerCase().includes("artist");
  const storageDisplayName = isWithArtist ? "With Artist" : artwork.storageLocation;
  const supplierDisplay = isWithArtist ? "With Artist" : (artwork.supplierName || artwork.storageLocation);

  // Dimensions
  // `size` is a bucket code now (L, M, ...), so it can no longer stand in for a
  // measurement — fall back to the free-text `dimensions` instead.
  const dimensionString = artwork.widthCm && artwork.heightCm
    ? `${artwork.widthCm} × ${artwork.heightCm} cm`
    : (artwork.dimensions || null);

  // All artwork form fields for right column
  const allDetails: { label: string; value: string | null | undefined }[] = [
    // The long description below already opens with it.
    { label: "Short Description", value: artwork.history?.trim() ? null : artwork.shortDescription },
    { label: "Theme", value: artwork.theme },
    { label: "Art type", value: artwork.artCategory },
    { label: "Style", value: artwork.artStyle },
    { label: "Paint / material", value: artwork.paintMaterial },
    { label: "Surface", value: artwork.baseType },
    { label: "Medium", value: artwork.medium },
    { label: "Technique", value: artwork.technique },
    { label: "Dimensions", value: dimensionString },
    { label: "Depth", value: artwork.depthCm ? `${artwork.depthCm} cm` : null },
    { label: "Weight", value: artwork.weightGrams ? `${(artwork.weightGrams / 1000).toLocaleString()} kg` : null },
    { label: "Size", value: artwork.sizeLabel },
    { label: "Year", value: artwork.year ? String(artwork.year) : null },
    { label: "Frame", value: artwork.frameIncluded ? (artwork.frameDescription || "Included") : "Not included" },
  ].filter((r) => r.value);

  // Left sidebar details (compact)
  const sidebarDetails: { label: string; value: string | null | undefined }[] = [
    { label: "Medium", value: [artwork.paintMaterial, artwork.baseType].filter(Boolean).join(" on ") || artwork.medium || artwork.artStyle },
    { label: "Dimensions", value: dimensionString ?? artwork.sizeLabel },
    { label: "Theme", value: artwork.theme },
    { label: "Frame", value: artwork.frameIncluded ? (artwork.frameDescription || "Included") : "Not included" },
  ].filter((r) => r.value);

  return (
    <div className="bg-background min-h-screen text-foreground pt-32 pb-24">
      <div className="container mx-auto max-w-6xl px-6 md:px-12">

        {/* ── Header ── */}
        <header className="mb-16 text-center max-w-3xl mx-auto">
          {artwork.tagline && (
            <p className="text-sm uppercase tracking-widest text-secondary italic mb-3">{artwork.tagline}</p>
          )}
          <span className="text-sm uppercase tracking-widest text-secondary block mb-4">
            {[artwork.nationality, artwork.year || null].filter(Boolean).join(" • ")}
          </span>
          <h1 className="text-4xl md:text-6xl font-display text-primary mb-6 leading-tight">
            {artwork.title}
          </h1>
          <p className="text-2xl italic text-foreground/70">by {artwork.artistName}</p>
        </header>

        {/* ── Main image ── */}
        <div className="mb-24 relative overflow-hidden bg-card border border-border p-4 md:p-8" ref={ref}>
          <motion.div style={{ y: imgY }} className="relative aspect-[4/3] md:aspect-[16/9]">
            <img {...picture(artwork, MAIN_SIZES, MAIN_WIDTHS, true)} alt={`${artwork.title} — ${artwork.artStyle || artwork.artCategory} by ${artwork.artistName}`} fetchPriority="high" className="w-full h-full object-contain" />
          </motion.div>
          {/* 3D: framed close-up and "see it in a room" (not for sculptures and installations) */}
          {artwork.imageUrl && !/sculpt|install/i.test(artwork.artCategory ?? "") && (
            <div className="absolute bottom-4 right-4 md:bottom-6 md:right-6 flex gap-2 z-10">
              <button onClick={() => setViewer("closeup")}
                className="flex items-center gap-2 bg-background/90 backdrop-blur border border-border px-4 py-2.5 text-[11px] uppercase tracking-widest text-foreground hover:border-secondary hover:text-secondary transition-colors shadow-sm">
                <Frame size={14} /> View framed in 3D
              </button>
              <button onClick={() => setViewer("room")}
                className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 text-[11px] uppercase tracking-widest hover:bg-primary/90 transition-colors shadow-sm">
                <Sofa size={14} /> See it in a room
              </button>
            </div>
          )}
        </div>

        <FrameViewerModal
          open={viewer !== null}
          onClose={() => setViewer(null)}
          imageUrl={artwork.imageUrl}
          title={artwork.title}
          artistName={artwork.artistName}
          artMm={artwork.widthCm && artwork.heightCm ? { widthMm: artwork.widthCm * 10, heightMm: artwork.heightCm * 10, depthMm: 20 } : null}
          frames={frameOptions}
          initialFrameId={frameId}
          initialMode={viewer ?? "closeup"}
          onFrameChange={setFrameId}
          onAddToCollection={(id) => addToCollection(frameOptions.find((f) => f.id === id) ?? null)}
          adding={addToCart.isPending}
          enquiry={{ artworkId: artwork.id, title: artwork.title, artistName: artwork.artistName, imageUrl: artwork.imageUrl }}
          addDisabledReason={((artwork as any)?.availability ?? "available") !== "available" ? ((artwork as any).availability === "sold" ? "Sold" : "Reserved") : null}
        />

        {/* ── Two-column body ── */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-16 mb-24">

          {/* ── LEFT: Acquire + Availability ── */}
          <div className="md:col-span-4 space-y-6">

            {/* Acquire This Work */}
            <div className="bg-card border border-border p-7">
              <h2 className="font-display text-xl text-primary mb-5 border-b border-border pb-4">
                Acquire This Work
              </h2>

              {/* Price */}
              <div className="mb-6">
                {(artwork as any)?.availability === "sold" ? (
                  <p className="text-center font-display text-2xl text-primary uppercase tracking-widest py-3 border border-primary/30">
                    Sold
                  </p>
                ) : artwork.displayPrice ? (
                  <div className="text-center py-4 border border-secondary/30 bg-secondary/5">
                    <p className="text-[10px] uppercase tracking-widest text-foreground/70 mb-1">Gallery Price</p>
                    <p className="font-display text-3xl text-secondary">
                      {formatMoney(artwork.displayPrice)}
                    </p>
                  </div>
                ) : (
                  <p className="text-center text-sm text-foreground/70 italic py-3 border border-border">
                    Price upon request
                  </p>
                )}
              </div>

              {/* Frames: this artwork shown in each frame that fits it */}
              {frameOptions.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-foreground/70"><Frame size={13} className="text-secondary" /> Choose a frame</span>
                    <button type="button" onClick={() => setViewer("closeup")} className="text-[10px] uppercase tracking-widest text-secondary hover:underline">View in 3D</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Frame">
                    {shownFrames.map((f) => {
                      const active = f.id === frameId;
                      const look = f.spec.look;
                      return (
                        <button key={f.id} type="button" role="radio" aria-checked={active} onClick={() => setFrameId(f.id)}
                          title={`${f.name} — ${formatMoney(f.price)}`}
                          className={`text-left border p-1 transition-colors ${active ? "border-secondary bg-secondary/5" : "border-border hover:border-secondary/50"}`}>
                          {look ? (
                            <FramedThumb className="w-full aspect-square" imageUrl={artwork.imageUrl} aspect={artAspect}
                              look={{ finish: look.finish ?? "custom", colourHex: look.colourHex, textureUrl: look.textureUrl, faceWidthMm: f.spec.faceWidthMm ?? 40 }}
                              mount={!f.spec.matWidthMm ? "none" : f.spec.matColourHex.toUpperCase() === "#ECE2CB" ? "cream" : "white"} glass={f.spec.glazing !== "none"} />
                          ) : <div className="w-full aspect-square bg-[#E7E3DC]" />}
                          <span className="block mt-1 text-[10px] leading-tight text-primary line-clamp-2">{f.name}</span>
                          <span className="block text-[10px] text-foreground/70">+ {formatMoney(f.price)}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[10px] uppercase tracking-widest">
                    <button type="button" onClick={() => setFrameId(null)} className={frameId === null ? "text-secondary" : "text-foreground/70 hover:text-secondary"}>
                      {frameId === null ? "✓ No frame" : "No frame"}
                    </button>
                    {frameOptions.length > shownFrames.length && (
                      <button type="button" onClick={() => setViewer("closeup")} className="text-secondary hover:underline">
                        See all {frameOptions.length} frames in 3D →
                      </button>
                    )}
                  </div>
                  {chosenFrame?.spec.outer && (
                    <p className="mt-2 text-[10px] text-foreground/70 text-center">
                      Made to measure · framed size {Math.round(chosenFrame.spec.outer.widthMm / 10)} × {Math.round(chosenFrame.spec.outer.heightMm / 10)} cm
                    </p>
                  )}
                </div>
              )}

              {/* Add-ons (frames are chosen above) */}
              {addons && addons.some((a) => !isFrameType(a.type)) && (
                <div className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <Package size={13} className="text-secondary" />
                    <span className="text-[10px] uppercase tracking-widest text-foreground/70">Enhance Your Purchase</span>
                  </div>
                  <div className="space-y-2">
                    {addons.filter((a) => !isFrameType(a.type)).map((addon) => {
                      const isChecked = selectedAddonIds.includes(addon.id);
                      return (
                        <label key={addon.id}
                          className={`flex items-start gap-3 p-3 border cursor-pointer transition-colors ${isChecked ? "border-secondary bg-secondary/5" : "border-border hover:border-secondary/50"}`}
                        >
                          <input type="checkbox" checked={isChecked} onChange={() => toggleAddon(addon.id)} className="mt-0.5 w-3.5 h-3.5 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-display text-primary leading-tight">{addon.name}</p>
                            {addon.description && <p className="text-xs text-foreground/70 mt-0.5 italic line-clamp-2 leading-relaxed">{addon.description}</p>}
                            <span className="inline-block mt-1 text-[9px] uppercase tracking-widest text-secondary">{addon.type}</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  {selectedAddonIds.length > 0 && (
                    <p className="mt-3 text-center text-[10px] text-secondary uppercase tracking-widest">
                      {selectedAddonIds.length} add-on{selectedAddonIds.length > 1 ? "s" : ""} selected
                    </p>
                  )}
                </div>
              )}

              {(artwork as any)?.availability && (artwork as any).availability !== "available" && (
                <p className="mb-3 text-center text-xs uppercase tracking-widest text-secondary">
                  {(artwork as any).availability === "sold" ? "This artwork has found its collector" : "Reserved — in another collector's order"}
                </p>
              )}
              {/* Every artwork: Add to Collection + Enquire (works without a price are quoted from Your Collection or by enquiry). */}
              <button
                onClick={handleEnquire}
                disabled={addToCart.isPending || ((artwork as any)?.availability ?? "available") !== "available"}
                className="w-full block text-center py-4 bg-primary text-primary-foreground font-display text-lg hover:bg-primary/90 transition-colors uppercase tracking-widest disabled:opacity-50"
              >
                {addToCart.isPending ? "Adding..." : (artwork as any)?.availability === "sold" ? "Sold" : (artwork as any)?.availability === "reserved" ? "Reserved" : "Add to Collection"}
              </button>
              <div className="mt-3">
                <EnquireButton label="Enquire Now"
                  items={[{ artworkId: artwork.id, title: artwork.title, artistName: artwork.artistName, imageUrl: artwork.imageUrl,
                    frame: chosenFrame ? { shopItemId: chosenFrame.id, name: chosenFrame.name, price: chosenFrame.price } : null }]} />
              </div>

              {/* How to buy */}
              <div className="mt-5 pt-5 border-t border-border">
                <div className="flex items-start gap-2 mb-2">
                  <Info size={12} className="text-secondary mt-0.5 flex-shrink-0" />
                  <span className="text-[10px] uppercase tracking-widest text-foreground/70">How to Purchase</span>
                </div>
                {artwork.displayPrice ? (
                <p className="text-xs text-foreground/70 leading-relaxed">
                  Press <span className="text-foreground/80 font-medium">"Add to Collection"</span> to add to cart.
                  Relevant frame and supply items can be included with this artwork.
                  The item can then be purchased from the <Link href="/cart" className="text-secondary underline underline-offset-2">Your Collection</Link> menu.
                  Note that depending on supplier, artwork availability might need to be confirmed.
                  Have a question first? Press <span className="text-foreground/80 font-medium">"Enquire Now"</span> to ask us.
                </p>
                ) : (
                <p className="text-xs text-foreground/70 leading-relaxed">
                  The price of this work is given on request. Press <span className="text-foreground/80 font-medium">"Add to Collection"</span> to
                  keep it in <Link href="/cart" className="text-secondary underline underline-offset-2">Your Collection</Link>, or <span className="text-foreground/80 font-medium">"Enquire Now"</span> and
                  our team will send you the price and details.
                </p>
                )}
                {(artwork as any)?.availability !== "sold" && <BuyingFacts title={artwork.title} artist={artwork.artistName} />}
              </div>
            </div>

            {/* Availability */}
            {artwork.storageLocation && (
              <div className="bg-card border border-border p-6">
                <div className="flex items-center gap-2 mb-4 border-b border-border pb-3">
                  <MapPin size={14} className="text-secondary" />
                  <h2 className="font-display text-base text-primary">Availability</h2>
                </div>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-foreground/70">Location</dt>
                    <dd className="font-medium text-right">{storageDisplayName}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-foreground/70">Supplier</dt>
                    <dd className="font-medium text-right">{supplierDisplay}</dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          {/* ── RIGHT: Full Artwork Info + Brief Artist ── */}
          <div className="md:col-span-8 space-y-10">

            {/* All artwork details grid */}
            <section>
              <h2 className="text-2xl font-display text-primary mb-6 flex items-center gap-4">
                <span className="w-8 h-[1px] bg-secondary" />
                About This Work
              </h2>
              {artwork.history?.trim() && (
                <div className="space-y-4 mb-10 text-[15px] leading-relaxed text-foreground/80 max-w-3xl">
                  {artwork.history.trim().split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}
                </div>
              )}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-5">
                {allDetails.map(({ label, value }) => (
                  <div key={label} className={label === "Short Description" ? "sm:col-span-2" : ""}>
                    <dt className="text-[10px] uppercase tracking-widest text-foreground/70 mb-1">{label}</dt>
                    <dd className={`text-sm text-foreground/90 ${label === "Short Description" ? "leading-relaxed" : "font-medium"}`}>
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* Tags */}
            {artwork.tags && artwork.tags.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Tag size={12} className="text-secondary" />
                  <h3 className="text-[10px] uppercase tracking-widest text-foreground/70">Tags</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {artwork.tags.map((tag) => (
                    <span key={tag} className="px-3 py-1.5 border border-border text-[10px] uppercase tracking-widest text-foreground/70 bg-card">
                      {tag}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Brief Artist Card */}
            <section className="border border-border bg-card overflow-hidden">
              <div className="flex gap-0">
                {artwork.artistPhotoUrl && (
                  <div className="w-28 flex-shrink-0 overflow-hidden bg-background">
                    <img loading="lazy" decoding="async"
                      src={sized(artwork.artistPhotoUrl, 480)}
                      alt={`Portrait of ${artwork.artistName}`}
                      className="w-full h-full object-cover"
                      style={{ minHeight: "112px" }}
                    />
                  </div>
                )}
                <div className="flex-1 p-6">
                  <p className="text-[10px] uppercase tracking-widest text-secondary mb-1">The Artist</p>
                  <h3 className="font-display text-xl text-primary mb-1">{artwork.artistName}</h3>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] uppercase tracking-widest text-foreground/70 mb-3">
                    {artwork.artistCountry && <span>{artwork.artistCountry}</span>}
                    {!!artwork.artistBirthYear && <span>b. {artwork.artistBirthYear}</span>}
                    {artwork.artistStyle && <span>{artwork.artistStyle}</span>}
                  </div>
                  {artwork.artistBio && (
                    <p className="text-sm text-foreground/70 leading-relaxed line-clamp-3 mb-3">
                      {artwork.artistBio}
                    </p>
                  )}
                  <Link
                    href={`/artists/${artwork.artistId}`}
                    className="inline-flex items-center gap-2 text-[10px] uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                  >
                    View Full Profile
                    <span className="w-5 h-px bg-current inline-block" />
                  </Link>
                </div>
              </div>
            </section>

          </div>
        </div>

        {/* ── Cultural Timeline ── */}
        {artwork.timeline && artwork.timeline.length > 0 && (
          <div className="mt-24 pt-20 border-t border-border">
            <h2 className="text-4xl font-display text-center text-primary mb-16">
              Cultural Timeline
            </h2>
            <Timeline events={artwork.timeline} />
          </div>
        )}
      </div>

      {/* ── Related Works ── */}
      <RelatedWorks currentId={artwork.id} />
    </div>
  );
}

/** Works on the same subject, and links to the /paintings pages this work belongs to. */
function RelatedWorks({ currentId }: { currentId: number }) {
  const { data, isLoading } = useQuery<{ collections: CollectionLink[]; works: Work[] }>({
    queryKey: ["/artworks/similar", currentId],
    queryFn: async () => { const r = await fetch(`/api/artworks/${currentId}/similar`); if (!r.ok) throw new Error("similar"); return r.json(); },
    staleTime: 60_000,
  });
  const related = data?.works ?? [];
  const collections = data?.collections ?? [];
  if (isLoading || related.length === 0) return null;

  return (
    <section className="mt-32 pt-16 border-t border-border bg-card">
      <div className="container mx-auto max-w-6xl px-6 md:px-12 py-16">
        <div className="flex items-baseline gap-8 mb-10">
          <h2 className="font-display text-3xl md:text-4xl text-primary">Related Works</h2>
          <div className="flex-1 h-px bg-border hidden md:block" />
          <span className="text-[10px] uppercase tracking-[0.3em] text-secondary hidden md:block">{collections[0]?.label}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {related.map((art, i) => (
            <motion.div key={art.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.6 }}>
              <Link href={`/art/${art.id}`} className="block group">
                <div className="relative overflow-hidden bg-background border border-border h-[160px] md:h-[200px]">
                  <img loading="lazy" decoding="async" {...picture(art, CARD_SIZES, [320, 480, 640])} alt={`${art.title} by ${art.artistName}`} className="w-full h-full object-cover grayscale-[20%] group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-50 group-hover:opacity-90 transition-opacity duration-500" />
                  <div className="on-dark absolute bottom-0 inset-x-0 p-3 translate-y-1 group-hover:translate-y-0 transition-transform duration-400">
                    <h3 className="font-display text-xs md:text-sm text-white leading-tight line-clamp-2">{art.title}</h3>
                  </div>
                </div>
                <div className="mt-2.5 px-0.5">
                  <p className="text-xs font-display text-foreground group-hover:text-primary transition-colors line-clamp-1">{art.title}</p>
                  <p className="text-[11px] text-foreground/70 mt-0.5 italic line-clamp-1">{art.artistName}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
        {collections.length > 0 && <div className="mt-12"><CollectionLinks items={collections} /></div>}
        <div className="mt-12 text-center">
          <Link href="/art" className="inline-flex items-center gap-4 text-primary hover:text-secondary transition-colors group">
            <span className="font-display text-base uppercase tracking-widest">View Full Collection</span>
            <div className="w-8 h-px bg-current group-hover:w-14 transition-all duration-500" />
          </Link>
        </div>
      </div>
    </section>
  );
}
