import { URDU, type UrduDef } from "../content/urdu";
import { card, collectionPages, guideBlocks } from "./collections";

/** The Urdu page for an address: "home" is /ur itself. */
export const urduDef = (slug: string): UrduDef | null => URDU.find((u) => u.slug === slug) ?? null;
export const urduPath = (u: UrduDef) => (u.slug === "home" ? "/ur" : `/ur/${u.slug}`);
/** The Urdu version of an English page, if there is one. */
export const urduOf = (english: string) => URDU.find((u) => u.en === english) ?? null;

/** Pages about a subject are left out while that subject has too few paintings. */
export async function urduPages(): Promise<UrduDef[]> {
  const live = new Set((await collectionPages()).map((c) => `/paintings/${c.def.slug}`));
  return URDU.filter((u) => !/^\/paintings\/./.test(u.en) || live.has(u.en));
}

/** Everything the page shows, with real paintings in its rows. */
export async function urduPage(slug: string) {
  const u = (await urduPages()).find((x) => x.slug === slug);
  if (!u) return null;
  const body = (await guideBlocks(u)).map((b) => (typeof b === "object" && "works" in b ? { works: b.works.map(card) } : b));
  return {
    slug: u.slug, en: u.en, heading: u.heading, title: u.title, description: u.description, body,
    menu: (await urduPages()).map((x) => ({ href: urduPath(x), name: x.name })),
  };
}
