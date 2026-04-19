import { db } from "@workspace/db";
import {
  adminsTable, botsTable, accountsTable, bannedUsersTable,
  userSessionsTable, userbotSessionTable
} from "@workspace/db";
import { eq, and, isNull, or } from "drizzle-orm";

export async function getAdmin(telegramId: number) {
  const rows = await db.select().from(adminsTable).where(eq(adminsTable.telegramId, telegramId));
  return rows[0] ?? null;
}

export async function getAllAdmins() {
  return db.select().from(adminsTable);
}

export async function addAdmin(telegramId: number, firstName: string, username: string | null, level: number) {
  await db.insert(adminsTable).values({ telegramId, firstName, username, level });
}

export async function deleteAdmin(telegramId: number) {
  await db.delete(adminsTable).where(eq(adminsTable.telegramId, telegramId));
}

export async function updateAdminLevel(telegramId: number, level: number) {
  await db.update(adminsTable).set({ level }).where(eq(adminsTable.telegramId, telegramId));
}

export async function getAllBots() {
  return db.select().from(botsTable).where(eq(botsTable.isActive, true));
}

export async function getBotByNumber(botNumber: number) {
  const rows = await db.select().from(botsTable).where(eq(botsTable.botNumber, botNumber));
  return rows[0] ?? null;
}

export async function getBotByToken(token: string) {
  const rows = await db.select().from(botsTable).where(eq(botsTable.token, token));
  return rows[0] ?? null;
}

export async function getNextBotNumber() {
  const bots = await db.select().from(botsTable);
  if (bots.length === 0) return 1;
  return Math.max(...bots.map(b => b.botNumber)) + 1;
}

export async function addBot(token: string, name: string, adminTgId?: number) {
  const botNumber = await getNextBotNumber();
  await db.insert(botsTable).values({ botNumber, token, name, adminTgId: adminTgId ?? null, isActive: true });
  return botNumber;
}

export async function getBotByAdminTgId(adminTgId: number) {
  const rows = await db.select().from(botsTable).where(
    and(eq(botsTable.adminTgId, adminTgId), eq(botsTable.isActive, true))
  );
  return rows[0] ?? null;
}

export async function setBotAdmin(botNumber: number, adminTgId: number) {
  await db.update(botsTable).set({ adminTgId }).where(eq(botsTable.botNumber, botNumber));
}

export async function deleteBot(botNumber: number) {
  await db.update(botsTable).set({ isActive: false }).where(eq(botsTable.botNumber, botNumber));
}

export async function updateBotAdmin(botNumber: number, adminTelegramId: number) {
  const admin = await getAdmin(adminTelegramId);
  if (!admin) return false;
  await db.update(adminsTable).set({ level: 1 }).where(eq(adminsTable.telegramId, adminTelegramId));
  return true;
}

export async function getAccountsByBot(botNumber: number) {
  return db.select().from(accountsTable).where(eq(accountsTable.botNumber, botNumber));
}

export async function getAccount(botNumber: number, username: string) {
  const rows = await db.select().from(accountsTable).where(
    and(eq(accountsTable.botNumber, botNumber), eq(accountsTable.username, username))
  );
  return rows[0] ?? null;
}

export async function getAccountByCredentials(botNumber: number, username: string, password: string) {
  const rows = await db.select().from(accountsTable).where(
    and(
      eq(accountsTable.botNumber, botNumber),
      eq(accountsTable.username, username),
      eq(accountsTable.password, password)
    )
  );
  return rows[0] ?? null;
}

export async function addAccount(botNumber: number, username: string, password: string, type: string, expiresAt: Date | null) {
  await db.insert(accountsTable).values({ botNumber, username, password, type, expiresAt });
}

export async function deleteAccount(botNumber: number, username: string) {
  await db.delete(accountsTable).where(
    and(eq(accountsTable.botNumber, botNumber), eq(accountsTable.username, username))
  );
}

export async function updateAccount(botNumber: number, oldUsername: string, newUsername: string, newPassword: string) {
  await db.update(accountsTable).set({ username: newUsername, password: newPassword }).where(
    and(eq(accountsTable.botNumber, botNumber), eq(accountsTable.username, oldUsername))
  );
}

export async function addTimeToAccount(botNumber: number, username: string, ms: number) {
  const acc = await getAccount(botNumber, username);
  if (!acc) return;
  const now = new Date();
  const base = acc.expiresAt && acc.expiresAt > now ? acc.expiresAt : now;
  const newExpiry = new Date(base.getTime() + ms);
  await db.update(accountsTable).set({ expiresAt: newExpiry }).where(
    and(eq(accountsTable.botNumber, botNumber), eq(accountsTable.username, username))
  );
}

