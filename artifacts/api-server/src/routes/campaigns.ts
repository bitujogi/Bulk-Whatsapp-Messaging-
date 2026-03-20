import { Router } from "express";
import { db } from "@workspace/db";
import {
  campaignsTable,
  campaignContactsTable,
  contactsTable,
  templatesTable,
  templateButtonsTable,
  messageLogsTable,
  whatsappAccountsTable,
} from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

const WA_SERVICE_URL =
  process.env.WHATSAPP_SERVICE_URL || "http://127.0.0.1:3001";

/**
 * SEND MESSAGE VIA WHATSAPP SERVICE
 */
async function sendViaWhatsApp(
  sessionId: string,
  phone: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${WA_SERVICE_URL}/send-message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sessionId, phone, message }),
    });

    const data: any = await res.json();

    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data?.error || `HTTP ${res.status}`,
      };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * GET FULL CAMPAIGN DATA (WITH TEMPLATE)
 */
async function getCampaignFull(userId: number, campaignId: number) {
  const [campaign] = await db
    .select()
    .from(campaignsTable)
    .where(
      and(
        eq(campaignsTable.id, campaignId),
        eq(campaignsTable.user_id, userId)
      )
    );

  if (!campaign) return null;

  let template = null;

  if (campaign.template_id) {
    const [t] = await db
      .select()
      .from(templatesTable)
      .where(eq(templatesTable.id, campaign.template_id));

    if (t) {
      const buttons = await db
        .select()
        .from(templateButtonsTable)
        .where(eq(templateButtonsTable.template_id, t.id));

      template = { ...t, buttons };
    }
  }

  return { ...campaign, template };
}

/**
 * GET ALL CAMPAIGNS
 */
router.get("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId;

    const campaigns = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.user_id, userId))
      .orderBy(campaignsTable.created_at);

    const full = await Promise.all(
      campaigns.map(async (c) => {
        return await getCampaignFull(userId, c.id);
      })
    );

    res.json(full);
  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

/**
 * CREATE CAMPAIGN
 */
router.post("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId;

    const {
      campaign_name,
      template_id,
      contact_ids,
      schedule_time,
      whatsapp_account_id,
    } = req.body;

    if (
      !campaign_name ||
      !template_id ||
      !Array.isArray(contact_ids) ||
      !whatsapp_account_id
    ) {
      return res.status(400).json({
        error: "Validation error",
      });
    }

    const [campaign] = await db
      .insert(campaignsTable)
      .values({
        user_id: userId,
        campaign_name,
        template_id,
        whatsapp_account_id,
        status: "draft",
        schedule_time: schedule_time
          ? new Date(schedule_time)
          : null,
        total_contacts: contact_ids.length,
        sent_count: 0,
        failed_count: 0,
      })
      .returning();

    if (contact_ids.length) {
      await db.insert(campaignContactsTable).values(
        contact_ids.map((cid: number) => ({
          campaign_id: campaign.id,
          contact_id: cid,
          status: "pending",
        }))
      );
    }

    const result = await getCampaignFull(userId, campaign.id);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

/**
 * GET SINGLE CAMPAIGN
 */
router.get("/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = Number(req.params.id);

    const result = await getCampaignFull(userId, id);

    if (!result) {
      return res.status(404).json({
        error: "Not found",
      });
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      error: err.message,
    });
  }
});

/**
 * DELETE CAMPAIGN
 */
router.delete("/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = Number(req.params.id);

    await db
      .delete(campaignsTable)
      .where(
        and(
          eq(campaignsTable.id, id),
          eq(campaignsTable.user_id, userId)
        )
      );

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({
      error: err.message,
    });
  }
});

/**
 * START CAMPAIGN
 */
router.post("/:id/start", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = Number(req.params.id);

    const campaign = await getCampaignFull(userId, id);
    if (!campaign) return res.status(404).json({ error: "Not found" });

    const [wa] = await db
      .select()
      .from(whatsappAccountsTable)
      .where(
        and(
          eq(whatsappAccountsTable.id, campaign.whatsapp_account_id!),
          eq(whatsappAccountsTable.user_id, userId)
        )
      );

    if (!wa || wa.status !== "connected") {
      return res.status(400).json({ error: "WhatsApp not connected" });
    }

    const sessionId = `user_${userId}_account_${wa.id}`;

    await db
      .update(campaignsTable)
      .set({ status: "running" })
      .where(eq(campaignsTable.id, id));

    res.json({ success: true });

    setImmediate(async () => {
      try {
        const cc = await db
          .select()
          .from(campaignContactsTable)
          .where(eq(campaignContactsTable.campaign_id, id));

        const ids = cc.map((c) => c.contact_id);

        const contacts = await db
          .select()
          .from(contactsTable)
          .where(inArray(contactsTable.id, ids));

        let sent = 0;
        let failed = 0;

        for (const c of contacts) {
          let msg = campaign.template?.message || "";

          msg = msg
            .replace(/\{name\}/gi, c.name || "")
            .replace(/\{phone\}/gi, c.phone || "")
            .replace(/\{company\}/gi, c.tags || "");

          if (campaign.template?.buttons?.length) {
            const links = campaign.template.buttons
              .map((b: any) => `${b.button_text}: ${b.button_url}`)
              .join("\n");

            msg += `\n\n${links}`;
          }

          const r = await sendViaWhatsApp(sessionId, c.phone, msg);

          if (r.success) {
            sent++;

            await db.insert(messageLogsTable).values({
              user_id: userId,
              campaign_id: id,
              phone: c.phone,
              message: msg,
              status: "sent",
              sent_at: new Date(),
            });
          } else {
            failed++;

            await db.insert(messageLogsTable).values({
              user_id: userId,
              campaign_id: id,
              phone: c.phone,
              message: msg,
              status: "failed",
              error_message: r.error,
            });
          }

          await new Promise((r) => setTimeout(r, 1500));
        }

        await db.update(campaignsTable)
          .set({
            status: "completed",
            sent_count: sent,
            failed_count: failed,
          })
          .where(eq(campaignsTable.id, id));

      } catch (err) {
        console.error("❌ Campaign error:", err);

        await db.update(campaignsTable)
          .set({ status: "failed" })
          .where(eq(campaignsTable.id, id));
      }
    });

  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
/**
 * GET CAMPAIGN LOGS
 */
router.get("/:id/logs", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = Number(req.params.id);

    const logs = await db
      .select()
      .from(messageLogsTable)
      .where(
        and(
          eq(messageLogsTable.user_id, userId),
          eq(messageLogsTable.campaign_id, id)
        )
      );

    res.json(logs);
  } catch (err: any) {
    res.status(500).json({
      error: err.message,
    });
  }
});

export default router;
