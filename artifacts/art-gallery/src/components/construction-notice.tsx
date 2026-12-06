import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "wouter";
import { Hammer, X } from "lucide-react";

/**
 * "Under construction" notice in English and Urdu.
 * First visit: a centred notice. After the visitor closes it, a slim bar stays along the
 * bottom of every page; clicking the bar opens the notice again. The footer also carries a note.
 * Remove this component from App.tsx when the site is finished.
 */
const KEY = "maf-construction-notice-closed";
// letterSpacing must stay normal: any tracking breaks the joined Urdu letters.
const URDU_FONT = { fontFamily: "'Noto Nastaliq Urdu', 'Scheherazade New', serif", letterSpacing: "normal" };

const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const remember = () => { try { localStorage.setItem(KEY, "1"); } catch { /* private mode: badge still works this visit */ } };

export function ConstructionNotice() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [closedBefore, setClosedBefore] = useState(true);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const seen = read();
    setClosedBefore(seen);
    if (!seen) { const t = setTimeout(() => setOpen(true), 600); return () => clearTimeout(t); }
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => { setOpen(false); setClosedBefore(true); remember(); };

  // Not on the admin and staff consoles.
  if (location.startsWith("/admin") || location.startsWith("/staff")) return null;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="notice"
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={close}
          >
            <motion.div
              role="dialog" aria-modal="true" aria-labelledby="construction-title"
              className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-secondary/40 shadow-2xl"
              initial={{ y: 24, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-1.5 bg-gradient-to-r from-primary via-secondary to-primary" />
              <button
                ref={closeRef} onClick={close} aria-label="Close"
                className="absolute top-4 right-4 p-1.5 text-foreground/50 hover:text-foreground transition-colors"
              >
                <X size={20} />
              </button>

              <div className="px-7 pt-7 pb-6 sm:px-9">
                <div className="flex items-center gap-2 text-secondary mb-3">
                  <Hammer size={16} />
                  <span className="text-[10px] uppercase tracking-[0.25em]">Under construction</span>
                </div>
                <h2 id="construction-title" className="font-display text-2xl sm:text-3xl text-primary leading-tight mb-3">
                  Our gallery is still being built
                </h2>
                <p className="text-sm text-foreground/75 leading-relaxed">
                  Welcome to Maktaba Al-Fann. The website is under construction: you can already explore
                  our artists and artworks, but some pages and features are still being finished, and
                  details such as prices and availability may change. Thank you for your patience —
                  the full gallery opens soon.
                </p>

                <div className="my-6 flex items-center gap-3 text-secondary/60">
                  <span className="h-px flex-1 bg-secondary/30" /><span className="text-xs">✦</span><span className="h-px flex-1 bg-secondary/30" />
                </div>

                <div dir="rtl" lang="ur" className="text-right" style={URDU_FONT}>
                  <p className="text-xl sm:text-2xl font-semibold text-primary leading-[2.2] mb-1">ویب سائٹ زیرِ تعمیر ہے</p>
                  <p className="text-[15px] text-foreground/75 leading-[2.3]">
                    مکتبۃ الفن میں خوش آمدید۔ ہماری ویب سائٹ ابھی تیاری کے مراحل میں ہے۔ آپ ہمارے فنکاروں اور
                    فن پاروں کو دیکھ سکتے ہیں، لیکن کچھ صفحات اور سہولیات پر ابھی کام جاری ہے، اور قیمتوں اور
                    دستیابی جیسی معلومات تبدیل ہو سکتی ہیں۔ آپ کے صبر کا شکریہ — مکمل گیلری جلد پیش کی جائے گی۔
                  </p>
                </div>

                <button
                  onClick={close}
                  className="mt-7 w-full py-3 bg-primary text-primary-foreground font-display uppercase tracking-widest text-sm hover:bg-primary/90 transition-colors"
                >
                  Explore the site <span className="mx-2 opacity-60">·</span>
                  <span style={URDU_FONT} className="normal-case tracking-normal">سائٹ دیکھیں</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* After closing: a slim bar along the bottom of every page that reopens the notice. */}
      {closedBefore && !open && (
        <>
          <div aria-hidden className="h-10" />{/* room so the bar never covers the end of the footer */}
          <motion.div
            initial={{ y: 40 }} animate={{ y: 0 }} transition={{ duration: 0.35 }}
            className="fixed bottom-0 inset-x-0 z-[90] bg-primary text-primary-foreground shadow-[0_-4px_16px_rgba(0,0,0,0.15)]"
          >
            <button
              onClick={() => setOpen(true)}
              aria-label="Website under construction — read more"
              className="w-full h-10 px-4 flex items-center justify-center gap-3 text-xs hover:bg-black/10 transition-colors"
            >
              <Hammer size={14} className="text-secondary flex-shrink-0" />
              <span className="uppercase tracking-widest text-[10px] font-medium">Under construction</span>
              <span className="hidden md:inline text-primary-foreground/80">— some pages, prices and details may still change.</span>
              <span className="opacity-50">|</span>
              <span dir="rtl" lang="ur" style={URDU_FONT} className="text-[13px] leading-none pt-1">
                <span className="hidden sm:inline">یہ </span>ویب سائٹ زیرِ تعمیر ہے
              </span>
              <span className="hidden sm:inline underline underline-offset-2 text-secondary ml-1">Read more</span>
            </button>
          </motion.div>
        </>
      )}
    </>
  );
}
