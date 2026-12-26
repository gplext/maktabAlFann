/**
 * The Maktaba Al-Fann logos, shown whole (never cropped):
 *   LogoMark   – calligraphy, red half-circle, "MAKTABA AL-FANN · THE ART MARKETPLACE" on a transparent background
 *   LogoPoster – the full logo on its blue patterned background
 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <picture>
      <source srcSet="/images/logo-full-220.webp 220w, /images/logo-full-460.webp 460w" sizes="154px" type="image/webp" />
      <img src="/images/logo-full.png" alt="Maktaba Al-Fann — The Art Marketplace" width={656} height={480} loading="lazy" decoding="async"
        className={`w-auto select-none ${className}`} draggable={false} />
    </picture>
  );
}

export function LogoPoster({ className = "" }: { className?: string }) {
  return (
    <picture>
      <source srcSet="/images/logo-poster-448.webp 448w, /images/logo-poster-680.webp 680w, /images/logo-poster.webp 864w" sizes="(min-width: 1024px) 18rem, (min-width: 640px) 16rem, 14rem" type="image/webp" />
      <img src="/images/logo-poster.jpg" alt="Maktaba Al-Fann — The Art Marketplace" width={864} height={1080} fetchPriority="high"
        className={`h-auto select-none ${className}`} draggable={false} />
    </picture>
  );
}

/**
 * LogoLockup – the logo built for small sizes (navigation bar): the calligraphy emblem as a picture,
 * with "Maktaba Al-Fann" and "The Art Marketplace" set as real text below it, in the same order as the
 * logo, so the two written lines stay sharp and readable in light and dark themes.
 */
export function LogoLockup({ className = "", size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <span className={`inline-flex flex-col items-center leading-none select-none ${className}`}>
      <picture>
        <source srcSet="/images/logo-emblem-170.webp 170w, /images/logo-emblem-330.webp 330w" sizes="(min-width: 1024px) 110px, 82px" type="image/webp" />
        <img src="/images/logo-emblem.png" alt="" width={511} height={300} decoding="async" draggable={false}
          className={`w-auto ${big ? "h-16" : "h-12 lg:h-[3.75rem]"}`} />
      </picture>
      <span className={`mt-1 font-display font-bold uppercase whitespace-nowrap text-foreground tracking-[0.14em] ${big ? "text-xl" : "text-[14px] lg:text-[16px]"}`}>
        Maktaba Al-Fann
      </span>
      <span className={`mt-1 font-display font-bold uppercase whitespace-nowrap text-secondary tracking-[0.26em] ${big ? "text-[10px]" : "text-[8px] lg:text-[9px]"}`}>
        The Art Marketplace
      </span>
    </span>
  );
}
