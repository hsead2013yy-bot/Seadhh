import { pgTable, serial, bigint, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const bannedUsersTable = pgTable("banned_users", {
  id: serial("id").primaryKey(),
  telegramId: bigint("telegram_id", { mode: "number" }).notNull(),
  botNumber: integer("bot_number"),
  bannedBy: bigint("banned_by", { mode: "number" }).notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBannedUserSchema = createInsertSchema(bannedUsersTable).omit({ id: true, createdAt: true });
export type InsertBannedUser = z.infer<typeof insertBannedUserSchema>;
export type BannedUser = typeof bannedUsersTable.$inferSelect;
