import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { AnimatePresence, m as motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "wouter";

export interface HeroSlide {
  imageUrl: string;
  category: string;
  label?: string;
  /** The painting's title and artist, shown on the slide; href opens the artwork page. */
  title?: string;
  artist?: string;
  href?: string;
}

/** Upright phones get the middle of the slide only (the part they show). Keep the same in api-server/src/app.ts. */
const PHONE = "(max-width: 640px) and (max-aspect-ratio: 5/8)";
const phoneUrl = (url: string) => (url.startsWith("/api/carousels/slide/") ? `${url}${url.includes("?") ? "&" : "?"}v=phone` : url);
/** The picture this screen will show for a slide. */
const pick = (url: string) => (window.matchMedia(PHONE).matches ? phoneUrl(url) : url);

interface Props {
  slides: HeroSlide[];
  intervalMs?: number;
  className?: string;
}

export function HeroCrossfade({ slides: allSlides, intervalMs = 3000, className = "" }: Props) {
  // Pictures that fail to load are dropped from the rotation, so the carousel never shows an empty frame.
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const slides = useMemo(() => allSlides.filter((s) => !broken.has(s.imageUrl)), [allSlides, broken]);
  const [current, setCurrent] = useState(0);
  useEffect(() => { if (current >= slides.length && slides.length > 0) setCurrent(0); }, [current, slides.length]);
  // Bumped when a visitor picks a slide, so the 3-second timer restarts from that slide.
  const [manual, setManual] = useState(0);

  /** Slides whose picture has arrived. The timer waits for the next one, so the carousel never fades to an empty frame. */
  const loaded = useRef(new Set<string>());

  const advance = useCallback(() => {
    setCurrent((i) => {
      const next = (i + 1) % Math.max(slides.length, 1);
      return slides[next] && loaded.current.has(slides[next].imageUrl) ? next : i;
    });
  }, [slides]);

  useEffect(() => {
    if (slides.length < 2) return;
    const id = setInterval(advance, intervalMs);
    return () => clearInterval(id);
  }, [advance, intervalMs, slides.length, manual]);

  const go = (i: number) => {
    const n = Math.max(slides.length, 1);
    setCurrent(((i % n) + n) % n);
    setManual((m) => m + 1);
  };

  // Fetch only the next slide while the current one is showing (all ten at once made the first page heavy);
  // one that fails is dropped, and the one after it is fetched instead.
  useEffect(() => {
    if (slides.length < 2) return;
    const { imageUrl } = slides[(current + 1) % slides.length]!;
    if (loaded.current.has(imageUrl)) return;
    const img = new Image();
    img.onload = () => loaded.current.add(imageUrl);
    img.onerror = () => setBroken((b) => (b.has(imageUrl) ? b : new Set(b).add(imageUrl)));
    img.src = pick(imageUrl);
  }, [slides, current]);

  if (slides.length === 0) return <div className={className} />;

  const active = slides[current] ?? slides[0];

  return (
    <div
      className={`relative overflow-hidden ${className}`}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={current}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        >
          <picture>
            <source media={PHONE} srcSet={phoneUrl(active.imageUrl)} />
            <img
              src={active.imageUrl}
              decoding="async"
              onLoad={() => loaded.current.add(active.imageUrl)}
              onError={() => setBroken((b) => new Set(b).add(active.imageUrl))}
              alt={active.title ? `${active.title}${active.artist ? ` by ${active.artist}` : ""}` : `${active.category} — Pakistani art at Maktaba Al-Fann`}
              className="w-full h-full object-cover"
              loading="eager"
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />
          <div className="absolute inset-0 bg-primary/15 mix-blend-multiply" />
        </motion.div>
      </AnimatePresence>

      {/* Title, artist and category — bottom left */}
      <div className="on-dark absolute bottom-14 left-6 md:left-8 right-20 md:right-auto md:max-w-[55%] z-20 flex flex-col gap-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <span className="text-[10px] uppercase tracking-[0.35em] text-secondary block mb-0.5">
              {active.title ? active.category : (active.label ?? "Pakistani Art")}
            </span>
            {active.title ? (
              <>
                {active.href ? (
                  <Link href={active.href} className="block font-display text-xl md:text-3xl text-white leading-tight drop-shadow-md hover:text-secondary transition-colors">
                    {active.title}
                  </Link>
                ) : (
                  <span className="block font-display text-xl md:text-3xl text-white leading-tight drop-shadow-md">{active.title}</span>
                )}
                {active.artist && (
                  <span className="block mt-1 text-sm md:text-base italic text-white/80 drop-shadow">by {active.artist}</span>
                )}
              </>
            ) : (
              <span className="font-display text-base md:text-lg text-white/90">
                {active.category}
              </span>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Previous / next — large enough to tap */}
      {slides.length > 1 && (
        <>
          <button onClick={() => go(current - 1)} aria-label="Previous painting"
            className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-20 w-12 h-12 md:w-14 md:h-14 flex items-center justify-center bg-black/35 hover:bg-black/55 text-white border border-white/30 backdrop-blur-sm transition-colors">
            <ChevronLeft className="w-6 h-6 md:w-7 md:h-7" />
          </button>
          <button onClick={() => go(current + 1)} aria-label="Next painting"
            className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 z-20 w-12 h-12 md:w-14 md:h-14 flex items-center justify-center bg-black/35 hover:bg-black/55 text-white border border-white/30 backdrop-blur-sm transition-colors">
            <ChevronRight className="w-6 h-6 md:w-7 md:h-7" />
          </button>
        </>
      )}

      {/* Slide markers — bottom right: close together, each bar 24–40 px wide with a 40 px tall click area.
          Phones use the arrows instead: ten 40 px markers wouldn't fit across the screen. */}
      <div className="absolute bottom-12 right-6 z-20 hidden md:flex items-center">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => go(i)}
            aria-label={`Show painting ${i + 1}`}
            aria-current={i === current}
            className="group h-10 px-1 flex items-center"
          >
            <span className={`block h-1 rounded-full transition-all duration-500 ${
              i === current ? "w-10 bg-secondary" : "w-6 bg-white/50 group-hover:bg-white/80"
            }`} />
          </button>
        ))}
      </div>
    </div>
  );
}
