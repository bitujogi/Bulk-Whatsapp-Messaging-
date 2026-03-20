import { pgTable, serial, integer, varchar, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const templatesTable = pgTable("templates", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  message: text("message").notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
});

export const templateButtonsTable = pgTable("template_buttons", {
  id: serial("id").primaryKey(),
  template_id: integer("template_id").notNull().references(() => templatesTable.id, { onDelete: "cascade" }),
  button_text: varchar("button_text", { length: 255 }).notNull(),
  button_url: text("button_url"),
  button_type: varchar("button_type", { length: 50 }).notNull().default("quick_reply"),
});

export const insertTemplateSchema = createInsertSchema(templatesTable).omit({ id: true, created_at: true });
export const insertTemplateButtonSchema = createInsertSchema(templateButtonsTable).omit({ id: true });
export type InsertTemplate = z.infer<typeof insertTemplateSchema>;
export type InsertTemplateButton = z.infer<typeof insertTemplateButtonSchema>;
export type Template = typeof templatesTable.$inferSelect;
export type TemplateButton = typeof templateButtonsTable.$inferSelect;
