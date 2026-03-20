import { Router } from "express";
import { db } from "@workspace/db";
import { contactsTable } from "@workspace/db";
import { eq, and, ilike, count } from "drizzle-orm";

const router = Router();

/**
 * GET ALL CONTACTS
 */
router.get("/", async (req, res) => {
  try {
const userId = (req.session as any).userId;
    const search = req.query.search as string | undefined;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    let query = db
      .select()
      .from(contactsTable)
      .where(eq(contactsTable.user_id, userId));

    let countQuery = db
      .select({ count: count() })
      .from(contactsTable)
      .where(eq(contactsTable.user_id, userId));

    if (search) {
      const cond = and(
        eq(contactsTable.user_id, userId),
        ilike(contactsTable.name, `%${search}%`)
      );

      query = db.select().from(contactsTable).where(cond) as any;
      countQuery = db.select({ count: count() }).from(contactsTable).where(cond) as any;
    }

    const [contacts, totalResult] = await Promise.all([
      (query as any).limit(limit).offset(offset),
      countQuery,
    ]);

    res.json({
      contacts,
      total: Number(totalResult[0].count),
      page,
      limit,
    });

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

/**
 * CREATE CONTACT
 */
router.post("/", async (req, res) => {

  try {
const userId = (req.session as any).userId;
    const { name, phone, tags } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        error: "Validation error",
        message: "name and phone are required",
      });
    }

    const [contact] = await db
      .insert(contactsTable)
      .values({
        user_id: userId,
        name,
        phone,
        tags: tags || null,
      })
      .returning();

    res.status(201).json(contact);

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

/**
 * IMPORT CONTACTS (CSV)
 */
router.post("/import", async (req, res) => {
  try {
const userId = (req.session as any).userId;
    const { csv_data } = req.body;

    if (!csv_data) {
      return res.status(400).json({
        error: "Validation error",
        message: "csv_data is required",
      });
    }

    const lines = csv_data.trim().split("\n");
    const errors: string[] = [];
    let imported = 0;
    let failed = 0;

    const startIdx = lines[0].toLowerCase().includes("name") ? 1 : 0;

    for (let i = startIdx; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const parts = line.split(",");
      if (parts.length < 2) {
        errors.push(`Row ${i + 1}: invalid format`);
        failed++;
        continue;
      }

      const name = parts[0].trim();
      const phone = parts[1].trim();

      if (!name || !phone) {
        errors.push(`Row ${i + 1}: name and phone are required`);
        failed++;
        continue;
      }

      try {
        await db.insert(contactsTable)
          .values({ user_id: userId, name, phone })
          .onConflictDoNothing();

        imported++;
      } catch {
        errors.push(`Row ${i + 1}: failed to insert`);
        failed++;
      }
    }

    res.json({ imported, failed, errors });

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

/**
 * GET SINGLE CONTACT
 */
router.get("/:id", async (req, res) => {

  try {
const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);

    const [contact] = await db
      .select()
      .from(contactsTable)
      .where(
        and(
          eq(contactsTable.id, id),
          eq(contactsTable.user_id, userId)
        )
      );

    if (!contact) {
      return res.status(404).json({
        error: "Not found",
        message: "Contact not found",
      });
    }

    res.json(contact);

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

/**
 * UPDATE CONTACT
 */
router.put("/:id", async (req, res) => {

  try {
const userId = (req.session as any).userId;

    const id = parseInt(req.params.id);

    const { name, phone, tags } = req.body;

    const [contact] = await db
      .update(contactsTable)
      .set({
        name,
        phone,
        tags: tags || null,
      })
      .where(
        and(
          eq(contactsTable.id, id),
          eq(contactsTable.user_id, userId)
        )
      )
      .returning();

    if (!contact) {
      return res.status(404).json({
        error: "Not found",
        message: "Contact not found",
      });
    }

    res.json(contact);

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

/**
 * DELETE CONTACT
 */
router.delete("/:id", async (req, res) => {
  try {
const userId = (req.session as any).userId;

    const id = parseInt(req.params.id);

    await db
      .delete(contactsTable)
      .where(
        and(
          eq(contactsTable.id, id),
          eq(contactsTable.user_id, userId)
        )
      );

    res.json({
      success: true,
      message: "Contact deleted",
    });

  } catch (err: any) {
    res.status(500).json({
      error: "Server error",
      message: err.message,
    });
  }
});

export default router;
