import { Link } from "wouter";
import { LegalPage } from "@/components/legal-page";
import { usePageMeta, SITE_NAME } from "@/lib/seo";

/** The rules here are repeated in Terms (6 and 7), in Urdu (api-server/src/content/urdu.ts) and for Google (api-server/src/lib/seo.ts: SHIPPING, RETURNS). */
export default function DeliveryReturns() {
  usePageMeta({
    title: `Delivery & Returns: Free in Pakistan | ${SITE_NAME}`,
    description: "Free delivery across Pakistan by TCS in 3 to 5 days, and abroad by DHL in 2 to 3 weeks. 7-day returns in Pakistan, and a full refund if a painting arrives damaged.",
  });
  return (
    <LegalPage title="Delivery & Returns" updated="27 December 2026"
      intro={<p>Delivery is free anywhere in Pakistan. If a painting arrives damaged or is not the one you ordered, we put it right at our cost. If you simply change your mind, you have 7 days to send it back within Pakistan.</p>}>
      <section>
        <h2>Delivery in Pakistan</h2>
        <ul>
          <li>Free, by TCS, to any city they serve.</li>
          <li>3 to 5 days after we confirm your order with you.</li>
          <li>Pay by cash on delivery or by bank transfer.</li>
          <li>In Lahore our own team can bring the painting to your home and hang it. Ask when you order.</li>
          <li>A frame made to measure needs a few extra days. We tell you how many before you confirm.</li>
        </ul>
      </section>
      <section>
        <h2>Delivery outside Pakistan</h2>
        <ul>
          <li>We send by DHL. It takes 2 to 3 weeks after we receive your payment.</li>
          <li>The cost depends on the size, the weight and the country. We tell you the exact amount before you pay.</li>
          <li>Import tax or customs duty in your country, if there is any, is paid by you.</li>
          <li>Our article on <Link href="/guides/sending-pakistani-art-abroad">sending a painting abroad</Link> explains rolling, packing and the customs papers.</li>
        </ul>
      </section>
      <section>
        <h2>If it arrives damaged or is the wrong work</h2>
        <p>Send us photographs of the painting and the box on WhatsApp within 48 hours of delivery, and keep the packing. We will repair it, replace it where that is possible, or give you a full refund. We pay for the return.</p>
      </section>
      <section>
        <h2>If you change your mind</h2>
        <ul>
          <li>Inside Pakistan, tell us within 7 days of receiving the painting.</li>
          <li>It must come back in the same condition and in its original packing.</li>
          <li>You pay for sending it back.</li>
          <li>We refund the price of the painting within 10 days of receiving and checking it, by bank transfer or by the way you paid.</li>
        </ul>
      </section>
      <section>
        <h2>What cannot be returned</h2>
        <p>Frames made to measure, commissioned paintings, prints made to order, and works sent outside Pakistan cannot be returned for a change of mind. If any of these arrives damaged or wrong, the rule above still protects you.</p>
      </section>
      <section>
        <h2>Cancelling an order</h2>
        <p>You can cancel at no cost at any time before the painting is sent.</p>
      </section>
      <section>
        <h2>See it before you buy</h2>
        <p>Many paintings can be seen in Lahore, some at our office and some at Art Bliss gallery. <Link href="/about#visit">Here is how to visit</Link>.</p>
      </section>
      <section>
        <h2>Questions</h2>
        <p>Message us on WhatsApp with your order number or the name of the painting. The number is on the <Link href="/about#contact">Our Story</Link> page. The full <Link href="/terms">Terms &amp; Conditions</Link> also apply. <Link href="/ur/delivery-returns" lang="ur" className="urdu">یہ صفحہ اردو میں</Link></p>
      </section>
    </LegalPage>
  );
}
