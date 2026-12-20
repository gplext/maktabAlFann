import { Router, type IRouter } from "express";
import { getUserId, getIdentity } from "../lib/auth";
import { db, enquiriesTable, usersTable } from "@workspace/db";
import { eq, and, or, inArray } from "drizzle-orm";
import { rateLimit } from "../lib/rateLimit";
import { parseIdentifier } from "./auth";
import { requireAdminSession } from "./admin-auth";

const router: IRouter = Router();


async function requireCollectorAuth(req: any, res: any, next: any) {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  req.userId = userId;
  next();
}

async function provisionUser(userId: string) {
  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.userId, userId))
    .limit(1);

  if (existing.length > 0) return existing[0];

  const { email, firstName, lastName } = await getIdentity(userId);

  const [created] = await db
    .insert(usersTable)
    .values({ userId: userId, email, firstName, lastName, role: "collector" })
    .returning();

  return created;
}

const guestLimit = rateLimit({ name: "enquiries-guest", limit: 10, windowMs: 60 * 60_000 });
const validSession = (v: unknown) => typeof v === "string" && /^[A-Za-z0-9_-]{8,100}$/.test(v);
const cleanItems = (items: unknown) => (Array.isArray(items) ? items : []).slice(0, 20).map((i: any) => ({
  artworkId: Number(i?.artworkId) || 0,
  ...(Number(i?.shopItemId) > 0 ? { shopItemId: Number(i.shopItemId) } : {}),
  title: String(i?.title ?? "").slice(0, 200),
  artistName: String(i?.artistName ?? "").slice(0, 200),
  imageUrl: String(i?.imageUrl ?? "").slice(0, 500),
  // The frame chosen for this artwork (shown in Admin → Enquiries).
  ...(Number(i?.frame?.shopItemId) > 0 ? { frame: {
    shopItemId: Number(i.frame.shopItemId), name: String(i.frame.name ?? "").slice(0, 200),
    ...(Number(i.frame.price) >= 0 ? { price: Number(i.frame.price) } : {}),
  } } : {}),
}));

/** Same set of pieces, whatever the order. */
const itemsKey = (items: any[]) => items.map((i) => (Number(i?.shopItemId) > 0 ? `s${i.shopItemId}` : `a${i?.artworkId}`) + (i?.frame?.shopItemId ? `f${i.frame.shopItemId}` : "")).sort().join(",");

/**
 * An enquiry this buyer already sent about the same pieces that is still open (pending or
 * contacted). Sending the same enquiry again returns that one instead of making a copy.
 */
async function openDuplicate(who: ReturnType<typeof eq>, items: any[]) {
  const key = itemsKey(items);
  const open = await db.select().from(enquiriesTable)
    .where(and(who, inArray(enquiriesTable.status, ["pending", "contacted"])));
  return open.find((e) => itemsKey((e.items as any[]) ?? []) === key);
}

/**
 * Guests (not signed in) can send an enquiry with their name and phone or email. It is kept
 * under this browser's session (userId "guest:<sessionId>") and is shown to them only after
 * they sign in on the same browser, when it moves to their account (see /enquiries/me).
 */
router.post("/enquiries", async (req, res, next) => {
  if (getUserId(req)) return next();
  guestLimit(req, res, async () => {
    const { items, message, sessionId, contactName, contact } = req.body ?? {};
    const list = cleanItems(items);
    if (list.length === 0) return res.status(400).json({ error: "No items provided" });
    if (!validSession(sessionId)) return res.status(400).json({ error: "Please reload the page and try again." });
    const name = String(contactName ?? "").trim().slice(0, 100);
    const id = parseIdentifier(contact);
    if (!name) return res.status(400).json({ error: "Please enter your name." });
    if (!id) return res.status(400).json({ error: "Please enter a valid phone number or email." });
    const dup = await openDuplicate(or(eq(enquiriesTable.userId, `guest:${sessionId}`), eq(enquiriesTable.userEmail, id.value))!, list);
    if (dup) return res.status(200).json({ ...dup, duplicate: true });
    const [enquiry] = await db.insert(enquiriesTable).values({
      userId: `guest:${sessionId}`, userEmail: id.value, userName: name,
      items: list, message: String(message ?? "").slice(0, 2000), status: "pending",
    }).returning();
    return res.status(201).json(enquiry);
  });
});

router.post("/enquiries", requireCollectorAuth, async (req, res) => {
  const { userId } = req as any;
  const { message } = req.body;
  const items = cleanItems(req.body?.items);

  if (items.length === 0)
    return res.status(400).json({ error: "No items provided" });

  const dup = await openDuplicate(eq(enquiriesTable.userId, userId), items);
  if (dup) return res.status(200).json({ ...dup, duplicate: true });

  const user = await provisionUser(userId);

  const [enquiry] = await db
    .insert(enquiriesTable)
    .values({
      userId: userId,
      userEmail: user.email,
      userName: `${user.firstName} ${user.lastName}`.trim() || user.email,
      items,
      message: message ?? "",
      status: "pending",
    })
    .returning();

  return res.status(201).json(enquiry);
});

router.get("/enquiries", requireAdminSession, async (_req, res) => {
  const enquiries = await db
    .select()
    .from(enquiriesTable)
    .orderBy(enquiriesTable.createdAt);
  return res.json(enquiries.reverse());
});

router.patch("/enquiries/:id/status", requireAdminSession, async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body;
  if (!["pending", "contacted", "completed"].includes(status))
    return res.status(400).json({ error: "Invalid status" });

  const [updated] = await db
    .update(enquiriesTable)
    .set({ status })
    .where(eq(enquiriesTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.get("/enquiries/me", requireCollectorAuth, async (req, res) => {
  const { userId } = req as any;
  // Enquiries sent as a guest on this browser move to the account that signs in here.
  const sessionId = req.query.sessionId;
  if (validSession(sessionId)) {
    await db.update(enquiriesTable).set({ userId })
      .where(and(eq(enquiriesTable.userId, `guest:${sessionId}`)));
  }
  const enquiries = await db
    .select()
    .from(enquiriesTable)
    .where(eq(enquiriesTable.userId, userId))
    .orderBy(enquiriesTable.createdAt);
  return res.json(enquiries.reverse());
});

router.get("/users/me", requireCollectorAuth, async (req, res) => {
  const { userId } = req as any;
  const user = await provisionUser(userId);
  return res.json(user);
});

export default router;
