#!/usr/bin/env node
// Una sola vez (o al regenerar): token de usuario del Explorador -> token de PÁGINA que no caduca. Igual que `npm run instagram:setup` de Gran Invento.
// Lee META_USER_TOKEN de ~/.chris-en-euros/env y la app de Meta de META_APP_PATH. Guarda ~/.chris-en-euros/instagram.json (600).
import { readFileSync, writeFileSync, mkdirSync, chmodSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
const CFG = join(homedir(), ".chris-en-euros"), GRAPH = "https://graph.facebook.com/v23.0";
const env = existsSync(join(CFG, "env")) ? Object.fromEntries(readFileSync(join(CFG, "env"), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })) : {};
const E = { ...env, ...process.env };
async function g(path, params) { const u = new URL(GRAPH + path); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); const r = await fetch(u); const b = await r.json(); if (!r.ok) throw new Error(`${path}: ${JSON.stringify(b)}`); return b; }
try {
  if (!E.META_USER_TOKEN) throw new Error(`Falta META_USER_TOKEN en ${join(CFG, "env")}`);
  const { app_id, app_secret } = JSON.parse(readFileSync(E.META_APP_PATH || (existsSync(join(CFG, "meta-app.json")) ? join(CFG, "meta-app.json") : "/Users/christian/Documents/gran-invento-engine/secrets/meta-app.json"), "utf8"));
  const long = (await g("/oauth/access_token", { grant_type: "fb_exchange_token", client_id: app_id, client_secret: app_secret, fb_exchange_token: E.META_USER_TOKEN })).access_token;
  const pages = (await g("/me/accounts", { fields: "id,name,access_token,instagram_business_account", limit: "100", access_token: long })).data ?? [];
  const m = pages.filter((p) => p.name.toLowerCase() === "chris en euros");
  if (m.length !== 1) throw new Error(`Esperaba 1 página "Chris en euros" y hay ${m.length}.`);
  const p = m[0]; if (!p.instagram_business_account?.id) throw new Error("La página no tiene Instagram vinculado.");
  const dbg = await g("/debug_token", { input_token: p.access_token, access_token: `${app_id}|${app_secret}` });
  mkdirSync(CFG, { recursive: true });
  const out = join(CFG, "instagram.json");
  writeFileSync(out, JSON.stringify({ ig_user_id: p.instagram_business_account.id, page_id: p.id, access_token: p.access_token }, null, 2)); chmodSync(out, 0o600);
  console.log(`OK: "${p.name}" (${p.id}) -> Instagram ${p.instagram_business_account.id}. expires_at=${dbg.data?.expires_at} (0 = no caduca). Guardado en ${out}`);
} catch (e) { console.error("ERROR:", e.message); process.exit(1); }
