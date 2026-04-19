import { Telegraf } from "telegraf";
import { getAllBots } from "./db.js";
import { createFlourite } from "./flouriteBot.js";
import { logger } from "../lib/logger.js";

const runningBots = new Map<number, Telegraf>();

export async function startAllUserBots() {
  const bots = await getAllBots();
  for (const bot of bots) {
    await startUserBot(bot.botNumber, bot.token);
  }
  logger.info({ count: bots.length }, "User bots started");
}

export async function startUserBot(botNumber: number, token: string) {
  if (runningBots.has(botNumber)) {
    await stopUserBot(botNumber);
  }
  try {
    const bot = createFlourite(token, botNumber);
    bot.launch();
    runningBots.set(botNumber, bot);
    logger.info({ botNumber }, "User bot started");
  } catch (err) {
    logger.error({ err, botNumber }, "Failed to start user bot");
  }
}

export async function stopUserBot(botNumber: number) {
  const bot = runningBots.get(botNumber);
  if (bot) {
    bot.stop();
    runningBots.delete(botNumber);
    logger.info({ botNumber }, "User bot stopped");
  }
}

export function getRunningBotCount(): number {
  return runningBots.size;
}
