export type Lang = "en" | "sq";

export const t = {
  en: {
    welcome_new: (name: string) =>
      `👋 Welcome, ${name}\n\n⚡ FLOURITE Reset System\n\n🔐 Status · 🔴 Not Authenticated\n▸ /login to get started\n▸ /help for all commands`,
    welcome_logged: (user: string) =>
      `✅ Login Successful\nWelcome, ${user} 👋\n\n▸ /fluorite to submit a reset key\n▸ /logout to sign out\n▸ /help for all commands`,
    banned: "🚫 You are banned from this bot.",
    login_prompt: "🔐 Login\n\nSend your credentials in one of these formats:\n\nLOGIN:PASSWORD\n\nor two lines:\nLOGIN\nPASSWORD\n\n🔒 Secured · /cancel to abort",
    login_already: (user: string) => `✅ You are already logged in as ${user}.\n▸ /fluorite [key] to submit a reset key`,
    login_success: (user: string) =>
      `✅ Login Successful\nWelcome, ${user} 👋\n\n▸ /fluorite [key] to submit a reset key\n▸ /logout to sign out\n▸ /help for all commands`,
    login_wrong_format: "❌ Wrong format. Send on two separate lines:\n\nLOGIN\nPASSWORD\n\nTry /login again.",
    login_not_found: "❌ Account not found.\n▸ /login to try again",
    login_wrong_pass: "❌ Wrong password.\n▸ /login to try again",
    login_expired: "❌ Your account has expired. Contact the admin.",
    logout_success: "👋 You have been logged out.\n▸ /login to get started again",
    cancelled: "❌ Cancelled.",
    not_logged: "🔴 You are not logged in.\n▸ /login",
    status_not_auth: "🔴 Status: Not Authenticated\n▸ /login to get started",
    status_expired: "🔴 Status: Session expired\n▸ /login to refresh",
    status_ok: (user: string, expiry: string) => `🟢 Status: Authenticated\n👤 Account: ${user}\n${expiry}`,
    expiry_perm: "✅ Permanent",
    expiry_date: (d: string) => `⏳ Expires: ${d}`,
    fluorite_format: "❌ Format: /fluorite [key]\nExample: /fluorite ABC123XYZ",
    fluorite_sending: "⏳ Sending key...",
    help_logged: "📋 Commands:\n\n/start — Home\n/fluorite [key] — Submit a reset key\n/status — Account status\n/logout — Sign out\n/help — This list",
    help_guest: "📋 Commands:\n\n/start — Home\n/login — Sign in to your account\n/help — This list",
    hint_logged: "ℹ️ Use /fluorite [key] to submit a reset key.\n/help for all commands.",
    hint_guest: "ℹ️ Use /login to sign in.\n/help for all commands.",
    language_menu: "🌐 Language\n\nChoose your language:",
    language_set: "✅ Language set to English.",
  },
  sq: {
    welcome_new: (name: string) =>
      `👋 Mirë se erdhe, ${name}\n\n⚡ Sistemi FLOURITE Reset\n\n🔐 Statusi · 🔴 Nuk jeni i kyçur\n▸ /login për të filluar\n▸ /help për të gjitha komandat`,
    welcome_logged: (user: string) =>
      `✅ Hyrja u krye me sukses\nMirë se erdhe, ${user} 👋\n\n▸ /fluorite për të dërguar çelës\n▸ /logout për t'u çkyçur\n▸ /help për të gjitha komandat`,
    banned: "🚫 Ju jeni bllokuar nga ky bot.",
    login_prompt: "🔐 Hyrje\n\nDërgoni kredencialet tuaja:\n\nEMRI:FJALËKALIMI\n\nose dy rreshta:\nEMRI\nFJALËKALIMI\n\n🔒 I sigurt · /cancel për të anuluar",
    login_already: (user: string) => `✅ Jeni tashmë i kyçur si ${user}.\n▸ /fluorite [çelës] për të dërguar`,
    login_success: (user: string) =>
      `✅ Hyrja u krye me sukses\nMirë se erdhe, ${user} 👋\n\n▸ /fluorite [çelës] për të dërguar çelës reseti\n▸ /logout për t'u çkyçur\n▸ /help për të gjitha komandat`,
    login_wrong_format: "❌ Format i gabuar. Dërgo në dy rreshta:\n\nEMRI\nFJALËKALIMI\n\nProvo /login përsëri.",
    login_not_found: "❌ Llogaria nuk u gjet.\n▸ /login për të provuar përsëri",
    login_wrong_pass: "❌ Fjalëkalimi është i gabuar.\n▸ /login për të provuar përsëri",
    login_expired: "❌ Llogaria juaj ka skaduar. Kontaktoni adminin.",
    logout_success: "👋 Jeni çkyçur me sukses.\n▸ /login për të filluar përsëri",
    cancelled: "❌ Anuluar.",
    not_logged: "🔴 Nuk jeni i kyçur.\n▸ /login",
    status_not_auth: "🔴 Statusi: Nuk jeni i kyçur\n▸ /login për të filluar",
    status_expired: "🔴 Statusi: Sesioni skadoi\n▸ /login për të rifilluar",
    status_ok: (user: string, expiry: string) => `🟢 Statusi: I kyçur\n👤 Llogaria: ${user}\n${expiry}`,
    expiry_perm: "✅ Përgjithmonë",
    expiry_date: (d: string) => `⏳ Skadon: ${d}`,
    fluorite_format: "❌ Format: /fluorite [çelës]\nShembull: /fluorite ABC123XYZ",
    fluorite_sending: "⏳ Po dërgohet çelësi...",
    help_logged: "📋 Komandat:\n\n/start — Kryefaqja\n/fluorite [çelës] — Dërgo çelës reseti\n/status — Statusi i llogarisë\n/logout — Çkyçu\n/help — Kjo listë",
    help_guest: "📋 Komandat:\n\n/start — Kryefaqja\n/login — Hyr në llogari\n/help — Kjo listë",
    hint_logged: "ℹ️ Përdor /fluorite [çelës] për të dërguar çelës.\n/help për të gjitha komandat.",
    hint_guest: "ℹ️ Përdor /login për të hyrë.\n/help për të gjitha komandat.",
    language_menu: "🌐 Gjuha\n\nZgjidh gjuhën tënde:",
    language_set: "✅ Gjuha u caktua në Shqip.",
  },
};

const userLangs = new Map<string, Lang>();

export function getUserLang(userId: number, botNumber: number): Lang {
  return userLangs.get(`${botNumber}:${userId}`) ?? "en";
}

export function setUserLang(userId: number, botNumber: number, lang: Lang) {
  userLangs.set(`${botNumber}:${userId}`, lang);
}
