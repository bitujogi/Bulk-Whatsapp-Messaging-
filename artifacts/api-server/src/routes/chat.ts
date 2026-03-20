import { Router } from "express";
import { db } from "@workspace/db";
import { chatMessagesTable, contactsTable, whatsappAccountsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

const WA_SERVICE_URL = process.env.WHATSAPP_SERVICE_URL || "http://localhost:3001";

async function sendViaWhatsApp(sessionId: string, phone: string, message: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${WA_SERVICE_URL}/send-message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, phone, message }),
      signal: AbortSignal.timeout(15000),
    });
    const data: any = await res.json();
    if (!res.ok) return { success: false, error: data.error || `HTTP ${res.status}` };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ─── Internal webhook (called by WhatsApp service when message arrives) ───────
// No auth required — only accessible internally from the WA service
router.post("/incoming", async (req, res) => {
  try {
    const { sessionId, from, message, timestamp } = req.body;
    if (!sessionId || !from || !message) {
      return res.status(400).json({ error: "sessionId, from, and message are required" });
    }

    // Parse sessionId → user_1_account_2
    const match = sessionId.match(/^user_(\d+)_account_(\d+)$/);
    if (!match) return res.status(400).json({ error: "Invalid sessionId format" });

    const userId = parseInt(match[1]);
    const accountId = parseInt(match[2]);

    // Normalize phone (strip @c.us / @g.us suffix)
    const phone = from.replace(/@c\.us$/, "").replace(/@g\.us$/, "");

    await db.insert(chatMessagesTable).values({
      user_id: userId,
      phone,
      message,
      direction: "inbound",
      is_read: false,
      created_at: timestamp ? new Date(timestamp) : new Date(),
    });

    res.json({ success: true });
  } catch (err: any) {
    console.error("[chat/incoming] error:", err.message);
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.use(requireAuth);

router.get("/conversations", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const messages = await db.select().from(chatMessagesTable)
      .where(eq(chatMessagesTable.user_id, userId))
      .orderBy(desc(chatMessagesTable.created_at));
    
    const conversationMap = new Map<string, any>();
    for (const msg of messages) {
      if (!conversationMap.has(msg.phone)) {
        conversationMap.set(msg.phone, {
          phone: msg.phone,
          last_message: msg.message,
          last_message_at: msg.created_at,
          unread_count: msg.direction === "inbound" && !msg.is_read ? 1 : 0,
          contact_name: null,
        });
      } else if (msg.direction === "inbound" && !msg.is_read) {
        conversationMap.get(msg.phone).unread_count++;
      }
    }

    const conversations = Array.from(conversationMap.values());
    const contacts = await db.select().from(contactsTable).where(eq(contactsTable.user_id, userId));
    const contactMap = new Map(contacts.map(c => [c.phone, c.name]));
    for (const conv of conversations) {
      conv.contact_name = contactMap.get(conv.phone) || null;
    }

    res.json(conversations);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/conversations/:phone", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const phone = req.params.phone;
    const limit = parseInt(req.query.limit as string) || 50;
    
    const messages = await db.select().from(chatMessagesTable)
      .where(and(eq(chatMessagesTable.user_id, userId), eq(chatMessagesTable.phone, phone)))
      .orderBy(chatMessagesTable.created_at)
      .limit(limit);
    
    // Mark inbound messages as read
    await db.update(chatMessagesTable).set({ is_read: true })
      .where(and(
        eq(chatMessagesTable.user_id, userId),
        eq(chatMessagesTable.phone, phone),
        eq(chatMessagesTable.direction, "inbound")
      ));
    
    res.json(messages);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/send", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const { phone, message, whatsapp_account_id } = req.body;
    if (!phone || !message || !whatsapp_account_id) {
      return res.status(400).json({ error: "Validation error", message: "phone, message, and whatsapp_account_id are required" });
    }

    // Verify the WhatsApp account belongs to this user and is connected
    const [account] = await db.select().from(whatsappAccountsTable).where(
      and(eq(whatsappAccountsTable.id, whatsapp_account_id), eq(whatsappAccountsTable.user_id, userId))
    );
    if (!account) return res.status(404).json({ error: "WhatsApp account not found" });
    if (account.status !== "connected") {
      return res.status(400).json({ error: "WhatsApp account not connected", message: `Account '${account.session_name}' is not connected. Please scan the QR code first.` });
    }

    // Send via WhatsApp service
    const sessionId = `user_${userId}_account_${whatsapp_account_id}`;
    const result = await sendViaWhatsApp(sessionId, phone, message);

    if (!result.success) {
      return res.status(500).json({ error: "Failed to send message", message: result.error });
    }

    // Save to DB
    const [msg] = await db.insert(chatMessagesTable).values({
      user_id: userId,
      phone,
      message,
      direction: "outbound",
      is_read: true,
    }).returning();

    res.json(msg);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
