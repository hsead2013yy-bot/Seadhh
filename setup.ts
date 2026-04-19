import { Router } from "express";
import { startUserbotLogin, submitUserbotCode, submitUserbot2FA, sendToResetBot, getResetBotHistory } from "../bot/mtproto.js";

const router = Router();
const SECRET = process.env["SESSION_SECRET"] ?? "dev-secret";

function auth(req: any, res: any, next: any) {
  const ip = req.ip || req.connection.remoteAddress || "";
  const isLocal = ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
  if (!isLocal) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

router.post("/setup/start", auth, async (_req, res) => {
  try {
    const phone = process.env["USERBOT_PHONE"];
    if (!phone) return res.status(400).json({ error: "USERBOT_PHONE not set" });
    await startUserbotLogin(phone);
    res.json({ ok: true, message: `OTP sent to ${phone}` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/setup/code", auth, async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: "code required" });
    const result = await submitUserbotCode(code);
    res.json({ ok: true, result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/setup/2fa", auth, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: "password required" });
    await submitUserbot2FA(password);
    res.json({ ok: true, message: "Userbot configured successfully!" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/setup/test", auth, async (req, res) => {
  try {
    const { key } = req.body;
    if (!key) return res.status(400).json({ error: "key required" });
    const result = await sendToResetBot(key);
    res.json({ ok: true, result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/setup/history", auth, async (_req, res) => {
  try {
    const history = await getResetBotHistory();
    res.json({ ok: true, history });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
