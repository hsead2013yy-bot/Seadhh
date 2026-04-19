import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const userbotSessionTable = pgTable("userbot_session", {
  id: serial("id").primaryKey(),
  sessionString: text("session_string"),
  phone: text("phone"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type UserbotSession = typeof userbotSessionTable.$inferSelect;
