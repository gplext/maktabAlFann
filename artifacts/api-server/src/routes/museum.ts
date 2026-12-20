import { Router, type IRouter } from "express";
import {
  db, museumsTable, buyerMuseumLayoutsTable, ordersTable, orderLineItemsTable, artworksTable, artistsTable, shopItemsTable,
} from "@workspace/db";
import { and, desc, eq, inArray, isNotNull, notInArray, or } from "drizzle-orm";
import { requireUser, getIdentity } from "../lib/auth";
import { logger } from "../lib/logger";
import { cardEnabled, startCardPayment } from "../lib/orders";

/** Buyer portal: "My Museum" — purchased artworks hung in a virtual museum. */
const router: IRouter = Router();

const SEED_MUSEUMS = [
  { code: "white_cube", name: "The White Cube", description: "Bright, quiet, modern — nothing between you and the work.",
    preset: { width: 16, depth: 12, height: 5, wall: "#f4f2ee", floor: "#c9b497", ceiling: "#fbfaf7", light: "bright", columns: false } },
  { code: "shalimar_hall", name: "Shalimar Hall", description: "Warm sandstone and terracotta, inspired by Mughal courts.",
    preset: { width: 20, depth: 14, height: 7, wall: "#e8d9c0", floor: "#9c5a3c", ceiling: "#d9c4a3", light: "warm", columns: true } },
  { code: "concrete_loft", name: "Concrete Loft", description: "Raw concrete and dark timber, an industrial gallery.",
    preset: { width: 18, depth: 12, height: 5, wall: "#b8b5b0", floor: "#3b3936", ceiling: "#9d9a95", light: "neutral", columns: false } },
  { code: "candle_hall", name: "Candle-lit Gallery", description: "A dark hall where each painting glows under its own light.",
    preset: { width: 14, depth: 10, height: 5, wall: "#2a2930", floor: "#1b1917", ceiling: "#151418", light: "night", columns: false } },
];

async function seedMuseums() {
  try {
    await db.insert(museumsTable).values(SEED_MUSEUMS.map((m, i) => ({ ...m, displayOrder: i }))).onConflictDoNothing();
  } catch (err) {
    logger.error({ err }, "Museums not seeded");
  }
}
void seedMuseums();

/** Artworks the user owns: orders that are paid, delivered or completed (never cancelled/refunded). */
async function ownedArtworks(userId: string) {
  return db
    .selectDistinctOn([artworksTable.id], {
      id: artworksTable.id,
      title: artworksTable.title,
      imageUrl: artworksTable.imageUrl,
      year: artworksTable.year,
      medium: artworksTable.medium,
      dimensions: artworksTable.dimensions,
      widthCm: artworksTable.widthCm,
      heightCm: artworksTable.heightCm,
      artistName: artistsTable.name,
      orderId: ordersTable.id,
    })
    .from(orderLineItemsTable)
    .innerJoin(ordersTable, eq(orderLineItemsTable.orderId, ordersTable.id))
    .innerJoin(artworksTable, eq(orderLineItemsTable.artworkId, artworksTable.id))
    .innerJoin(artistsTable, eq(artworksTable.artistId, artistsTable.id))
    .where(and(
      eq(ordersTable.userId, userId),
      isNotNull(orderLineItemsTable.artworkId),
      notInArray(ordersTable.status, ["cancelled", "refunded"]),
      // Owned = the order is paid (marked paid in Admin, or paid by card) or completed. Placing an order isn't enough.
      or(eq(ordersTable.paymentStatus, "paid"), inArray(ordersTable.status, ["paid", "completed"])),
    ))
    .orderBy(artworksTable.id);
}

router.get("/museum/museums", async (_req, res) => {
  res.json(await db.select().from(museumsTable).where(eq(museumsTable.active, true)).orderBy(museumsTable.displayOrder));
});

/* ── Paid feature: 3D museum access ────────────────────────────────────────
 * Access is bought once ("3D Museum — lifetime access", price from that shop item, Rs 400 by
 * default; it is a hidden shop item so the price can be changed in Admin → Shop). Buying it is
 * an ordinary order: paid by card (UBL, when set up) or by bank transfer / WhatsApp and marked
 * paid in Admin or the Staff console. A paid (or completed) order with that item = access.
 */
const MUSEUM_ITEM = "3D Museum — lifetime access";
let museumItemId: number | null = null;
async function museumItem() {
  const [found] = await db.select().from(shopItemsTable).where(eq(shopItemsTable.name, MUSEUM_ITEM)).limit(1);
  if (found) { museumItemId = found.id; return found; }
  const [made] = await db.insert(shopItemsTable).values({
    name: MUSEUM_ITEM, type: "Digital", status: "inactive", stock: 0,
    description: "One-time unlock of My Museum (3D): walk through your own virtual museum hung with the artworks you collected.",
    price: String(Number(process.env.MUSEUM_PRICE_PKR ?? 400) || 400) as any,
  }).returning();
  museumItemId = made!.id;
  return made!;
}

async function museumOrders(userId: string) {
  const item = museumItemId ?? (await museumItem()).id;
  return db.selectDistinct({ order: ordersTable }).from(ordersTable)
    .innerJoin(orderLineItemsTable, eq(orderLineItemsTable.orderId, ordersTable.id))
    .where(and(eq(ordersTable.userId, userId), eq(orderLineItemsTable.shopItemId, item), notInArray(ordersTable.status, ["cancelled", "refunded"])))
    .orderBy(desc(ordersTable.id))
    .then((rows) => rows.map((r) => r.order));
}

