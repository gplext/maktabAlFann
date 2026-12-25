import { db, galleryAboutTable } from "@workspace/db";

/**
 * Shown on "Our Story" until the gallery_about table has its own row (a new, empty database has none).
 * Without it the page kept spinning while the browser retried a "not found".
 */
const DEFAULT_ABOUT = {
  id: 0,
  name: "Maktaba Al-Fann",
  founded: 2023,
  mission:
    "To bring the soulful art of Pakistan to collectors and art lovers everywhere — every work shown with its style, its technique and the story of the artist who made it.",
  history:
    "Maktaba Al-Fann — \"the library of art\" — is an online gallery of original Pakistani art, based in Lahore. " +
    "We work with established masters, practising painters and partner galleries to present landscapes, cityscapes, calligraphy, " +
    "miniatures, figurative work and modern painting from across the country, so collectors can discover each piece and the artist behind it.",
  vision:
    "A world where the visual culture of Pakistan — its Mughal miniatures, Sufi devotional art, calligraphy, city streets and mountain landscapes — " +
    "is recognised among the finest art anywhere, and where its artists can reach the collectors who love their work.",
  team: [],
};

/** The words of "Our Story". */
export async function galleryAbout() {
  const rows = await db.select().from(galleryAboutTable).limit(1);
  return rows[0] ?? DEFAULT_ABOUT;
}
