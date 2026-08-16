import { authApi, getToken, setToken } from "./authApi";

export async function checkAuthStatus() {
  const status = await authApi.status();
  const token = getToken();
  return {
    setup: status.setup,
    totpVerified: status.totpVerified,
    authenticated: !!token && status.setup && status.totpVerified,
    hasToken: !!token,
  };
}

export async function login(password, totpCode, deviceLabel) {
  const res = await authApi.login(password, totpCode, deviceLabel);
  setToken(res.token);
  return res;
}

export async function logout() {
  try {
    await authApi.logout();
  } catch {}
  setToken(null);
}

export async function setupPassword(password) {
  const res = await authApi.setup(password);
  if (res.error) throw new Error(res.error);
  return res;
}

export async function verifySetup(totpCode) {
  const res = await authApi.verifySetup(totpCode);
  if (res.error) throw new Error(res.error);
  return res;
}

export function getDeviceLabel() {
  const ua = navigator.userAgent;
  let os = "Unknown";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac/i.test(ua)) os = "Mac";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg/i.test(ua)) browser = "Edge";
  else if (/Chrome/i.test(ua)) browser = "Chrome";
  else if (/Firefox/i.test(ua)) browser = "Firefox";
  else if (/Safari/i.test(ua)) browser = "Safari";

  return `Daybook · ${browser} on ${os}`;
}