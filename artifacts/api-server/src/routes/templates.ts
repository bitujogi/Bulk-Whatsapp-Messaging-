import { Router } from "express";
import { db } from "@workspace/db";
import { templatesTable, templateButtonsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

async function getTemplateWithButtons(userId: number, templateId: number) {
  const [template] = await db.select().from(templatesTable).where(and(eq(templatesTable.id, templateId), eq(templatesTable.user_id, userId)));
  if (!template) return null;
  const buttons = await db.select().from(templateButtonsTable).where(eq(templateButtonsTable.template_id, templateId));
  return { ...template, buttons };
}

router.get("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const templates = await db.select().from(templatesTable).where(eq(templatesTable.user_id, userId));
    const withButtons = await Promise.all(
      templates.map(async (t) => {
        const buttons = await db.select().from(templateButtonsTable).where(eq(templateButtonsTable.template_id, t.id));
        return { ...t, buttons };
      })
    );
    res.json(withButtons);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const { name, message, buttons = [] } = req.body;
    if (!name || !message) {
      return res.status(400).json({ error: "Validation error", message: "name and message are required" });
    }
    const [template] = await db.insert(templatesTable).values({ user_id: userId, name, message }).returning();
    if (buttons.length > 0) {
      await db.insert(templateButtonsTable).values(
        buttons.map((b: any) => ({ template_id: template.id, button_text: b.button_text, button_url: b.button_url || null, button_type: b.button_type || "quick_reply" }))
      );
    }
    const result = await getTemplateWithButtons(userId, template.id);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const result = await getTemplateWithButtons(userId, id);
    if (!result) return res.status(404).json({ error: "Not found", message: "Template not found" });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const { name, message, buttons = [] } = req.body;
    const [template] = await db.update(templatesTable).set({ name, message }).where(and(eq(templatesTable.id, id), eq(templatesTable.user_id, userId))).returning();
    if (!template) return res.status(404).json({ error: "Not found", message: "Template not found" });
    await db.delete(templateButtonsTable).where(eq(templateButtonsTable.template_id, id));
    if (buttons.length > 0) {
      await db.insert(templateButtonsTable).values(
        buttons.map((b: any) => ({ template_id: id, button_text: b.button_text, button_url: b.button_url || null, button_type: b.button_type || "quick_reply" }))
      );
    }
    const result = await getTemplateWithButtons(userId, id);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const id = parseInt(req.params.id);

    const result = await db
      .delete(templatesTable)
      .where(
        and(
          eq(templatesTable.id, id),
          eq(templatesTable.user_id, userId)
        )
      )
      .returning();

    if (!result || result.length === 0) {
      return res.status(403).json({
        error: "Forbidden",
        message: "You can only delete your own template",
      });
    }

    res.json({
      success: true,
      message: "Template deleted successfully",
    });

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});
export default router;
