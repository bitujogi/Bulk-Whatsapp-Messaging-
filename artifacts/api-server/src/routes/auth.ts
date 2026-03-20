import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

const router = Router();

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, company_name, phone } = req.body;
    if (!name || !email || !password || !company_name) {
      return res.status(400).json({ error: "Missing required fields", message: "name, email, password, company_name are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Validation error", message: "Password must be at least 6 characters" });
    }
    const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existing.length > 0) {
      return res.status(400).json({ error: "Email already registered", message: "An account with this email already exists" });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(usersTable).values({ name, email, password_hash, company_name, phone: phone || null, role: "user" }).returning();
    (req.session as any).userId = user.id;
    const { password_hash: _, ...safeUser } = user;
    res.status(201).json({ user: safeUser, message: "Account created successfully" });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Missing credentials", message: "Email and password are required" });
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials", message: "Email or password is incorrect" });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials", message: "Email or password is incorrect" });
    }
    (req.session as any).userId = user.id;
    const { password_hash: _, ...safeUser } = user;
    res.json({ user: safeUser, message: "Login successful" });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logged out successfully", success: true });
  });
});

router.get("/me", async (req, res) => {
  const userId = (req.session as any).userId;
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
  }
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) {
      return res.status(401).json({ error: "Unauthorized", message: "User not found" });
    }
    const { password_hash: _, ...safeUser } = user;
    res.json(safeUser);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
