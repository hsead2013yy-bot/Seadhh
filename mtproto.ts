import { TelegramClient, Api } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { NewMessage, NewMessageEvent } from "telegram/events/index.js";
import { logger } from "../lib/logger.js";
import { getUserbotSession, saveUserbotSession } from "./db.js";

let client: TelegramClient | null = null;
const pendingResponses: Array<(msg: string) => void> = [];

const API_ID = parseInt(process.env["TELEGRAM_API_ID"] ?? "0");
const API_HASH = process.env["TELEGRAM_API_HASH"] ?? "";
const RESET_BOT = "ResetFluoriteKeys_Bot";

let resetBotNumericId: string | null = null;

export async function initMtproto(): Promise<void> {
  try {
    // First try env var, then fall back to DB
    const envSession = process.env["USERBOT_SESSION"];
    let sessionString: string | null = null;
    let phone: string = process.env["USERBOT_PHONE"] ?? "";

    if (envSession && envSession.trim().length > 10) {
      sessionString = envSession.trim();
      logger.info("Using userbot session from USERBOT_SESSION env var");
    } else {
      const saved = await getUserbotSession();
      if (saved?.sessionString) {
        sessionString = saved.sessionString;
        phone = saved.phone ?? phone;
        logger.info("Using userbot session from database");
      }
    }

    if (!sessionString) {
      logger.info("No userbot session found. Set USERBOT_SESSION env var or use /setup_userbot in admin bot.");
      return;
    }

    const session = new StringSession(sessionString);
    client = new TelegramClient(session, API_ID, API_HASH, {
      connectionRetries: 5,
      retryDelay: 1000,
    });
    await client.connect();
    logger.info("Userbot MTProto connected");

    // Resolve the bot entity once so we can match by numeric ID
    try {
      const entity = await client.getEntity(RESET_BOT) as any;
      resetBotNumericId = entity.id?.toString();
      logger.info({ resetBotNumericId }, "Resolved ResetFluoriteKeys_Bot ID");
    } catch (e) {
      logger.warn("Could not pre-resolve ResetFluoriteKeys_Bot entity");
    }

    // Send /start to ensure conversation is open
    try {
      await client.sendMessage(RESET_BOT, { message: "/start" });
      logger.info("Sent /start to ResetFluoriteKeys_Bot");
    } catch (e: any) {
      logger.warn({ err: e.message }, "Could not send /start to ResetFluoriteKeys_Bot");
    }

    client.addEventHandler(async (event: NewMessageEvent) => {
      try {
        const msg = event.message;
        if (!msg?.text) return;

        const senderId = msg.senderId?.toString();
        if (!senderId) return;

        let isFromResetBot = false;
        if (resetBotNumericId && senderId === resetBotNumericId) {
          isFromResetBot = true;
        } else {
          try {
            const entity = await client!.getEntity(msg.peerId as any) as any;
            const uname = (entity.username ?? "").toLowerCase();
            if (uname === RESET_BOT.toLowerCase()) {
              resetBotNumericId = senderId;
              isFromResetBot = true;
            }
          } catch (_) {}
        }

        if (!isFromResetBot) return;

        logger.info({ text: msg.text }, "Response from ResetFluoriteKeys_Bot");
        const cbs = [...pendingResponses];
        pendingResponses.length = 0;
        for (const cb of cbs) cb(msg.text);
      } catch (err) {
        logger.error({ err }, "Error handling incoming message");
      }
    }, new NewMessage({}));

  } catch (err) {
    logger.error({ err }, "Failed to init MTProto userbot");
  }
}

let pendingPhoneCodeHash: string | null = null;
let pendingPhone: string | null = null;

export async function startUserbotLogin(phone: string): Promise<void> {
  const session = new StringSession("");
  client = new TelegramClient(session, API_ID, API_HASH, {
    connectionRetries: 3,
  });
  await client.connect();
  const result = await client.invoke(new Api.auth.SendCode({
    phoneNumber: phone,
    apiId: API_ID,
    apiHash: API_HASH,
    settings: new Api.CodeSettings({}),
  })) as any;
  pendingPhoneCodeHash = result.phoneCodeHash;
  pendingPhone = phone;
}

