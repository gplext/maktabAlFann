import { Link } from "wouter";
import { Eye, RotateCcw, Truck } from "lucide-react";
import { useContact, whatsappLink } from "@/lib/contact";

const link = "text-secondary underline underline-offset-2 hover:text-primary";

/** Delivery, returns and seeing the work in person, below "How to Purchase" on an artwork's page. */
export function BuyingFacts({ title, artist }: { title: string; artist: string }) {
  const { data: contact } = useContact();
  return (
    <ul className="mt-4 space-y-2.5 text-xs text-foreground/70 leading-relaxed">
      <li className="flex gap-2.5"><Truck size={14} className="text-secondary mt-0.5 flex-shrink-0" />
        <span>Free delivery in Pakistan by TCS, 3 to 5 days. Abroad by DHL, 2 to 3 weeks.</span></li>
      <li className="flex gap-2.5"><RotateCcw size={14} className="text-secondary mt-0.5 flex-shrink-0" />
        <span>7-day returns in Pakistan, and a full refund if it arrives damaged. <Link href="/delivery-returns" className={link}>Delivery &amp; returns</Link></span></li>
      <li className="flex gap-2.5"><Eye size={14} className="text-secondary mt-0.5 flex-shrink-0" />
        <span>See it in person in Lahore, at our office or at Art Bliss.{" "}
          {contact?.whatsapp
            ? <a href={whatsappLink(contact.whatsapp, `Assalam o Alaikum, I would like to see "${title}" by ${artist} in person. Where is it?`)} target="_blank" rel="noopener noreferrer" className={link}>Ask where this painting is</a>
            : <Link href="/about#visit" className={link}>How to visit</Link>}</span></li>
    </ul>
  );
}
