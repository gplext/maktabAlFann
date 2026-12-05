/**
 * The Maktaba Al-Fann logos, shown whole (never cropped):
 *   LogoMark   – calligraphy, red half-circle, "MAKTABA AL-FANN · THE ART MARKETPLACE" on a transparent background
 *   LogoPoster – the full logo on its blue patterned background
 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <picture>
      <source srcSet="/images/logo-full.webp" type="image/webp" />
      <img src="/images/logo-full.png" alt="Maktaba Al-Fann — The Art Marketplace" width={656} height={480} decoding="async"
        className={`w-auto select-none ${className}`} draggable={false} />
    </picture>
  );
}

export function LogoPoster({ className = "" }: { className?: string }) {
  return (
    <picture>
      <source srcSet="/images/logo-poster.webp" type="image/webp" />
      <img src="/images/logo-poster.jpg" alt="Maktaba Al-Fann — The Art Marketplace" width={864} height={1080} fetchPriority="high"
        className={`h-auto select-none ${className}`} draggable={false} />
    </picture>
  );
}