export async function submitUserbotCode(code: string): Promise<"ok" | "2fa_needed"> {
  if (!client || !pendingPhone || !pendingPhoneCodeHash) {
    throw new Error("Login not started. Use /setup_userbot first.");
  }
  try {
    await client.invoke(new Api.auth.SignIn({
      phoneNumber: pendingPhone,
      phoneCodeHash: pendingPhoneCodeHash,
      phoneCode: code.replace(/\s/g, ""),
    }));
    const sessionStr = (client.session as StringSession).save();
    await saveUserbotSession(sessionStr, pendingPhone);
    pendingPhone = null;
    pendingPhoneCodeHash = null;
    await initMtproto();
    return "ok";
  } catch (err: any) {
    if (err.errorMessage === "SESSION_PASSWORD_NEEDED") {
      return "2fa_needed";
    }
    throw err;
  }
}

export async function submitUserbot2FA(password: string): Promise<void> {
  if (!client) throw new Error("Client not initialized.");
  await client.signInWithPassword({ apiId: API_ID, apiHash: API_HASH }, {
    password: async () => password,
    onError: async (err: Error) => { throw err; },
  });
  const sessionStr = (client.session as StringSession).save();
  await saveUserbotSession(sessionStr, pendingPhone ?? "");
  pendingPhone = null;
  pendingPhoneCodeHash = null;
  await initMtproto();
}

export async function sendToResetBot(key: string): Promise<string> {
  if (!client || !client.connected) {
    return "❌ Userbot is not configured. Set USERBOT_SESSION env var or use /setup_userbot in admin bot.";
  }

  try {
    const historyBefore = await client.invoke(new Api.messages.GetHistory({
      peer: await client.getEntity(RESET_BOT),
      limit: 1,
      offsetId: 0,
      offsetDate: 0,
      addOffset: 0,
      maxId: 0,
      minId: 0,
      hash: BigInt(0),
    })) as any;

    const lastIdBefore: number = historyBefore.messages?.[0]?.id ?? 0;

    await client.sendMessage(RESET_BOT, { message: key });
    logger.info({ key, lastIdBefore }, "Sent key to ResetFluoriteKeys_Bot");

    const deadline = Date.now() + 40000;
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 2000));

      const history = await client.invoke(new Api.messages.GetHistory({
        peer: await client.getEntity(RESET_BOT),
        limit: 5,
        offsetId: 0,
        offsetDate: 0,
        addOffset: 0,
        maxId: 0,
        minId: 0,
        hash: BigInt(0),
      })) as any;

      const msgs: any[] = history.messages ?? [];
      for (const m of msgs) {
        if (m.id > lastIdBefore && m.out === false && m.message) {
          logger.info({ text: m.message }, "Got response from ResetFluoriteKeys_Bot via polling");
          return m.message;
        }
      }
    }

    return "⏳ No response from @ResetFluoriteKeys_Bot after 40s. Try again.";
  } catch (err: any) {
    logger.error({ err }, "Failed to communicate with ResetFluoriteKeys_Bot");
    return "❌ Error: " + err.message;
  }
}

export async function getResetBotHistory(): Promise<any[]> {
  if (!client) throw new Error("Client not initialized");
  const history = await client.invoke(new Api.messages.GetHistory({
    peer: await client.getEntity(RESET_BOT),
    limit: 10,
    offsetId: 0,
    offsetDate: 0,
    addOffset: 0,
    maxId: 0,
    minId: 0,
    hash: BigInt(0),
  })) as any;
  return (history.messages ?? []).map((m: any) => ({
    id: m.id,
    out: m.out,
    message: m.message,
    date: m.date,
  }));
}

export function isUserbotConnected(): boolean {
  return client !== null && client.connected;
}
