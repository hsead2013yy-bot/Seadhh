import { pgTable, serial, bigint, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userSessionsTable = pgTable("user_sessions", {
  id: serial("id").primaryKey(),
  telegramId: bigint("telegram_id", { mode: "number" }).notNull(),
  botNumber: integer("bot_number").notNull(),
  username: text("username").notNull(),
  isLoggedIn: boolean("is_logged_in").notNull().default(false),
  loggedInAt: timestamp("logged_in_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSessionSchema = createInsertSchema(userSessionsTable).omit({ id: true, createdAt: true });
export type InsertUserSession = z.infer<typeof insertUserSessionSchema>;
export type UserSession = typeof userSessionsTable.$inferSelect;
