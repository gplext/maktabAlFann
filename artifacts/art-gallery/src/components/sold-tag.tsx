/** "Sold" label laid over an artwork picture (the parent must be position: relative). */
export function SoldTag({ className = "" }: { className?: string }) {
  return (
    <span className={`absolute top-2 right-2 z-10 bg-primary text-primary-foreground text-[9px] font-bold uppercase tracking-[0.2em] px-2 py-0.5 shadow ${className}`}>
      Sold
    </span>
  );
}

export const isSoldArt = (a: unknown) => (a as { availability?: string; isSold?: boolean }).availability === "sold" || (a as { isSold?: boolean }).isSold === true;
