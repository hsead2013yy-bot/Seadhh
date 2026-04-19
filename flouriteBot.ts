import { Telegraf, Markup } from "telegraf";
import { message } from "telegraf/filters";
import { logger } from "../lib/logger.js";
import {
  isUserBanned, getUserSession, setUserSession, logoutUserSession,
  getAccount, getAccountByCredentials, getAccountsByBot, addAccount, deleteAccount, updateAccount,
  addTimeToAccount, reduceTimeFromAccount,
  getBannedUsers, banUser, unbanUser,
  getBotByNumber, parseDuration, formatTimeLeft
} from "./db.js";
import { sendToResetBot } from "./mtproto.js";
import { t, getUserLang, setUserLang } from "./translations.js";

type AdminStep =
  | "ADMIN_ADD_PRIVATE" | "ADMIN_ADD_PUBLIC"
  | "ADMIN_DELETE_ACC" | "ADMIN_EDIT_ACC"
  | "ADMIN_LOGOUT_ACC"
  | "ADMIN_BAN_USER" | "ADMIN_UNBAN_USER"
  | "ADMIN_BROADCAST"
  | "ADMIN_ADD_TIME" | "ADMIN_REDUCE_TIME";

const loginStates = new Map<number, boolean>();
const adminStates = new Map<number, AdminStep>();

const langMenu = (botNumber: number) => Markup.inlineKeyboard([
  [
    Markup.button.callback("🇬🇧 English", `lang_en_${botNumber}`),
    Markup.button.callback("🇦🇱 Shqip", `lang_sq_${botNumber}`),
  ],
]);

const adminMenu = () => Markup.inlineKeyboard([
  [Markup.button.callback("👤 Accounts", "adm_accounts"), Markup.button.callback("🚫 Banned Users", "adm_banned")],
  [Markup.button.callback("📢 Broadcast", "adm_broadcast"), Markup.button.callback("🌐 Language", "adm_language")],
]);

const accountsMenu = () => Markup.inlineKeyboard([
  [Markup.button.callback("➕ Add Private", "adm_add_private"), Markup.button.callback("🌐 Add Public", "adm_add_public")],
  [Markup.button.callback("🗑 Delete", "adm_delete_acc"), Markup.button.callback("✏️ Edit", "adm_edit_acc")],
  [Markup.button.callback("👁 View All", "adm_view_all"), Markup.button.callback("🚪 Logout Account", "adm_logout_acc")],
  [Markup.button.callback("⏱ Add Time", "adm_add_time"), Markup.button.callback("⏱ Reduce Time", "adm_reduce_time")],
  [Markup.button.callback("◀️ Back", "adm_back")],
]);

const bannedMenu = () => Markup.inlineKeyboard([
  [Markup.button.callback("🚫 Ban User", "adm_ban"), Markup.button.callback("✅ Unban User", "adm_unban")],
  [Markup.button.callback("📋 View Banned", "adm_view_banned")],
  [Markup.button.callback("◀️ Back", "adm_back")],
]);

const backToAdmin = () => Markup.inlineKeyboard([[Markup.button.callback("◀️ Back", "adm_back")]]);

