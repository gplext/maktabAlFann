/**
 * UBL Internet Payment Gateway (runs on Etisalat's EPG, REST/JSON).
 * Spec: "Etisalat Payment Gateway Integration Guide – Ecommerce Payment REST" (UBL, EPG-REST-Integration-V17.pdf).
 *
 * Flow:
 *  1. Registration  – our server registers the order (amount, currency, return URL) → TransactionID + PaymentPortal.
 *  2. Redirect      – the buyer's browser POSTs TransactionID to PaymentPortal (UBL's card page, 3-D Secure).
 *  3. Return        – UBL POSTs TransactionID back to our ReturnPath.
 *  4. Finalization  – our server asks UBL for the result. Only ResponseCode "0" means paid; the amount is checked too.
 *
 * Settings (env): UBL_EPG_URL, UBL_CUSTOMER, UBL_USERNAME, UBL_PASSWORD, optional UBL_STORE, UBL_TERMINAL,
 * UBL_TRANSACTION_HINT. Card checkout uses UBL when UBL_CUSTOMER and UBL_USERNAME are set.
 */
import { and, eq, notInArray } from "drizzle-orm";
import { db, ordersTable, paymentsTable, type Order } from "@workspace/db";
import { logger } from "./logger";

const DEMO_URL = "https://demo-ipg.ctdev.comtrust.ae:2443/";
const PENDING_CODES = new Set(["210", "058", "062", "118", "199", "999"]);

export const ublEnabled = () => Boolean(process.env.UBL_CUSTOMER && process.env.UBL_USERNAME && process.env.UBL_PASSWORD);
const epgUrl = () => process.env.UBL_EPG_URL || DEMO_URL;
const creds = () => ({ UserName: process.env.UBL_USERNAME!, Password: process.env.UBL_PASSWORD! });

async function epg(body: Record<string, unknown>): Promise<any> {
  const res = await fetch(epgUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error(`UBL gateway returned ${res.status} (not JSON)`); }
  if (!data?.Transaction) throw new Error(`UBL gateway returned ${res.status} without a Transaction`);
  return data.Transaction;
}

/** UBL's card page must be on the gateway's own domain; never redirect a buyer anywhere else. */
function trustedPortal(url: string): boolean {
  try {
    const portal = new URL(url);
    const gateway = new URL(epgUrl());
    const root = (h: string) => h.split(".").slice(-2).join(".");
    return portal.protocol === "https:" && (portal.host === gateway.host || root(portal.hostname) === root(gateway.hostname)
      || (process.env.UBL_PORTAL_HOSTS ?? "").split(",").map((s) => s.trim()).includes(portal.hostname));
  } catch { return false; }
}

/** Step 1: register the order with UBL. Returns the URL that sends the buyer to UBL's card page. */
export async function startUblPayment(order: Order, origin: string): Promise<string> {
  const amount = Number(order.totalAmount).toFixed(2);
  const ref = `MAF${order.id + 10000}${Date.now().toString(36).slice(-4).toUpperCase()}`.slice(0, 16); // OrderID: max 16
  const tx = await epg({
    Registration: {
      Customer: process.env.UBL_CUSTOMER,
      ...(process.env.UBL_STORE ? { Store: process.env.UBL_STORE } : {}),
      ...(process.env.UBL_TERMINAL ? { Terminal: process.env.UBL_TERMINAL } : {}),
      Channel: "Web",
      Amount: amount,
      Currency: order.currency,
      OrderID: ref,
      OrderName: `Order #${order.id + 10000}`.slice(0, 25),
      OrderInfo: "Maktaba Al-Fann artwork",
      TransactionHint: process.env.UBL_TRANSACTION_HINT || "CPT:Y;VCC:Y;",
      ReturnPath: `${origin}/api/payments/ubl/return`,
      ...creds(),
    },
  });
  if (String(tx.ResponseCode) !== "0" || !tx.TransactionID || !tx.PaymentPortal) {
    logger.error({ orderId: order.id, code: tx.ResponseCode, desc: tx.ResponseDescription }, "UBL registration refused");
    throw new Error("UBL registration refused");
  }
  if (!trustedPortal(String(tx.PaymentPortal))) throw new Error("UBL returned an unexpected payment page address");

  await db.insert(paymentsTable).values({
    orderId: order.id, provider: "ubl", providerRef: String(tx.TransactionID),
    amount: order.totalAmount, currency: order.currency, status: "pending",
  }).onConflictDoNothing();
  await db.update(ordersTable).set({ paymentMethod: "card", paymentStatus: "pending", updatedAt: new Date() })
    .where(and(eq(ordersTable.id, order.id), notInArray(ordersTable.paymentStatus, ["paid", "refunded"])));
  const q = new URLSearchParams({ t: String(tx.TransactionID), p: String(tx.PaymentPortal) });
  return `${origin}/api/payments/ubl/go?${q}`;
}

