/**
 * The longer text on Paintings and Our Story. The server also puts it in the page for search engines
 * that don't run scripts (src/prerender.tsx), so the words are written in one place only.
 */
import type { ReactNode } from "react";
import { Link } from "wouter";

const A = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link href={to} className="text-secondary underline underline-offset-4 hover:text-primary">{children}</Link>
);
const H2 = ({ children }: { children: ReactNode }) => <h2 className="font-display text-2xl md:text-3xl text-primary mb-5 leading-snug">{children}</h2>;
const TEXT = "space-y-4 font-serif text-foreground/80 leading-relaxed";

/** /paintings, below the subject pages. */
export function PaintingsNotes() {
  return (
    <div className="border-t border-border pt-14 grid md:grid-cols-2 gap-x-14 gap-y-12">
      <section className={TEXT}>
        <H2>Where to start</H2>
        <p>
          If you know what you want to look at every day, start with the subject. <A to="/paintings/calligraphy-paintings">Calligraphy</A> is the
          most common choice for a drawing room, <A to="/paintings/lahore-paintings">old Lahore</A> suits people who grew up around the walled city,
          and <A to="/paintings/landscape-paintings">landscapes</A> are the easiest to live with in a bedroom or an office.
        </p>
        <p>
          If the wall decides, start with the size. A painting above a sofa usually looks right at about two thirds of the sofa's width. Our article
          on <A to="/guides/what-size-painting-for-your-wall">choosing a size</A> has the sums in centimetres.
        </p>
        <p>
          If the room is already furnished, start with a colour. One colour that is already in the rug or the cushions is enough to tie a painting to the room.
        </p>
      </section>
      <section className={TEXT}>
        <H2>What each painting's page tells you</H2>
        <p>
          Every painting has its own page with the artist, the medium, the size in centimetres, a description of what is in the picture, and the price or
          a button to ask for it. You can see the painting in a room in 3D at its real size, and try our frames on it before you decide.
        </p>
        <p>
          Works marked as sold stay on the site, because they show what an artist's work looks like. If a sold painting is the one you wanted, open the
          artist's page to see what else is available, or ask us and we will look for something close to it.
        </p>
        <p>
          Not sure between oil, acrylic and watercolour? Our <A to="/guides/oil-acrylic-or-watercolour">comparison of the three</A> explains how each
          one looks, ages and needs to be framed.
        </p>
      </section>
    </div>
  );
}

/** /about, between the story and the contact details. */
export function AboutNotes() {
  return (
    <div className="mt-24 pt-20 border-t border-border grid md:grid-cols-2 gap-x-14 gap-y-14">
      <section className={TEXT}>
        <H2>Where the works come from</H2>
        <p>
          The works on this site reach us in three ways: from artists who show their own work here, from <A to="/gallery">partner galleries</A> such as Art
          Bliss, and from our own collection. Each one names its artist where the artist is known, and most artists have <A to="/artists">a page</A> with their story, their
          style and everything of theirs that we show.
        </p>
      </section>
      <section className={TEXT}>
        <H2>What we try to do differently</H2>
        <p>
          We write about each work in plain words: what is in the picture, how it was made and how large it is. You can place it in a room in 3D at its real
          size, and read our <A to="/guides">articles</A> on calligraphy, old Lahore, frames and looking after a painting before you spend anything.
        </p>
      </section>
      <section className={TEXT}>
        <H2>How buying works</H2>
        <p>
          Add a work to your collection or send an enquiry. We confirm every order with you on WhatsApp before anything is charged: that the work is available, the
          final price, the frame if you want one, and your address. You can pay by cash on delivery or by bank transfer. Delivery
          is free across Pakistan and takes 3 to 5 days; abroad we send by DHL. Our <A to="/delivery-returns">delivery and returns page</A> has all the rules.
        </p>
      </section>
      <section className={TEXT}>
        <H2>Frames and hanging</H2>
        <p>
          Our frames are made to the size of the painting, so nothing is cropped or squeezed in. In Lahore our own team can bring the work to your home,
          measure the wall and hang it for you. Ask about this when you order.
        </p>
      </section>
      <section id="visit" className={`scroll-mt-28 md:col-span-2 border border-border bg-card p-6 md:p-10 ${TEXT}`}>
        <H2>See paintings in person</H2>
        <p>
          You are welcome to look at a painting before you buy it. Some of the paintings on this site are at our office in Lahore, and some are at Art Bliss
          gallery, 674 Shadman 1, Lahore, which is open every day from 11 am to 8 pm.
        </p>
        <p>
          Please message us on WhatsApp first with the name of the painting. We will tell you which of the two places it is in, and give you the office address
          and a time to come. The number is just below.
        </p>
      </section>
    </div>
  );
}