export function createFlourite(token: string, botNumber: number): Telegraf {
  const bot = new Telegraf(token);

  const T = (userId: number) => t[getUserLang(userId, botNumber)];

  async function isBotAdmin(userId: number): Promise<boolean> {
    const b = await getBotByNumber(botNumber);
    return !!b && b.adminTgId === userId;
  }

  // ─── /start ─────────────────────────────────────────────────────────────────
  bot.start(async (ctx) => {
    const tgId = ctx.from.id;
    loginStates.delete(tgId);
    adminStates.delete(tgId);

    if (await isBotAdmin(tgId)) {
      const b = await getBotByNumber(botNumber);
      return ctx.reply(
        `🛠 Admin Control Bot\n\nYou are admin of: Bot ${botNumber} (@${b?.name ?? "?"})\n\nSelect an option:`,
        adminMenu()
      );
    }

    const banned = await isUserBanned(tgId, botNumber);
    if (banned) return ctx.reply(T(tgId).banned);

    const firstName = ctx.from.first_name ?? "User";
    const session = await getUserSession(tgId, botNumber);
    const isLoggedIn = session?.isLoggedIn && (!session.expiresAt || session.expiresAt > new Date());

    if (isLoggedIn) {
      await ctx.reply(T(tgId).welcome_logged(session!.username));
    } else {
      await ctx.reply(T(tgId).welcome_new(firstName));
    }
  });

  // ─── Admin menu callbacks ────────────────────────────────────────────────────
  bot.action("adm_back", async (ctx) => {
    await ctx.answerCbQuery();
    const tgId = ctx.from.id;
    if (!await isBotAdmin(tgId)) return;
    adminStates.delete(tgId);
    const b = await getBotByNumber(botNumber);
    await ctx.editMessageText(
      `🛠 Admin Control Bot\n\nYou are admin of: Bot ${botNumber} (@${b?.name ?? "?"})\n\nSelect an option:`,
      adminMenu()
    );
  });

  bot.action("adm_accounts", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    await ctx.editMessageText("🔑 ACCOUNTS LOGIN TO BOTS\n\nSelect action:", accountsMenu());
  });

  bot.action("adm_banned", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    await ctx.editMessageText("🚫 BANNED USERS\n\nSelect action:", bannedMenu());
  });

  bot.action("adm_broadcast", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_BROADCAST");
    await ctx.editMessageText("📢 BROADCAST\n\nEnter the message to send to all users of this bot:", backToAdmin());
  });

  bot.action("adm_language", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    await ctx.editMessageText("🌐 Select default language:", langMenu(botNumber));
  });

  // Accounts sub-actions
  bot.action("adm_add_private", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_ADD_PRIVATE");
    await ctx.editMessageText(
      "➕ ADD PRIVATE ACCOUNT\n\nSend in format:\nusername:password:duration\n\nDuration examples: 30min, 5h, 15day, 2month, perm\n\nExample: MG:pass123:7day",
      backToAdmin()
    );
  });

  bot.action("adm_add_public", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_ADD_PUBLIC");
    await ctx.editMessageText(
      "🌐 ADD PUBLIC ACCOUNT\n\nSend in format:\nusername:password:duration\n\nDuration examples: 30min, 5h, 15day, 2month, perm\n\nExample: MG:pass123:30min",
      backToAdmin()
    );
  });

  bot.action("adm_delete_acc", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_DELETE_ACC");
    await ctx.editMessageText(
      "🗑 DELETE ACCOUNT\n\nSend: username:password\nExample: MG:pass123",
      backToAdmin()
    );
  });

  bot.action("adm_edit_acc", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_EDIT_ACC");
    await ctx.editMessageText(
      "✏️ EDIT ACCOUNT\n\nSend:\nold_username:new_username:new_password\nExample: MG:MG_new:newpass123",
      backToAdmin()
    );
  });

  bot.action("adm_view_all", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    const accs = await getAccountsByBot(botNumber);
    if (accs.length === 0) {
      return ctx.editMessageText("📋 No accounts yet.", accountsMenu());
    }
    const list = accs.map(a => {
      const exp = a.expiresAt ? formatTimeLeft(a.expiresAt) : "Perm";
      return `${a.username}:${a.password} | ${a.type} | ${exp}`;
    }).join("\n");
    await ctx.editMessageText(`📋 Bot ${botNumber} Accounts (${accs.length} total):\n\n${list}`, accountsMenu());
  });

  bot.action("adm_logout_acc", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_LOGOUT_ACC");
    await ctx.editMessageText(
      "🚪 LOGOUT ACCOUNT\n\nSend in format:\nusername:password\nExample: MG:pass123",
      backToAdmin()
    );
  });

  bot.action("adm_add_time", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_ADD_TIME");
    await ctx.editMessageText(
      "⏱ ADD TIME\n\nSend: username:duration\nExample: MG:5h\n\nDurations: 30min, 5h, 15day, 2month",
      backToAdmin()
    );
  });

  bot.action("adm_reduce_time", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_REDUCE_TIME");
    await ctx.editMessageText(
      "⏱ REDUCE TIME\n\nSend: username:duration\nExample: MG:2h",
      backToAdmin()
    );
  });

  bot.action("adm_ban", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_BAN_USER");
    await ctx.editMessageText(
      "🚫 BAN USER\n\nSend the Telegram ID of the user to ban:\nExample: 123456789",
      backToAdmin()
    );
  });

  bot.action("adm_unban", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    adminStates.set(ctx.from.id, "ADMIN_UNBAN_USER");
    await ctx.editMessageText(
      "✅ UNBAN USER\n\nSend the Telegram ID to unban:\nExample: 123456789",
      backToAdmin()
    );
  });

  bot.action("adm_view_banned", async (ctx) => {
    await ctx.answerCbQuery();
    if (!await isBotAdmin(ctx.from.id)) return;
    const banned = await getBannedUsers(botNumber);
    if (banned.length === 0) return ctx.editMessageText("✅ No banned users.", bannedMenu());
    const list = banned.map(b => `• ID: ${b.telegramId}`).join("\n");
    await ctx.editMessageText(`🚫 Banned Users (${banned.length}):\n\n${list}`, bannedMenu());
  });

  // ─── User commands ───────────────────────────────────────────────────────────
  bot.command("cancel", async (ctx) => {
    loginStates.delete(ctx.from.id);
    adminStates.delete(ctx.from.id);
    await ctx.reply(T(ctx.from.id).cancelled);
  });

  bot.command("language", async (ctx) => {
    await ctx.reply(T(ctx.from.id).language_menu, langMenu(botNumber));
  });

  bot.action(new RegExp(`^lang_en_(\\d+)$`), async (ctx) => {
    const uid = ctx.from.id;
    setUserLang(uid, botNumber, "en");
    await ctx.answerCbQuery();
    await ctx.editMessageText(t["en"].language_set);
  });

  bot.action(new RegExp(`^lang_sq_(\\d+)$`), async (ctx) => {
    const uid = ctx.from.id;
    setUserLang(uid, botNumber, "sq");
    await ctx.answerCbQuery();
    await ctx.editMessageText(t["sq"].language_set);
  });

  bot.command("help", async (ctx) => {
    const tgId = ctx.from.id;
    if (await isBotAdmin(tgId)) {
      return ctx.reply("🛠 Admin commands:\n/start — Open admin panel\n/cancel — Cancel current action");
    }
    const session = await getUserSession(tgId, botNumber);
    const loggedIn = session?.isLoggedIn && (!session.expiresAt || session.expiresAt > new Date());
    await ctx.reply(loggedIn ? T(tgId).help_logged : T(tgId).help_guest);
  });

  bot.command("login", async (ctx) => {
    const tgId = ctx.from.id;
    if (await isBotAdmin(tgId)) return;
    const banned = await isUserBanned(tgId, botNumber);
    if (banned) return ctx.reply(T(tgId).banned);

    const session = await getUserSession(tgId, botNumber);
    if (session?.isLoggedIn && (!session.expiresAt || session.expiresAt > new Date())) {
      return ctx.reply(T(tgId).login_already(session.username));
    }

    loginStates.set(tgId, true);
    await ctx.reply(T(tgId).login_prompt);
  });

  bot.command("logout", async (ctx) => {
    const tgId = ctx.from.id;
    if (await isBotAdmin(tgId)) return;
    loginStates.delete(tgId);
    await logoutUserSession(tgId, botNumber);
    await ctx.reply(T(tgId).logout_success);
  });

  bot.command("status", async (ctx) => {
    const tgId = ctx.from.id;
    if (await isBotAdmin(tgId)) return;
    const session = await getUserSession(tgId, botNumber);
    if (!session?.isLoggedIn) return ctx.reply(T(tgId).status_not_auth);
    if (session.expiresAt && session.expiresAt < new Date()) return ctx.reply(T(tgId).status_expired);
    const acc = await getAccount(botNumber, session.username);
    const expiry = acc?.expiresAt
      ? T(tgId).expiry_date(acc.expiresAt.toLocaleDateString())
      : T(tgId).expiry_perm;
    await ctx.reply(T(tgId).status_ok(session.username, expiry));
  });

  bot.command("fluorite", async (ctx) => {
    const tgId = ctx.from.id;
    if (await isBotAdmin(tgId)) return;
    const banned = await isUserBanned(tgId, botNumber);
    if (banned) return ctx.reply(T(tgId).banned);

    const session = await getUserSession(tgId, botNumber);
    if (!session?.isLoggedIn) return ctx.reply(T(tgId).not_logged);
    if (session.expiresAt && session.expiresAt < new Date()) return ctx.reply(T(tgId).login_expired);

    const parts = ctx.message.text.split(" ");
    if (parts.length < 2) return ctx.reply(T(tgId).fluorite_format);

    const key = parts.slice(1).join(" ");
    await ctx.reply(T(tgId).fluorite_sending);
    const response = await sendToResetBot(`/fluorite ${key}`);
    await ctx.reply(response);
  });

  // ─── Text handler ─────────────────────────────────────────────────────────
  bot.on(message("text"), async (ctx) => {
    const tgId = ctx.from.id;
    const text = ctx.message.text.trim();

    // ── Admin state machine ──────────────────────────────────────────────────
    const adminStep = adminStates.get(tgId);
    if (adminStep && await isBotAdmin(tgId)) {
      adminStates.delete(tgId);

      switch (adminStep) {
        case "ADMIN_ADD_PRIVATE":
        case "ADMIN_ADD_PUBLIC": {
          const parts = text.split(":");
          if (parts.length < 3) return ctx.reply("❌ Wrong format. Use username:password:duration");
          const [username, password, durStr] = parts;
          const expiresAt = parseDuration(durStr);
          if (durStr.toLowerCase() !== "perm" && !expiresAt) return ctx.reply("❌ Invalid duration.");
          const type = adminStep === "ADMIN_ADD_PRIVATE" ? "private" : "public";
          await addAccount(botNumber, username, password, type, expiresAt);
          await ctx.reply(`✅ Account added!\n${username}:${password} | ${type} | ${durStr}`, accountsMenu());
          break;
        }

        case "ADMIN_DELETE_ACC": {
          const parts = text.split(":");
          if (parts.length < 2) return ctx.reply("❌ Format: username:password");
          const [username, password] = parts;
          const acc = await getAccount(botNumber, username);
          if (!acc || acc.password !== password) return ctx.reply("❌ Account not found or wrong password.");
          await deleteAccount(botNumber, username);
          await ctx.reply(`✅ Account ${username} deleted.`, accountsMenu());
          break;
        }

        case "ADMIN_EDIT_ACC": {
          const parts = text.split(":");
          if (parts.length < 3) return ctx.reply("❌ Format: old_username:new_username:new_password");
          const [oldUsername, newUsername, newPassword] = parts;
          await updateAccount(botNumber, oldUsername, newUsername, newPassword);
          await ctx.reply(`✅ Account updated: ${oldUsername} → ${newUsername}`, accountsMenu());
          break;
        }

        case "ADMIN_LOGOUT_ACC": {
          const parts = text.split(":");
          if (parts.length < 2) return ctx.reply("❌ Format: username:password");
          const [username, password] = parts;
          const acc = await getAccount(botNumber, username);
          if (!acc || acc.password !== password) return ctx.reply("❌ Account not found or wrong password.");
          const { userSessionsTable } = await import("@workspace/db");
          const { db } = await import("@workspace/db");
          const { and: andFn, eq: eqFn } = await import("drizzle-orm");
          await db.update(userSessionsTable)
            .set({ isLoggedIn: false })
            .where(andFn(eqFn(userSessionsTable.botNumber, botNumber), eqFn(userSessionsTable.username, username)));
          await ctx.reply(`✅ Account ${username} logged out from all sessions.`, accountsMenu());
          break;
        }

        case "ADMIN_ADD_TIME": {
          const parts = text.split(":");
          if (parts.length < 2) return ctx.reply("❌ Format: username:duration");
          const [username, durStr] = parts;
          const dur = parseDuration(durStr);
          if (!dur) return ctx.reply("❌ Invalid duration.");
          const ms = dur.getTime() - Date.now();
          await addTimeToAccount(botNumber, username, ms);
          await ctx.reply(`✅ Added ${durStr} to ${username}.`, accountsMenu());
          break;
        }

        case "ADMIN_REDUCE_TIME": {
          const parts = text.split(":");
          if (parts.length < 2) return ctx.reply("❌ Format: username:duration");
          const [username, durStr] = parts;
          const dur = parseDuration(durStr);
          if (!dur) return ctx.reply("❌ Invalid duration.");
          const ms = dur.getTime() - Date.now();
          await reduceTimeFromAccount(botNumber, username, ms);
          await ctx.reply(`✅ Reduced ${durStr} from ${username}.`, accountsMenu());
          break;
        }

        case "ADMIN_BAN_USER": {
          const userId = parseInt(text);
          if (isNaN(userId)) return ctx.reply("❌ Invalid Telegram ID.");
          await banUser(userId, botNumber, tgId);
          await ctx.reply(`✅ User ${userId} banned from Bot ${botNumber}.`, bannedMenu());
          break;
        }

        case "ADMIN_UNBAN_USER": {
          const userId = parseInt(text);
          if (isNaN(userId)) return ctx.reply("❌ Invalid Telegram ID.");
          await unbanUser(userId, botNumber);
          await ctx.reply(`✅ User ${userId} unbanned.`, bannedMenu());
          break;
        }

        case "ADMIN_BROADCAST": {
          const { userSessionsTable } = await import("@workspace/db");
          const { db } = await import("@workspace/db");
          const { eq: eqFn } = await import("drizzle-orm");
          const sessions = await db.select().from(userSessionsTable)
            .where(eqFn(userSessionsTable.botNumber, botNumber));
          let sent = 0, failed = 0;
          for (const s of sessions) {
            try {
              await bot.telegram.sendMessage(s.telegramId, `📢 ${text}`);
              sent++;
            } catch {
              failed++;
            }
          }
          await ctx.reply(`✅ Broadcast done!\nSent: ${sent} | Failed: ${failed}`, adminMenu());
          break;
        }
      }
      return;
    }

    // ── User login state machine ─────────────────────────────────────────────
    if (loginStates.get(tgId)) {
      loginStates.delete(tgId);

      // Accept both "USER\nPASS" (two lines) and "USER:PASS" (one line)
      let username: string;
      let password: string;
      const lines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
      if (lines.length >= 2) {
        username = lines[0];
        password = lines[1];
      } else if (text.includes(":")) {
        const colonIdx = text.indexOf(":");
        username = text.slice(0, colonIdx).trim();
        password = text.slice(colonIdx + 1).trim();
      } else {
        return ctx.reply(T(tgId).login_wrong_format);
      }

      const banned = await isUserBanned(tgId, botNumber);
      if (banned) return ctx.reply(T(tgId).banned);

      const acc = await getAccountByCredentials(botNumber, username, password);
      if (!acc) {
        // Check if username exists at all to give a better error
        const accByName = await getAccount(botNumber, username);
        if (!accByName) return ctx.reply(T(tgId).login_not_found);
        return ctx.reply(T(tgId).login_wrong_pass);
      }
      if (acc.expiresAt && acc.expiresAt < new Date()) return ctx.reply(T(tgId).login_expired);

      await setUserSession(tgId, botNumber, username, acc.expiresAt ?? null);
      await ctx.reply(T(tgId).login_success(username));
      return;
    }

    // ── Default hint ─────────────────────────────────────────────────────────
    if (await isBotAdmin(tgId)) {
      const b = await getBotByNumber(botNumber);
      return ctx.reply(
        `🛠 Admin Control Bot\n\nYou are admin of: Bot ${botNumber} (@${b?.name ?? "?"})\n\nSelect an option:`,
        adminMenu()
      );
    }

    const session = await getUserSession(tgId, botNumber);
    const loggedIn = session?.isLoggedIn && (!session.expiresAt || session.expiresAt > new Date());
    await ctx.reply(loggedIn ? T(tgId).hint_logged : T(tgId).hint_guest);
  });

  bot.catch((err: any) => {
    logger.error({ err, botNumber }, "FlouritBot error");
  });

  return bot;
}
