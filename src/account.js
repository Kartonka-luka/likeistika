import { supabaseConfig } from "./supabase-config.js";

const LOCAL_KEY = "likeistika:watched";
const SESSION_KEY = "likeistika:supabase-session";

let currentUser = null;
let session = readSession();
/** @type {Map<string, string>} itemKey -> ISO date */
let watched = new Map();
const listeners = new Set();

function emit() {
  for (const fn of listeners) fn();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getCurrentUser = () => currentUser;
export const isWatched = (key) => watched.has(key);
export const getWatchedMap = () => watched;

export function displayName(user = currentUser) {
  if (!user) return "";
  return user.name || user.user_metadata?.full_name || (user.email ? user.email.split("@")[0] : "Ликеист");
}

function getConfig() {
  const url = String(supabaseConfig.url || "").trim().replace(/\/+$/, "");
  const anonKey = String(supabaseConfig.anonKey || "").trim();
  if (!url || !anonKey) {
    throw new Error("Сначала подключите бесплатный проект Supabase — настройки пока не заполнены.");
  }
  try {
    new URL(url);
  } catch {
    throw new Error("Проверьте адрес проекта Supabase в файле настроек.");
  }
  return { url, anonKey };
}

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

function saveSession(value) {
  session = value;
  if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
  else localStorage.removeItem(SESSION_KEY);
}

function readLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    return new Map(Object.entries(raw).filter(([k, v]) => typeof k === "string" && typeof v === "string"));
  } catch {
    return new Map();
  }
}

function writeLocal(map) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(Object.fromEntries(map)));
  } catch {
    console.warn("Не удалось сохранить историю в этом браузере.");
  }
}

async function request(path, { method = "GET", body, token, headers = {} } = {}) {
  const { url, anonKey } = getConfig();
  const response = await fetch(`${url}${path}`, {
    method,
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token || anonKey}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = data?.msg || data?.message || data?.error_description || data?.error || `HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function authRequest(path, options = {}) {
  return request(`/auth/v1${path}`, options, true);
}

async function tableRequest(path, options = {}) {
  return request(`/rest/v1/watched_items${path}`, options, false);
}

async function refreshSession() {
  if (!session?.refresh_token) return null;
  const refreshed = await authRequest("/token?grant_type=refresh_token", {
    method: "POST",
    body: { refresh_token: session.refresh_token },
  });
  saveSession({ ...refreshed, expires_at: Date.now() + refreshed.expires_in * 1000 });
  return session;
}

async function activeSession() {
  if (!session) return null;
  if (session.expires_at && session.expires_at < Date.now() + 60_000) {
    try {
      await refreshSession();
    } catch (error) {
      if (error.status === 400 || error.status === 401) {
        saveSession(null);
        currentUser = null;
        return null;
      }
      throw error;
    }
  }
  return session;
}

async function getUser() {
  const active = await activeSession();
  if (!active?.access_token) return null;
  try {
    return await authRequest("/user", { token: active.access_token });
  } catch (error) {
    if (error.status === 401) {
      const refreshed = await refreshSession();
      return refreshed ? authRequest("/user", { token: refreshed.access_token }) : null;
    }
    throw error;
  }
}

function itemsToMap(items) {
  return new Map((items || []).map((item) => [item.item_key, item.watched_at]));
}

async function loadRemote() {
  const local = readLocal();
  try {
    const active = await activeSession();
    if (!active) throw new Error("Войдите в аккаунт, чтобы загрузить историю.");
    if (local.size) {
      await tableRequest("?on_conflict=user_id,item_key", {
        method: "POST",
        token: active.access_token,
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: [...local.keys()].map((itemKey) => ({ user_id: currentUser.id, item_key: itemKey })),
      });
    }
    const rows = await tableRequest("?select=item_key,watched_at&order=watched_at.desc", {
      token: active.access_token,
    });
    watched = itemsToMap(rows);
    if (local.size) localStorage.removeItem(LOCAL_KEY);
  } catch (err) {
    console.warn("Не удалось загрузить историю просмотров", err);
    watched = local;
  }
  emit();
}

async function applyUser(user) {
  const changed = (user?.id || null) !== (currentUser?.id || null);
  currentUser = user || null;
  if (!changed) {
    emit();
    return;
  }
  if (currentUser) await loadRemote();
  else {
    watched = readLocal();
    emit();
  }
}

async function handleAuthCallback() {
  const search = new URLSearchParams(window.location.search);
  const tokenHash = search.get("token_hash");
  const verificationType = search.get("type");
  if (tokenHash && verificationType) {
    const result = await authRequest("/verify", {
      method: "POST",
      body: { token_hash: tokenHash, type: verificationType },
    });
    if (result.access_token) {
      saveSession({ ...result, expires_at: Date.now() + result.expires_in * 1000 });
    }
    window.history.replaceState({}, document.title, window.location.pathname);
    return { type: verificationType === "recovery" ? "recovery" : "confirmation" };
  }

  const queryError = search.get("error_description");
  if (queryError) {
    window.history.replaceState({}, document.title, window.location.pathname);
    return { type: "error", message: queryError };
  }

  const params = new URLSearchParams(window.location.hash.slice(1));
  const errorDescription = params.get("error_description");
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const type = params.get("type");
  if (errorDescription) {
    window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    return { type: "error", message: errorDescription };
  }
  if (!accessToken || !refreshToken) return null;

  saveSession({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: Date.now() + Number(params.get("expires_in") || 3600) * 1000,
  });
  window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
  if (type === "recovery") return { type: "recovery" };
  if (type === "signup" || type === "email") return { type: "confirmation" };
  return null;
}

export async function initAccount() {
  watched = readLocal();
  let callback = null;
  try {
    callback = await handleAuthCallback();
    await applyUser(await getUser());
  } catch (err) {
    callback = callback || { type: "error", message: friendlyError(err) };
    if (err.status === 401) saveSession(null);
  }
  return callback;
}

export async function doLogin(email, password) {
  const result = await authRequest("/token?grant_type=password", {
    method: "POST",
    body: { email, password },
  });
  saveSession({ ...result, expires_at: Date.now() + result.expires_in * 1000 });
  await applyUser(result.user);
  return result.user;
}

export async function doSignup(name, email, password) {
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const result = await authRequest(`/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    body: { email, password, data: { full_name: name } },
  });
  if (result.access_token) {
    saveSession({ ...result, expires_at: Date.now() + result.expires_in * 1000 });
    await applyUser(result.user);
  }
  return {
    ...result.user,
    email,
    name,
    emailVerified: Boolean(result.user?.email_confirmed_at),
    confirmedAt: result.user?.email_confirmed_at || null,
  };
}

