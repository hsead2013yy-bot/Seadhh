export type ConvStep =
  | "ADD_ADMIN_ID"
  | "ADD_ADMIN_LEVEL"
  | "DELETE_ADMIN_ID"
  | "EDIT_ADMIN_ID"
  | "EDIT_ADMIN_LEVEL"
  | "ADD_BOT_TOKEN"
  | "DELETE_BOT_NUM"
  | "EDIT_BOT_ADMIN"
  | "EDIT_BOT_ADMIN_TGID"
  | "CHANGE_BOT_NUM"
  | "CHANGE_BOT_NUM_NEW"
  | "ADD_ACCOUNT_PRIVATE"
  | "ADD_ACCOUNT_PUBLIC"
  | "DELETE_ACCOUNT"
  | "EDIT_ACCOUNT"
  | "VIEW_ACCOUNTS_BOT"
  | "ADD_TIME_BOT"
  | "ADD_TIME_ACCOUNT"
  | "ADD_TIME_AMOUNT"
  | "REDUCE_TIME_BOT"
  | "REDUCE_TIME_ACCOUNT"
  | "REDUCE_TIME_AMOUNT"
  | "BAN_USER"
  | "UNBAN_USER"
  | "BROADCAST_MSG"
  | "ADMIN_BROADCAST_MSG"
  | "GET_KEY_USER"
  | "SETUP_USERBOT_PHONE"
  | "SETUP_USERBOT_CODE"
  | "SETUP_USERBOT_2FA";

export type ConvState = {
  step: ConvStep;
  data: Record<string, unknown>;
};

const states = new Map<number, ConvState>();

export function setState(userId: number, step: ConvStep, data: Record<string, unknown> = {}) {
  states.set(userId, { step, data });
}

export function getState(userId: number): ConvState | null {
  return states.get(userId) ?? null;
}

export function clearState(userId: number) {
  states.delete(userId);
}