/** Step 2: a tiny page that POSTs the TransactionID to UBL's card page (as the guide requires). */
export function ublRedirectPage(transactionId: string, portal: string): string | null {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(transactionId) || !trustedPortal(portal)) return null;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Redirecting to UBL…</title></head>
<body style="font-family:sans-serif;text-align:center;padding:60px">
<p>Taking you to UBL's secure card page…</p>
<form id="f" method="post" action="${esc(portal)}"><input type="hidden" name="TransactionID" value="${esc(transactionId)}">
<noscript><button type="submit">Continue to payment</button></noscript></form>
<script>document.getElementById("f").submit()</script></body></html>`;
}

export type UblResult = { orderId: number | null; outcome: "paid" | "pending" | "failed" | "unknown" };

/** Steps 3–4: UBL sent the buyer back; ask UBL for the real result and record it. */
export async function finishUblPayment(
  transactionId: string,
  markPaid: (paymentId: number, orderId: number) => Promise<void>,
): Promise<UblResult> {
  const [payment] = await db.select().from(paymentsTable)
    .where(and(eq(paymentsTable.provider, "ubl"), eq(paymentsTable.providerRef, transactionId))).limit(1);
  if (!payment) { logger.warn({ transactionId }, "UBL return for unknown transaction"); return { orderId: null, outcome: "unknown" }; }
  if (payment.status === "paid") return { orderId: payment.orderId, outcome: "paid" };

  const tx = await epg({ Finalization: { Customer: process.env.UBL_CUSTOMER, TransactionID: transactionId, ...creds() } });
  const code = String(tx.ResponseCode ?? "");
  if (code === "0") {
    const got = Number(tx.Amount?.Value ?? tx.Amount);
    if (Number.isFinite(got) && Math.abs(got - Number(payment.amount)) > 0.01) {
      // Paid at UBL but not the amount we asked for: hold for staff instead of releasing the order.
      logger.error({ paymentId: payment.id, got, expected: payment.amount }, "UBL amount mismatch — not marking paid");
      await db.update(paymentsTable).set({ status: "failed" }).where(eq(paymentsTable.id, payment.id));
      return { orderId: payment.orderId, outcome: "failed" };
    }
    await markPaid(payment.id, payment.orderId);
    logger.info({ orderId: payment.orderId, approval: tx.ApprovalCode, card: tx.CardBrand }, "UBL card payment received");
    return { orderId: payment.orderId, outcome: "paid" };
  }
  if (PENDING_CODES.has(code)) {
    logger.warn({ paymentId: payment.id, code }, "UBL payment pending");
    return { orderId: payment.orderId, outcome: "pending" };
  }
  logger.info({ paymentId: payment.id, code, desc: tx.ResponseDescription }, "UBL payment not approved");
  await db.update(paymentsTable).set({ status: "failed" }).where(eq(paymentsTable.id, payment.id));
  await db.update(ordersTable).set({ paymentStatus: "unpaid", updatedAt: new Date() })
    .where(and(eq(ordersTable.id, payment.orderId), eq(ordersTable.paymentStatus, "pending")));
  return { orderId: payment.orderId, outcome: "failed" };
}
