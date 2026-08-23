import { verifyUnlockToken } from "../utils/vaultPin.js";

export function requireVaultUnlock(req, res, next) {
  // Only enforce vault unlock for vault-specific requests
  const isVaultRequest =
    req.query.section === "vault" || req.path.includes("/vault");

  if (!isVaultRequest) {
    return next(); // Not a vault request, pass through
  }

  const token = req.get("X-Vault-Token") || req.query.vault_token;
  if (!token) return res.status(401).json({ error: "vault_locked" });

  const payload = verifyUnlockToken(token);
  if (!payload || String(payload.sub) !== String(req.userId)) {
    return res.status(401).json({ error: "vault_locked" });
  }

  next();
}