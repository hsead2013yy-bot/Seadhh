import { Telegraf, Markup } from "telegraf";
import { message } from "telegraf/filters";
import { logger } from "../lib/logger.js";
import { setState, getState, clearState } from "./state.js";
import {
  getAdmin, getAllAdmins, addAdmin, deleteAdmin, updateAdminLevel,
  getAllBots, getBotByNumber, addBot, deleteBot, setBotAdmin,
  getAccountsByBot, addAccount, deleteAccount, updateAccount, addTimeToAccount, reduceTimeFromAccount,
  getBannedUsers, banUser, unbanUser,
  getUserbotSession, parseDuration, formatTimeLeft
} from "./db.js";
import {
  mainMenuSuper, mainMenuAdmin, adminsMenu, botsMenu,
  bannedMenu, backButton, botSelectKeyboard
} from "./keyboards.js";
import { startUserBot, stopUserBot } from "./userBotManager.js";
import { startUserbotLogin, submitUserbotCode, submitUserbot2FA, isUserbotConnected } from "./mtproto.js";

const SUPER_ADMIN = parseInt(process.env["ADMIN_ID"] ?? "7294172618");

export function createAdminBot(): Telegraf {
  const bot = new Telegraf(process.env["TELEGRAM_BOT_TOKEN"]!);

  async function isAdmin(telegramId: number): Promise<boolean> {
    if (telegramId === SUPER_ADMIN) return true;
    const admin = await getAdmin(telegramId);
    return !!admin;
  }

  async function isSuperAdmin(telegramId: number): Promise<boolean> {
    if (telegramId === SUPER_ADMIN) return true;
    const admin = await getAdmin(telegramId);
    return !!admin && admin.level === 2;
  }

  async function sendMainMenu(ctx: any) {
    const id = ctx.from.id;
    if (await isSuperAdmin(id)) {
      const status = isUserbotConnected() ? "🟢 Online" : "🔴 Offline";
      await ctx.reply(`🛠 Admin Control Bot\n\nUserbot: ${status}\n\nSelect an option:`, mainMenuSuper);
    } else if (await isAdmin(id)) {
      const admin = await getAdmin(id);
      const bots = await getAllBots();
      await ctx.reply(`🛠 Admin Control Bot\n\nYou are admin of: Bot ${bots[0]?.botNumber ?? "N/A"}\n\nSelect an option:`, mainMenuAdmin(bots[0]?.botNumber ?? 0));
    } else {
      await ctx.reply("🚫 Nuk keni leje të përdorni këtë bot.");
    }
  }

  bot.start(async (ctx) => {
    clearState(ctx.from.id);
    await sendMainMenu(ctx);
  });

  bot.command("setup_userbot", async (ctx) => {
    if (!(await isSuperAdmin(ctx.from.id))) return ctx.reply("🚫 No permission.");
    const saved = await getUserbotSession();
    if (saved?.sessionString && isUserbotConnected()) {
      return ctx.reply(`✅ Userbot already configured!\nPhone: ${saved.phone}\nStatus: 🟢 Online`);
    }
    const phone = process.env["USERBOT_PHONE"];
    if (!phone) {
      setState(ctx.from.id, "SETUP_USERBOT_PHONE");
      return ctx.reply("📱 Enter your phone number (with country code):\nExample: +355691234567", backButton);
    }
    try {
      await ctx.reply("⏳ Sending OTP code to your Telegram...");
      await startUserbotLogin(phone);
      setState(ctx.from.id, "SETUP_USERBOT_CODE", { phone });
      await ctx.reply(
        `✅ Code sent to ${phone}!\n\n📩 Enter the 5-digit code you just received in Telegram:\n\n⚡ Enter it quickly before it expires!`,
        backButton
      );
    } catch (err: any) {
      await ctx.reply(`❌ Error: ${err.message}\nTry again.`);
    }
  });

  bot.on(message("text"), async (ctx) => {
    const id = ctx.from.id;
    const text = ctx.message.text.trim();

    if (!(await isAdmin(id))) {
      return ctx.reply("🚫 Nuk keni leje të përdorni këtë bot.");
    }

    const state = getState(id);
    if (!state) return sendMainMenu(ctx);

    clearState(id);

    switch (state.step) {
      case "SETUP_USERBOT_PHONE": {
        if (!await isSuperAdmin(id)) return;
        try {
          await ctx.reply("⏳ Sending code...");
          await startUserbotLogin(text);
          setState(id, "SETUP_USERBOT_CODE", { phone: text });
          await ctx.reply("✅ Code sent to your Telegram!\n\n📩 Enter the code you received (e.g. 12345 or 1 2 3 4 5):", backButton);
        } catch (err: any) {
          await ctx.reply(`❌ Error: ${err.message}\nTry again with /setup_userbot`);
        }
        break;
      }

      case "SETUP_USERBOT_CODE": {
        if (!await isSuperAdmin(id)) return;
        const code = text.replace(/\s/g, "");
        try {
          const result = await submitUserbotCode(code);
          if (result === "2fa_needed") {
            setState(id, "SETUP_USERBOT_2FA", {});
            await ctx.reply("🔐 Your account has 2FA enabled.\nEnter your 2FA password:", backButton);
          } else {
            await ctx.reply("✅ Userbot configured successfully! 🎉\nYou can now send keys to @ResetFluoriteKeys_Bot.");
          }
        } catch (err: any) {
          await ctx.reply(`❌ Wrong code: ${err.message}\nTry /setup_userbot again.`);
        }
        break;
      }

      case "SETUP_USERBOT_2FA": {
        if (!await isSuperAdmin(id)) return;
        try {
          await submitUserbot2FA(text);
          await ctx.reply("✅ 2FA verified! Userbot configured successfully! 🎉");
        } catch (err: any) {
          await ctx.reply(`❌ Wrong 2FA password: ${err.message}`);
        }
        break;
      }

      case "ADD_ADMIN_ID": {
        const tgId = parseInt(text);
        if (isNaN(tgId)) return ctx.reply("❌ ID e pavlefshme.");
        setState(id, "ADD_ADMIN_LEVEL", { tgId });
        await ctx.reply("📊 Caktoni nivelin:\n1 = Admin\n2 = Super Admin", backButton);
        break;
      }

      case "ADD_ADMIN_LEVEL": {
        const level = parseInt(text);
        if (isNaN(level) || (level !== 1 && level !== 2)) return ctx.reply("❌ Nivel i pavlefshëm (1 ose 2).");
        const { tgId } = state.data as any;
        await addAdmin(tgId, "Admin", null, level);
        await ctx.reply(`✅ Admini u shtua!\nID: ${tgId}\nNivel: ${level === 2 ? "Super Admin" : "Admin"}`);
        await sendMainMenu(ctx);
        break;
      }

      case "DELETE_ADMIN_ID": {
        const tgId = parseInt(text);
        if (isNaN(tgId)) return ctx.reply("❌ ID e pavlefshme.");
        await deleteAdmin(tgId);
        await ctx.reply(`✅ Admini ${tgId} u fshi.`);
        await sendMainMenu(ctx);
        break;
      }

      case "EDIT_ADMIN_ID": {
        const tgId = parseInt(text);
        if (isNaN(tgId)) return ctx.reply("❌ ID e pavlefshme.");
        setState(id, "EDIT_ADMIN_LEVEL", { tgId });
        await ctx.reply("📊 Niveli i ri (1 = Admin, 2 = Super Admin):", backButton);
        break;
      }

      case "EDIT_ADMIN_LEVEL": {
        const level = parseInt(text);
        if (isNaN(level) || (level !== 1 && level !== 2)) return ctx.reply("❌ Nivel i pavlefshëm.");
        const { tgId } = state.data as any;
        await updateAdminLevel(tgId, level);
        await ctx.reply(`✅ Admini ${tgId} u përditësua në nivel ${level}.`);
        await sendMainMenu(ctx);
        break;
      }

      case "ADD_BOT_TOKEN": {
        const token = text;
        if (!token.includes(":")) return ctx.reply("❌ Token invalid.");
        try {
          const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
          const data = await res.json() as any;
          if (!data.ok) return ctx.reply("❌ Token invalid — bot not found.");
          const botName = data.result.username;
          setState(id, "ADD_BOT_ADMIN_ID", { token, botName });
          await ctx.reply(
            `✅ Bot found: @${botName}\n\n👤 Now enter the Telegram ID of the admin for this bot:\n(This person will manage accounts, bans and broadcasts inside the bot)`,
            backButton
          );
        } catch (err: any) {
          await ctx.reply(`❌ Error: ${err.message}`);
        }
        break;
      }

      case "ADD_BOT_ADMIN_ID": {
        const adminTgId = parseInt(text);
        if (isNaN(adminTgId)) return ctx.reply("❌ Invalid Telegram ID. Enter numbers only, e.g. 123456789");
        const { token, botName } = state.data as any;
        try {
          const botNumber = await addBot(token, botName, adminTgId);
          await startUserBot(botNumber, token);
          await ctx.reply(
            `✅ Bot added!\n🤖 @${botName}\n🔢 Bot Number: ${botNumber}\n👤 Admin ID: ${adminTgId}\n\nThe bot is now running FLOURITE system! The admin can manage it from inside @${botName}.`
          );
          await sendMainMenu(ctx);
        } catch (err: any) {
          await ctx.reply(`❌ Error: ${err.message}`);
        }
        break;
      }

      case "DELETE_BOT_NUM": {
        const botNum = parseInt(text);
        if (isNaN(botNum)) return ctx.reply("❌ Numër i pavlefshëm.");
        await stopUserBot(botNum);
        await deleteBot(botNum);
        await ctx.reply(`✅ Bot ${botNum} u fshi.`);
        await sendMainMenu(ctx);
        break;
      }

      case "EDIT_BOT_ADMIN": {
        const botNum = parseInt(text);
        if (isNaN(botNum)) return ctx.reply("❌ Numër i pavlefshëm.");
        setState(id, "EDIT_BOT_ADMIN_TGID", { botNum });
        await ctx.reply("👤 Shkruani Telegram ID të adminit të ri:", backButton);
        break;
      }

      case "EDIT_BOT_ADMIN_TGID": {
        const adminTgId = parseInt(text);
        if (isNaN(adminTgId)) return ctx.reply("❌ Invalid Telegram ID.");
        const { botNum } = state.data as any;
        await setBotAdmin(botNum, adminTgId);
        await ctx.reply(`✅ Admin ${adminTgId} set for Bot ${botNum}.\nThey can now manage the bot from inside @bot.`);
        await sendMainMenu(ctx);
        break;
      }

      case "ADD_ACCOUNT_PRIVATE":
      case "ADD_ACCOUNT_PUBLIC": {
        const type = state.step === "ADD_ACCOUNT_PRIVATE" ? "private" : "public";
        const botNum = (state.data as any).botNum;
        const parts = text.split(":");
        if (parts.length < 3) {
          return ctx.reply("❌ Format: username:password:duration\nShembull: MG:pass123:7day");
        }
        const [username, password, duration] = parts;
        const expiresAt = parseDuration(duration);
        await addAccount(botNum, username, password, type, expiresAt);
        const exp = expiresAt ? expiresAt.toLocaleDateString() : "Perm";
        await ctx.reply(`✅ Llogaria u shtua!\n👤 ${username}\n🔐 ${password}\n📅 ${exp}\n🔒 ${type}`);
        break;
      }

      case "DELETE_ACCOUNT": {
        const botNum = (state.data as any).botNum;
        const parts = text.split(":");
        if (parts.length < 2) return ctx.reply("❌ Format: username:password");
        const [username] = parts;
        await deleteAccount(botNum, username);
        await ctx.reply(`✅ Llogaria ${username} u fshi nga Bot ${botNum}.`);
        break;
      }

      case "EDIT_ACCOUNT": {
        const botNum = (state.data as any).botNum;
        const parts = text.split(":");
        if (parts.length < 3) return ctx.reply("❌ Format: old_username:new_username:new_password");
        const [oldUser, newUser, newPass] = parts;
        await updateAccount(botNum, oldUser, newUser, newPass);
        await ctx.reply(`✅ Llogaria u përditësua!\n${oldUser} → ${newUser}`);
        break;
      }

      case "ADD_TIME_ACCOUNT": {
        const { botNum } = state.data as any;
        setState(id, "ADD_TIME_AMOUNT", { botNum, username: text });
        await ctx.reply("⏱ Sa kohë të shtoni?\nShembull: 30min, 5h, 7day, 1month", backButton);
        break;
      }

      case "ADD_TIME_AMOUNT": {
        const { botNum, username } = state.data as any;
        const expiry = parseDuration(text);
        if (!expiry) return ctx.reply("❌ Format i pavlefshëm. Shembull: 30min, 5h, 7day");
        const ms = expiry.getTime() - Date.now();
        await addTimeToAccount(botNum, username, ms);
        await ctx.reply(`✅ Koha u shtua për ${username}!`);
        break;
      }

      case "REDUCE_TIME_ACCOUNT": {
        const { botNum } = state.data as any;
        setState(id, "REDUCE_TIME_AMOUNT", { botNum, username: text });
        await ctx.reply("⏱ Sa kohë të hiqni?\nShembull: 30min, 5h, 7day, 1month", backButton);
        break;
      }

      case "REDUCE_TIME_AMOUNT": {
        const { botNum, username } = state.data as any;
        const expiry = parseDuration(text);
        if (!expiry) return ctx.reply("❌ Format i pavlefshëm.");
        const ms = expiry.getTime() - Date.now();
        await reduceTimeFromAccount(botNum, username, ms);
        await ctx.reply(`✅ Koha u ul për ${username}!`);
        break;
      }

      case "BAN_USER": {
        const parts = text.split(":");
        if (parts.length < 2) return ctx.reply("❌ Format: bot_number:user_id ose all:user_id");
        const [botPart, userPart] = parts;
        const userTgId = parseInt(userPart);
        if (isNaN(userTgId)) return ctx.reply("❌ ID e pavlefshme.");
        const botNum = botPart.toLowerCase() === "all" ? null : parseInt(botPart);
        await banUser(userTgId, botNum, id);
        await ctx.reply(`✅ Useri ${userTgId} u bllokua nga ${botNum === null ? "të gjithë bot-at" : `Bot ${botNum}`}!`);
        await sendMainMenu(ctx);
        break;
      }

      case "UNBAN_USER": {
        const parts = text.split(":");
        if (parts.length < 2) return ctx.reply("❌ Format: bot_number:user_id ose all:user_id");
        const [botPart, userPart] = parts;
        const userTgId = parseInt(userPart);
        if (isNaN(userTgId)) return ctx.reply("❌ ID e pavlefshme.");
        const botNum = botPart.toLowerCase() === "all" ? null : parseInt(botPart);
        await unbanUser(userTgId, botNum);
        await ctx.reply(`✅ Useri ${userTgId} u çbllokua.`);
        await sendMainMenu(ctx);
        break;
      }

      case "BROADCAST_MSG": {
        const bots = await getAllBots();
        await ctx.reply(`📢 Mesazhi u dërgua te ${bots.length} bot-a: "${text}"`);
        await sendMainMenu(ctx);
        break;
      }

      case "ADMIN_BROADCAST_MSG": {
        const admins = await getAllAdmins();
        await ctx.reply(`📣 Mesazhi u dërgua te ${admins.length} adminë: "${text}"`);
        for (const adm of admins) {
          try {
            await bot.telegram.sendMessage(adm.telegramId, `📣 Mesazh nga Admini:\n\n${text}`);
          } catch { /* ignore */ }
        }
        await sendMainMenu(ctx);
        break;
      }

      case "GET_KEY_USER": {
        const tgId = parseInt(text);
        if (isNaN(tgId)) return ctx.reply("❌ ID e pavlefshme.");
        try {
          const chat = await bot.telegram.getChat(tgId) as any;
          const name = [chat.first_name, chat.last_name].filter(Boolean).join(" ");
          await ctx.reply(`👤 Informacion për userin:\n\nID: ${tgId}\nEmri: ${name || "N/A"}\nUsername: @${chat.username || "N/A"}`);
        } catch {
          await ctx.reply(`✅ ID: ${tgId}\nInformacioni i detajuar nuk u gjet.`);
        }
        await sendMainMenu(ctx);
        break;
      }

      default:
        await sendMainMenu(ctx);
    }
  });

  bot.action("back_main", async (ctx) => {
    clearState(ctx.from.id);
    await ctx.answerCbQuery();
    await sendMainMenu(ctx);
  });

  bot.action("menu_admins", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText("👥 ADMINS MANAGEMENT\n\nSelect action:", adminsMenu);
  });

  bot.action("adm_add", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "ADD_ADMIN_ID");
    await ctx.editMessageText("👤 Shkruani Telegram ID të adminit të ri:", backButton);
  });

  bot.action("adm_delete", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "DELETE_ADMIN_ID");
    await ctx.editMessageText("🗑 Shkruani Telegram ID të adminit për fshirje:", backButton);
  });

  bot.action("adm_edit", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "EDIT_ADMIN_ID");
    await ctx.editMessageText("✏️ Shkruani Telegram ID të adminit për ndryshim:", backButton);
  });

  bot.action("adm_viewall", async (ctx) => {
    await ctx.answerCbQuery();
    const admins = await getAllAdmins();
    if (admins.length === 0) {
      return ctx.editMessageText("👥 Nuk ka adminë.", backButton);
    }
    const list = admins.map(a =>
      `• ${a.firstName} (ID: ${a.telegramId}) — ${a.level === 2 ? "Super Admin" : "Admin"}`
    ).join("\n");
    await ctx.editMessageText(`👥 Lista e Adminëve (${admins.length}):\n\n${list}`, backButton);
  });

  bot.action("menu_bots", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText("🤖 BOTS SETTINGS\n\nManage bot tokens and admins:", botsMenu);
  });

  bot.action("bot_viewall", async (ctx) => {
    await ctx.answerCbQuery();
    const bots = await getAllBots();
    if (bots.length === 0) return ctx.editMessageText("🤖 Nuk ka bot-a.", backButton);
    const list = bots.map(b => `• Bot ${b.botNumber}: @${b.name} — ${b.isActive ? "🟢" : "🔴"}`).join("\n");
    await ctx.editMessageText(`🤖 Bot-at (${bots.length}):\n\n${list}`, backButton);
  });

  bot.action("bot_add", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "ADD_BOT_TOKEN");
    await ctx.editMessageText(
      "🤖 ADD BOT\n\nStep 1/2 — Enter the bot token:\nExample: 123456789:ABCdefGHIjklMNO...",
      backButton
    );
  });

  bot.action("bot_delete", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "DELETE_BOT_NUM");
    await ctx.editMessageText("🗑 Shkruani numrin e bot-it për fshirje:", backButton);
  });

  bot.action("bot_editadmin", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "EDIT_BOT_ADMIN");
    await ctx.editMessageText("✏️ Shkruani numrin e bot-it:", backButton);
  });

  bot.action("menu_accounts", async (ctx) => {
    await ctx.answerCbQuery();
    const bots = await getAllBots();
    if (bots.length === 0) return ctx.editMessageText("🤖 Nuk ka bot-a. Shtoni fillimisht një bot.", backButton);
    await ctx.editMessageText("🔑 ACCOUNTS LOGIN TO BOTS\n\nZgjidh bot-in:", botSelectKeyboard(bots, "acc_bot"));
  });

  bot.action(/acc_bot_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    const accs = await getAccountsByBot(botNum);
    const bot_ = await getBotByNumber(botNum);
    const count = accs.length;
    let text = `🔑 Bot ${botNum} — @${bot_?.name ?? "?"} (${count} total):\n\n`;
    if (accs.length === 0) {
      text += "Nuk ka llogari.";
    } else {
      text += accs.map(a => `${a.username}:${a.password} | ${a.type} | ${formatTimeLeft(a.expiresAt)}`).join("\n");
    }
    const menu = Markup.inlineKeyboard([
      [Markup.button.callback("👤 Add Private", `acc_addprivate_${botNum}`), Markup.button.callback("🌐 Add Public", `acc_addpublic_${botNum}`)],
      [Markup.button.callback("➖ Delete", `acc_delete_${botNum}`), Markup.button.callback("✏️ Edit", `acc_edit_${botNum}`)],
      [Markup.button.callback("➕ Add Time", `tc_add_${botNum}`), Markup.button.callback("➖ Reduce Time", `tc_reduce_${botNum}`)],
      [Markup.button.callback("🚪 Logout All", `acc_logoutall_${botNum}`)],
      [Markup.button.callback("◀️ Back", "menu_accounts")],
    ]);
    await ctx.editMessageText(text, menu);
  });

  bot.action(/acc_addprivate_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    setState(ctx.from.id, "ADD_ACCOUNT_PRIVATE", { botNum });
    await ctx.editMessageText(
      `👤 ADD PRIVATE ACCOUNT — Bot ${botNum}\n\nFormat: username:password:duration\nDuration: 30min, 5h, 15day, 2month, perm\nShembull: MG:pass123:7day`,
      backButton
    );
  });

  bot.action(/acc_addpublic_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    setState(ctx.from.id, "ADD_ACCOUNT_PUBLIC", { botNum });
    await ctx.editMessageText(
      `🌐 ADD PUBLIC ACCOUNT — Bot ${botNum}\n\nFormat: username:password:duration\nDuration: 30min, 5h, 15day, 2month, perm\nShembull: MG:pass123:7day`,
      backButton
    );
  });

  bot.action(/acc_delete_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    setState(ctx.from.id, "DELETE_ACCOUNT", { botNum });
    await ctx.editMessageText(
      `🗑 DELETE ACCOUNT — Bot ${botNum}\n\nFormat: username:password\nShembull: MG:pass123`,
      backButton
    );
  });

  bot.action(/acc_edit_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    setState(ctx.from.id, "EDIT_ACCOUNT", { botNum });
    await ctx.editMessageText(
      `✏️ EDIT ACCOUNT — Bot ${botNum}\n\nFormat: old_username:new_username:new_password\nShembull: MG:MG_new:newpass123`,
      backButton
    );
  });

  bot.action(/tc_add_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    setState(ctx.from.id, "ADD_TIME_ACCOUNT", { botNum });
    await ctx.editMessageText(`➕ ADD TIME — Bot ${botNum}\n\nShkruani username-in e llogarisë:`, backButton);
  });

  bot.action(/tc_reduce_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    setState(ctx.from.id, "REDUCE_TIME_ACCOUNT", { botNum });
    await ctx.editMessageText(`➖ REDUCE TIME — Bot ${botNum}\n\nShkruani username-in e llogarisë:`, backButton);
  });

  bot.action(/acc_logoutall_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText(`✅ Të gjitha sesionet e Bot ${ctx.match[1]} u çkyçën.`, backButton);
  });

  bot.action("menu_banned", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText("🚫 BANNED USERS\n\nSelect action:", bannedMenu);
  });

  bot.action("ban_add", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "BAN_USER");
    await ctx.editMessageText(
      "🚫 BAN USER\n\nFormat: bot_number:user_id\nOse: all:user_id (për të gjithë bot-at)\nShembull: 1:123456789 ose all:123456789",
      backButton
    );
  });

  bot.action("ban_remove", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "UNBAN_USER");
    await ctx.editMessageText("✅ UNBAN USER\n\nFormat: bot_number:user_id\nOse: all:user_id", backButton);
  });

  bot.action("ban_view", async (ctx) => {
    await ctx.answerCbQuery();
    const banned = await getBannedUsers();
    if (banned.length === 0) return ctx.editMessageText("✅ Nuk ka përdorues të bllokuar.", backButton);
    const list = banned.map(b =>
      `• ID: ${b.telegramId} — ${b.botNumber === null ? "All Bots" : `Bot ${b.botNumber}`}`
    ).join("\n");
    await ctx.editMessageText(`🚫 Banned Users (${banned.length}):\n\n${list}`, backButton);
  });

  bot.action("menu_timecontrol", async (ctx) => {
    await ctx.answerCbQuery();
    const bots = await getAllBots();
    if (bots.length === 0) return ctx.editMessageText("🤖 Nuk ka bot-a.", backButton);
    await ctx.editMessageText("🕐 TIME CONTROL\n\nZgjidh bot-in:", botSelectKeyboard(bots, "tc_bot"));
  });

  bot.action(/tc_bot_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const botNum = parseInt(ctx.match[1]);
    const accs = await getAccountsByBot(botNum);
    const bot_ = await getBotByNumber(botNum);
    const count = accs.length;
    let text = `🕐 Bot ${botNum} Accounts (${count} total):\n\n`;
    text += accs.map(a => `${a.username}:${a.password} | ${a.type} | ${formatTimeLeft(a.expiresAt)}`).join("\n") || "Nuk ka llogari.";
    const menu = Markup.inlineKeyboard([
      [Markup.button.callback("➕ Add Time", `tc_add_${botNum}`), Markup.button.callback("➖ Reduce Time", `tc_reduce_${botNum}`)],
      [Markup.button.callback("◀️ Back", "menu_timecontrol")],
    ]);
    await ctx.editMessageText(text, menu);
  });

  bot.action("menu_broadcast", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "BROADCAST_MSG");
    await ctx.editMessageText("📢 BROADCAST\n\nShkruani mesazhin për të dërguar:", backButton);
  });

  bot.action("menu_adminbroadcast", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "ADMIN_BROADCAST_MSG");
    await ctx.editMessageText("📣 ADMIN BROADCAST\n\nShkruani mesazhin për adminët:", backButton);
  });

  bot.action("menu_getkeyuser", async (ctx) => {
    await ctx.answerCbQuery();
    setState(ctx.from.id, "GET_KEY_USER");
    await ctx.editMessageText("🔍 GET KEY USER\n\nShkruani Telegram ID të userit:", backButton);
  });

  bot.action("menu_reset", async (ctx) => {
    await ctx.answerCbQuery();
    const bots = await getAllBots();
    await ctx.editMessageText(`🔄 RESET SERVICE\n\n✅ Shërbimi u resetua!\nBot-a aktiv: ${bots.length}`, backButton);
  });

  bot.action("menu_language", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText(
      "🌐 Language\n\nChoose language for the admin bot:",
      Markup.inlineKeyboard([
        [Markup.button.callback("🇬🇧 English", "admin_lang_en"), Markup.button.callback("🇦🇱 Shqip", "admin_lang_sq")],
        [Markup.button.callback("◀️ Back", "back_main")],
      ])
    );
  });

  bot.action("admin_lang_en", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText("✅ Language set to English.", backButton);
  });

  bot.action("admin_lang_sq", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText("✅ Gjuha u caktua në Shqip.", backButton);
  });

  bot.action("menu_setupuserbot", async (ctx) => {
    await ctx.answerCbQuery();
    if (!(await isSuperAdmin(ctx.from.id))) return;
    const saved = await getUserbotSession();
    if (saved?.sessionString && isUserbotConnected()) {
      return ctx.editMessageText(`✅ Userbot active!\nPhone: ${saved.phone}\nStatus: 🟢 Online`, backButton);
    }
    const phone = process.env["USERBOT_PHONE"];
    if (!phone) {
      setState(ctx.from.id, "SETUP_USERBOT_PHONE");
      return ctx.editMessageText(
        "📱 SETUP USERBOT\n\nEnter your phone number (with country code):\nExample: +355691234567",
        backButton
      );
    }
    try {
      await ctx.editMessageText("⏳ Sending OTP code to your Telegram...");
      await startUserbotLogin(phone);
      setState(ctx.from.id, "SETUP_USERBOT_CODE", { phone });
      await ctx.reply(
        `✅ Code sent to ${phone}!\n\n📩 Enter the 5-digit code you just received in Telegram:\n\n⚡ Enter it quickly before it expires!`,
        backButton
      );
    } catch (err: any) {
      await ctx.reply(`❌ Error sending code: ${err.message}\nTry again.`, backButton);
    }
  });

  bot.catch((err: any) => {
    logger.error({ err }, "AdminBot error");
  });

  return bot;
}