export async function reduceTimeFromAccount(botNumber: number, username: string, ms: number) {
  const acc = await getAccount(botNumber, username);
  if (!acc || !acc.expiresAt) return;
  const newExpiry = new Date(acc.expiresAt.getTime() - ms);
  await db.update(accountsTable).set({ expiresAt: newExpiry }).where(
    and(eq(accountsTable.botNumber, botNumber), eq(accountsTable.username, username))
  );
}

export async function getBannedUsers(botNumber?: number) {
  if (botNumber === undefined) {
    return db.select().from(bannedUsersTable);
  }
  return db.select().from(bannedUsersTable).where(
    or(eq(bannedUsersTable.botNumber, botNumber), isNull(bannedUsersTable.botNumber))
  );
}

export async function banUser(telegramId: number, botNumber: number | null, bannedBy: number, reason?: string) {
  await db.insert(bannedUsersTable).values({ telegramId, botNumber, bannedBy, reason });
}

export async function unbanUser(telegramId: number, botNumber: number | null) {
  if (botNumber === null) {
    await db.delete(bannedUsersTable).where(
      and(eq(bannedUsersTable.telegramId, telegramId), isNull(bannedUsersTable.botNumber))
    );
  } else {
    await db.delete(bannedUsersTable).where(
      and(eq(bannedUsersTable.telegramId, telegramId), eq(bannedUsersTable.botNumber, botNumber))
    );
  }
}

export async function isUserBanned(telegramId: number, botNumber: number) {
  const rows = await db.select().from(bannedUsersTable).where(
    and(
      eq(bannedUsersTable.telegramId, telegramId),
      or(eq(bannedUsersTable.botNumber, botNumber), isNull(bannedUsersTable.botNumber))
    )
  );
  return rows.length > 0;
}

export async function getUserSession(telegramId: number, botNumber: number) {
  const rows = await db.select().from(userSessionsTable).where(
    and(eq(userSessionsTable.telegramId, telegramId), eq(userSessionsTable.botNumber, botNumber))
  );
  return rows[0] ?? null;
}

export async function setUserSession(telegramId: number, botNumber: number, username: string, expiresAt: Date | null) {
  const existing = await getUserSession(telegramId, botNumber);
  if (existing) {
    await db.update(userSessionsTable).set({ isLoggedIn: true, username, loggedInAt: new Date(), expiresAt }).where(
      and(eq(userSessionsTable.telegramId, telegramId), eq(userSessionsTable.botNumber, botNumber))
    );
  } else {
    await db.insert(userSessionsTable).values({ telegramId, botNumber, username, isLoggedIn: true, loggedInAt: new Date(), expiresAt });
  }
}

export async function logoutUserSession(telegramId: number, botNumber: number) {
  await db.update(userSessionsTable).set({ isLoggedIn: false }).where(
    and(eq(userSessionsTable.telegramId, telegramId), eq(userSessionsTable.botNumber, botNumber))
  );
}

export async function getUserbotSession() {
  const rows = await db.select().from(userbotSessionTable);
  return rows[0] ?? null;
}

export async function saveUserbotSession(sessionString: string, phone: string) {
  const existing = await getUserbotSession();
  if (existing) {
    await db.update(userbotSessionTable).set({ sessionString, phone, updatedAt: new Date() }).where(eq(userbotSessionTable.id, existing.id));
  } else {
    await db.insert(userbotSessionTable).values({ sessionString, phone });
  }
}

export function parseDuration(dur: string): Date | null {
  if (dur.toLowerCase() === "perm") return null;
  const match = dur.match(/^(\d+)(min|h|day|month)$/i);
  if (!match) return null;
  const val = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  const now = new Date();
  if (unit === "min") return new Date(now.getTime() + val * 60 * 1000);
  if (unit === "h") return new Date(now.getTime() + val * 3600 * 1000);
  if (unit === "day") return new Date(now.getTime() + val * 86400 * 1000);
  if (unit === "month") return new Date(now.getTime() + val * 30 * 86400 * 1000);
  return null;
}

export function formatTimeLeft(expiresAt: Date | null): string {
  if (!expiresAt) return "Perm";
  const diff = expiresAt.getTime() - Date.now();
  if (diff <= 0) return "Expired";
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `${days}d${hours}h`;
  if (hours > 0) return `${hours}h${mins}m`;
  return `${mins}m`;
}
