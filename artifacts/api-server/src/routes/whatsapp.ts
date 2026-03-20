import { Router } from "express";
import { db } from "@workspace/db";
import { whatsappAccountsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

const WA_SERVICE_URL = process.env.WHATSAPP_SERVICE_URL || "http://localhost:3001";

async function callWaService(path: string, method = "GET", body?: any) {
  const url = `${WA_SERVICE_URL}${path}`;
  const opts: RequestInit = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`WhatsApp service error ${res.status}: ${text}`);
  }
  return res.json();
}

async function isServiceAvailable(): Promise<boolean> {
  try {
    await fetch(`${WA_SERVICE_URL}/health`, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

router.get("/accounts", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const accounts = await db.select().from(whatsappAccountsTable).where(eq(whatsappAccountsTable.user_id, userId));
    res.json(accounts);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/accounts", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const { session_name } = req.body;
    if (!session_name) {
      return res.status(400).json({ error: "Validation error", message: "session_name is required" });
    }
    const [account] = await db.insert(whatsappAccountsTable).values({
      user_id: userId,
      session_name,
      status: "disconnected",
    }).returning();
    res.status(201).json(account);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/accounts/:id/qr", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const [account] = await db.select().from(whatsappAccountsTable).where(and(eq(whatsappAccountsTable.id, id), eq(whatsappAccountsTable.user_id, userId)));
    if (!account) return res.status(404).json({ error: "Not found", message: "Account not found" });

    const available = await isServiceAvailable();
    if (!available) {
      return res.status(503).json({ 
        error: "Service unavailable", 
        message: "WhatsApp service is starting up. Please wait a moment and try again." 
      });
    }

    await db.update(whatsappAccountsTable).set({ status: "connecting" }).where(eq(whatsappAccountsTable.id, id));

    const sessionId = `user_${userId}_account_${id}`;
    const data = await callWaService(`/qr/${sessionId}`);

    // Map service status to our DB status
    let dbStatus = "connecting";
    if (data.status === "connected") {
      dbStatus = "connected";
      if (data.phone) {
        await db.update(whatsappAccountsTable).set({ status: "connected", phone_number: data.phone }).where(eq(whatsappAccountsTable.id, id));
      }
    } else if (data.status === "error") {
      dbStatus = "error";
      await db.update(whatsappAccountsTable).set({ status: "error" }).where(eq(whatsappAccountsTable.id, id));
    }

    res.json({ 
      qr_code: data.qr_code || "", 
      status: data.status === "waiting_qr" ? "waiting" : data.status === "connected" ? "connected" : "waiting"
    });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/accounts/:id/status", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const [account] = await db.select().from(whatsappAccountsTable).where(and(eq(whatsappAccountsTable.id, id), eq(whatsappAccountsTable.user_id, userId)));
    if (!account) return res.status(404).json({ error: "Not found", message: "Account not found" });

    // Check live status from service if account is not disconnected
    if (account.status !== "disconnected") {
      try {
        const sessionId = `user_${userId}_account_${id}`;
        const data = await callWaService(`/status/${sessionId}`);
        let dbStatus = account.status;
        if (data.status === "connected") {
          dbStatus = "connected";
          await db.update(whatsappAccountsTable).set({ status: "connected", phone_number: data.phone || account.phone_number }).where(eq(whatsappAccountsTable.id, id));
        } else if (data.status === "disconnected") {
          dbStatus = "disconnected";
          await db.update(whatsappAccountsTable).set({ status: "disconnected", phone_number: null }).where(eq(whatsappAccountsTable.id, id));
        }
        const [updated] = await db.select().from(whatsappAccountsTable).where(eq(whatsappAccountsTable.id, id));
        return res.json(updated);
      } catch {
        // Service not available, return DB state
      }
    }

    res.json(account);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/accounts/:id/disconnect", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);

    const sessionId = `user_${userId}_account_${id}`;
    try {
      await callWaService(`/disconnect/${sessionId}`, "POST");
    } catch {
      // Service may not be running, that's fine
    }

    await db.update(whatsappAccountsTable).set({ status: "disconnected", phone_number: null }).where(and(eq(whatsappAccountsTable.id, id), eq(whatsappAccountsTable.user_id, userId)));
    res.json({ message: "WhatsApp disconnected", success: true });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});


router.delete("/accounts/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Optional: disconnect session from WA service
    const sessionId = `user_${userId}_account_${id}`;
    try {
      await callWaService(`/disconnect/${sessionId}`, "POST");
    } catch {
      // ignore if service not running
    }

    const result = await db
      .delete(whatsappAccountsTable)
      .where(
        and(
          eq(whatsappAccountsTable.id, id),
          eq(whatsappAccountsTable.user_id, userId)
        )
      )
      .returning();

    if (!result.length) {
      return res.status(403).json({
        error: "Forbidden",
        message: "You can only delete your own account",
      });
    }

    res.json({
      success: true,
      message: "WhatsApp account deleted",
    });

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

// Internal endpoint used by campaigns for actual message sending via WhatsApp service
router.post("/send-message", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const { account_id, phone, message } = req.body;

    const [account] = await db.select().from(whatsappAccountsTable).where(and(eq(whatsappAccountsTable.id, account_id), eq(whatsappAccountsTable.user_id, userId)));
    if (!account) return res.status(404).json({ error: "Account not found" });
    if (account.status !== "connected") return res.status(400).json({ error: "Account not connected" });

    const sessionId = `user_${userId}_account_${account_id}`;
    const data = await callWaService("/send-message", "POST", { sessionId, phone, message });
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
