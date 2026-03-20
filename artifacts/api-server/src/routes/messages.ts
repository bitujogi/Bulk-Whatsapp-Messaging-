import { Router } from "express";
import { db } from "@workspace/db";
import { messageLogsTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

router.get("/logs", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const status = req.query.status as string | undefined;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    let condition: any = eq(messageLogsTable.user_id, userId);
    if (status && ["sent", "failed", "pending"].includes(status)) {
      condition = and(eq(messageLogsTable.user_id, userId), eq(messageLogsTable.status, status));
    }

    const [logs, totalResult] = await Promise.all([
      db.select().from(messageLogsTable).where(condition).limit(limit).offset(offset).orderBy(messageLogsTable.created_at),
      db.select({ count: count() }).from(messageLogsTable).where(condition),
    ]);

    res.json({ logs, total: Number(totalResult[0].count), page, limit });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