async function museumAccess(userId: string) {
  const item = await museumItem();
  const orders = await museumOrders(userId);
  const active = orders.some((o) => o.paymentStatus === "paid" || ["paid", "completed"].includes(o.status));
  const pending = active ? null : orders[0] ?? null;
  return {
    active,
    price: Number(item.price),
    card: cardEnabled(),
    pending: pending ? { orderId: pending.id, ref: `Order #${pending.id + 10000}`, paymentStatus: pending.paymentStatus } : null,
  };
}

/** The open (unpaid) museum order for this user, or a new one. */
async function openMuseumOrder(userId: string, method: "card" | "bank_transfer") {
  const existing = (await museumOrders(userId)).find((o) => o.paymentStatus !== "paid");
  if (existing) return existing;
  const item = await museumItem();
  const who = await getIdentity(userId).catch(() => null);
  return db.transaction(async (tx) => {
    const [order] = await tx.insert(ordersTable).values({
      sessionId: `museum:${userId}`, userId, status: "pending_purchase", totalAmount: item.price, currency: "PKR",
      region: "local", channel: "web", paymentMethod: method, paymentStatus: "unpaid",
      contactName: who ? `${who.firstName} ${who.lastName}`.trim() || null : null,
      contactEmail: who?.email || null, contactPhone: who?.phone || null,
    }).returning();
    await tx.insert(orderLineItemsTable).values({ orderId: order!.id, shopItemId: item.id, title: MUSEUM_ITEM, unitPrice: item.price, quantity: 1 });
    return order!;
  });
}

router.get("/museum/access", requireUser, async (req, res) => {
  res.json(await museumAccess((req as any).userId));
});

/** Bank transfer / WhatsApp: creates the order; staff unlock it by marking it paid. */
router.post("/museum/access/request", requireUser, async (req, res) => {
  const userId = (req as any).userId as string;
  if ((await museumAccess(userId)).active) return res.status(409).json({ error: "Your museum is already unlocked." });
  await openMuseumOrder(userId, "bank_transfer");
  res.json(await museumAccess(userId));
});

/** Card (UBL, or Stripe if set up): returns the payment page URL. */
router.post("/museum/access/pay", requireUser, async (req, res) => {
  const userId = (req as any).userId as string;
  if (!cardEnabled()) return res.status(503).json({ error: "Card payments are not available yet. Please request access instead." });
  if ((await museumAccess(userId)).active) return res.status(409).json({ error: "Your museum is already unlocked." });
  try {
    const order = await openMuseumOrder(userId, "card");
    const origin = (process.env.SITE_URL ?? "").replace(/\/$/, "") || `${req.protocol}://${req.get("host")}`;
    res.json({ url: await startCardPayment(order, origin) });
  } catch (err) {
    logger.error({ err }, "Museum card payment failed to start");
    res.status(502).json({ error: "Could not start card payment. Please try again." });
  }
});

/** Owned artworks + the frame bought with each (frozen at order time), so the museum hangs them framed. */
async function ownedWithFrames(userId: string) {
  const owned = await ownedArtworks(userId);
  if (!owned.length) return [];
  const lines = await db.select({ orderId: orderLineItemsTable.orderId, forArtworkId: orderLineItemsTable.forArtworkId, frameSpec: orderLineItemsTable.frameSpec })
    .from(orderLineItemsTable)
    .where(and(inArray(orderLineItemsTable.orderId, [...new Set(owned.map((a) => a.orderId))]), isNotNull(orderLineItemsTable.forArtworkId), isNotNull(orderLineItemsTable.frameSpec)));
  return owned.map((a) => ({ ...a, frameSpec: lines.find((l) => l.orderId === a.orderId && l.forArtworkId === a.id)?.frameSpec ?? null }));
}

router.get("/museum/me", requireUser, async (req, res) => {
  const userId = (req as any).userId as string;
  const [artworks, [layout], access] = await Promise.all([
    ownedWithFrames(userId),
    db.select().from(buyerMuseumLayoutsTable).where(eq(buyerMuseumLayoutsTable.accountId, userId)).limit(1),
    museumAccess(userId),
  ]);
  res.json({ artworks, layout: layout ?? null, access });
});

router.put("/museum/me", requireUser, async (req, res) => {
  const userId = (req as any).userId as string;
  if (!(await museumAccess(userId)).active) return res.status(402).json({ error: "Unlock your 3D museum to arrange it." });
  if (!userId.startsWith("u_")) return res.status(400).json({ error: "Please sign in again to save your museum." });
  const { museumCode, wallColor, slots } = req.body ?? {};
  const [museum] = await db.select().from(museumsTable).where(eq(museumsTable.code, String(museumCode))).limit(1);
  if (!museum) return res.status(400).json({ error: "Unknown museum." });
  if (wallColor != null && !/^#[0-9a-fA-F]{6}$/.test(String(wallColor))) return res.status(400).json({ error: "Invalid wall colour." });

  // Only artworks the buyer actually owns may be hung.
  const owned = new Set((await ownedArtworks(userId)).map((a) => a.id));
  const clean: Record<string, number> = {};
  if (slots && typeof slots === "object") {
    for (const [slot, id] of Object.entries(slots as Record<string, unknown>).slice(0, 80)) {
      if (/^[NESW]\d{1,2}$/.test(slot) && owned.has(Number(id))) clean[slot] = Number(id);
    }
  }
  const values = { accountId: userId, museumCode: museum.code, wallColor: wallColor ?? null, slots: clean, updatedAt: new Date() };
  await db.insert(buyerMuseumLayoutsTable).values(values)
    .onConflictDoUpdate({ target: buyerMuseumLayoutsTable.accountId, set: values });
  res.json({ ok: true, layout: values });
});

export default router;
