import { pgTable, serial, integer, varchar, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const whatsappAccountsTable = pgTable("whatsapp_accounts", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  session_name: varchar("session_name", { length: 255 }).notNull(),
  phone_number: varchar("phone_number", { length: 50 }),
  status: varchar("status", { length: 50 }).notNull().default("disconnected"),
  created_at: timestamp("created_at").defaultNow().notNull(),
});

export const insertWhatsappAccountSchema = createInsertSchema(whatsappAccountsTable).omit({ id: true, created_at: true });
export type InsertWhatsappAccount = z.infer<typeof insertWhatsappAccountSchema>;
export type WhatsappAccount = typeof whatsappAccountsTable.$inferSelect;
