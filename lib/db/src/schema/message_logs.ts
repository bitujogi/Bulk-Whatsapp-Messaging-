import { pgTable, serial, integer, varchar, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const messageLogsTable = pgTable("message_logs", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  campaign_id: integer("campaign_id"),
  phone: varchar("phone", { length: 50 }).notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  error_message: text("error_message"),
  sent_at: timestamp("sent_at"),
  created_at: timestamp("created_at").defaultNow().notNull(),
});

export const insertMessageLogSchema = createInsertSchema(messageLogsTable).omit({ id: true, created_at: true });
export type InsertMessageLog = z.infer<typeof insertMessageLogSchema>;
export type MessageLog = typeof messageLogsTable.$inferSelect;
