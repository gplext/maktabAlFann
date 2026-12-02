/** The Maktaba Al-Fann logo: calligraphy "مکتبۃ الفن" on the red half-circle (transparent background). */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <picture>
      <source srcSet="/images/logo-mark.webp" type="image/webp" />
      <img src="/images/logo-mark.png" alt="Maktaba Al-Fann" width={325} height={240} decoding="async" className={`w-auto select-none ${className}`} draggable={false} />
    </picture>
  );
}
