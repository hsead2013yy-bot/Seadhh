import { Markup } from "telegraf";

export const mainMenuSuper = Markup.inlineKeyboard([
  [Markup.button.callback("Admins", "menu_admins"), Markup.button.callback("Accounts", "menu_accounts")],
  [Markup.button.callback("Bots", "menu_bots"), Markup.button.callback("Get Key User", "menu_getkeyuser")],
  [Markup.button.callback("Banned Users", "menu_banned")],
  [Markup.button.callback("Reset Service", "menu_reset")],
  [Markup.button.callback("🕐 Time Control", "menu_timecontrol")],
  [Markup.button.callback("📢 Broadcast", "menu_broadcast"), Markup.button.callback("📣 Admin Broadcast", "menu_adminbroadcast")],
  [Markup.button.callback("🌐 Language", "menu_language")],
  [Markup.button.callback("🔧 Setup Userbot", "menu_setupuserbot")],
]);

export const mainMenuAdmin = (botNumber: number) => Markup.inlineKeyboard([
  [Markup.button.callback("Accounts", `menu_accounts_${botNumber}`)],
  [Markup.button.callback("Banned Users", `menu_banned_${botNumber}`)],
  [Markup.button.callback("📢 Broadcast", `menu_broadcast_${botNumber}`)],
  [Markup.button.callback("🌐 Language", "menu_language")],
]);

export const adminsMenu = Markup.inlineKeyboard([
  [Markup.button.callback("Add", "adm_add"), Markup.button.callback("Delete", "adm_delete")],
  [Markup.button.callback("Edit", "adm_edit"), Markup.button.callback("View All", "adm_viewall")],
  [Markup.button.callback("◀️ Back", "back_main")],
]);

export const botsMenu = Markup.inlineKeyboard([
  [Markup.button.callback("👁 View All Tokens", "bot_viewall")],
  [Markup.button.callback("➕ Add Bot", "bot_add"), Markup.button.callback("➖ Delete Bot", "bot_delete")],
  [Markup.button.callback("✏️ Edit Bot Admin", "bot_editadmin"), Markup.button.callback("🔄 Change Num", "bot_changenum")],
  [Markup.button.callback("◀️ Back", "back_main")],
]);

export const accountsMenu = Markup.inlineKeyboard([
  [Markup.button.callback("👤 Add Private", "acc_addprivate"), Markup.button.callback("🌐 Add Public", "acc_addpublic")],
  [Markup.button.callback("➖ Delete", "acc_delete"), Markup.button.callback("✏️ Edit", "acc_edit")],
  [Markup.button.callback("👁 View All", "acc_viewall")],
  [Markup.button.callback("🚪 Logout Account", "acc_logout")],
  [Markup.button.callback("◀️ Back", "back_main")],
]);

export const bannedMenu = Markup.inlineKeyboard([
  [Markup.button.callback("🚫 Ban User", "ban_add"), Markup.button.callback("✅ Unban User", "ban_remove")],
  [Markup.button.callback("👁 View Banned", "ban_view")],
  [Markup.button.callback("◀️ Back", "back_main")],
]);

export const timeControlMenu = Markup.inlineKeyboard([
  [Markup.button.callback("➕ Add Time", "tc_add"), Markup.button.callback("➖ Reduce Time", "tc_reduce")],
  [Markup.button.callback("◀️ Back", "back_main")],
]);

export const backButton = Markup.inlineKeyboard([
  [Markup.button.callback("◀️ Back", "back_main")],
]);

export function botSelectKeyboard(bots: { botNumber: number; name: string }[], action: string) {
  const btns = bots.map(b => [Markup.button.callback(`Bot ${b.botNumber} — ${b.name}`, `${action}_${b.botNumber}`)]);
  btns.push([Markup.button.callback("◀️ Back", "back_main")]);
  return Markup.inlineKeyboard(btns);
}