export async function doLogout() {
  const active = await activeSession();
  try {
    if (active) await authRequest("/logout", { method: "POST", token: active.access_token });
  } finally {
    saveSession(null);
    await applyUser(null);
  }
}

export async function doRecover(email) {
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  await authRequest(`/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    body: { email },
  });
}

export async function doSetPassword(password) {
  const active = await activeSession();
  if (!active) throw new Error("Ссылка для смены пароля недействительна или устарела. Запросите новую.");
  const user = await authRequest("/user", {
    method: "PUT",
    token: active.access_token,
    body: { password },
  });
  await applyUser(user);
  return user;
}

export async function setWatched(key, value) {
  if (!key) return false;
  const prev = watched.get(key);
  const next = new Map(watched);
  if (value) next.set(key, new Date().toISOString());
  else next.delete(key);
  watched = next;
  emit();

  if (!currentUser) {
    writeLocal(watched);
    return true;
  }
  try {
    const active = await activeSession();
    if (!active) throw new Error("Сеанс истёк. Войдите снова.");
    const filter = `?user_id=eq.${encodeURIComponent(currentUser.id)}&item_key=eq.${encodeURIComponent(key)}`;
    if (value) {
      await tableRequest("?on_conflict=user_id,item_key", {
        method: "POST",
        token: active.access_token,
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: { user_id: currentUser.id, item_key: key, watched_at: new Date().toISOString() },
      });
    } else {
      await tableRequest(filter, {
        method: "DELETE",
        token: active.access_token,
        headers: { Prefer: "return=minimal" },
      });
    }
    return true;
  } catch (err) {
    console.warn("Не удалось сохранить отметку", err);
    const reverted = new Map(watched);
    if (prev) reverted.set(key, prev);
    else reverted.delete(key);
    watched = reverted;
    emit();
    return false;
  }
}

export function friendlyError(err) {
  if (err.message?.includes("настройки пока не заполнены")) return err.message;
  if (err.status === 400 || err.status === 401) {
    if (/confirm|verified/i.test(err.message || "")) return "Подтвердите email по ссылке из письма.";
    return "Проверьте email и пароль.";
  }
  if (err.status === 409 || /already registered/i.test(err.message || "")) {
    return "Этот email уже зарегистрирован. Попробуйте войти.";
  }
  if (err.status === 422) return "Проверьте email и пароль (не короче 8 символов).";
  if (err.status === 429) return "Слишком много попыток. Попробуйте через несколько минут.";
  if (err.message) return err.message;
  return "Ошибка сети. Проверьте подключение к интернету.";
}
