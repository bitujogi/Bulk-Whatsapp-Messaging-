import { Router } from "express";
import { db } from "@workspace/db";
import { contactsTable, campaignsTable, messageLogsTable, whatsappAccountsTable } from "@workspace/db";
import { eq, and, count, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

router.get("/stats", async (req, res) => {
  try {
    const userId = (req.session as any).userId;

    const [totalContacts, totalCampaigns, sentMessages, failedMessages, pendingMessages, whatsappAccounts, campaigns] = await Promise.all([
      db.select({ count: count() }).from(contactsTable).where(eq(contactsTable.user_id, userId)),
      db.select({ count: count() }).from(campaignsTable).where(eq(campaignsTable.user_id, userId)),
      db.select({ count: count() }).from(messageLogsTable).where(and(eq(messageLogsTable.user_id, userId), eq(messageLogsTable.status, "sent"))),
      db.select({ count: count() }).from(messageLogsTable).where(and(eq(messageLogsTable.user_id, userId), eq(messageLogsTable.status, "failed"))),
      db.select({ count: count() }).from(messageLogsTable).where(and(eq(messageLogsTable.user_id, userId), eq(messageLogsTable.status, "pending"))),
      db.select().from(whatsappAccountsTable).where(and(eq(whatsappAccountsTable.user_id, userId), eq(whatsappAccountsTable.status, "connected"))),
      db.select().from(campaignsTable).where(eq(campaignsTable.user_id, userId)).limit(5),
    ]);

    const messagesPerDay = await db.execute(sql`
      SELECT 
        DATE(created_at) as date,
        COUNT(CASE WHEN status = 'sent' THEN 1 END) as count,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
      FROM message_logs
      WHERE user_id = ${userId} AND created_at >= NOW() - INTERVAL '7 days'
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `);

    const messages_per_day = (messagesPerDay.rows as any[]).map(row => ({
      date: String(row.date),
      count: Number(row.count),
      failed: Number(row.failed),
    }));

    const campaign_performance = campaigns.map(c => ({
      campaign_name: c.campaign_name,
      sent: c.sent_count,
      failed: c.failed_count,
      total: c.total_contacts,
    }));

    res.json({
      total_contacts: Number(totalContacts[0].count),
      total_campaigns: Number(totalCampaigns[0].count),
      total_messages_sent: Number(sentMessages[0].count),
      failed_messages: Number(failedMessages[0].count),
      pending_messages: Number(pendingMessages[0].count),
      whatsapp_connected: whatsappAccounts.length > 0,
      messages_per_day,
      campaign_performance,
    });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
