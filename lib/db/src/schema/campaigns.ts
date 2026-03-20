import { pgTable, serial, integer, varchar, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { templatesTable } from "./templates";

export const campaignsTable = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  campaign_name: varchar("campaign_name", { length: 255 }).notNull(),
  template_id: integer("template_id").notNull().references(() => templatesTable.id),
  whatsapp_account_id: integer("whatsapp_account_id"),
  status: varchar("status", { length: 50 }).notNull().default("draft"),
  schedule_time: timestamp("schedule_time"),
  total_contacts: integer("total_contacts").notNull().default(0),
  sent_count: integer("sent_count").notNull().default(0),
  failed_count: integer("failed_count").notNull().default(0),
  created_at: timestamp("created_at").defaultNow().notNull(),
});

export const campaignContactsTable = pgTable("campaign_contacts", {
  id: serial("id").primaryKey(),
  campaign_id: integer("campaign_id").notNull().references(() => campaignsTable.id, { onDelete: "cascade" }),
  contact_id: integer("contact_id").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
});

export const insertCampaignSchema = createInsertSchema(campaignsTable).omit({ id: true, created_at: true });
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaignsTable.$inferSelect;
