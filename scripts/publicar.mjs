#!/usr/bin/env node
// Publica carruseles en @chris.en.euros (Facebook Login: token de página que no caduca), igual que Gran Invento.
// En GitHub Actions lee INSTAGRAM_USER_ID e INSTAGRAM_ACCESS_TOKEN de los secrets; en local, de ~/.chris-en-euros/instagram.json.
//   node scripts/publicar.mjs <carpeta> [--go] [--sin-ubicacion]    (sin --go: solo vista previa)
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GRAPH = "https://graph.facebook.com/v23.0";
const BASE = process.env.IMAGE_BASE_URL || "https://chrisbecerraworking.github.io/chris-en-euros-media";

function creds() {
  if (process.env.INSTAGRAM_USER_ID && process.env.INSTAGRAM_ACCESS_TOKEN) return { ig: process.env.INSTAGRAM_USER_ID, token: process.env.INSTAGRAM_ACCESS_TOKEN };
  const p = join(homedir(), ".chris-en-euros", "instagram.json");
  if (!existsSync(p)) throw new Error("Faltan credenciales: secrets INSTAGRAM_USER_ID/INSTAGRAM_ACCESS_TOKEN o ~/.chris-en-euros/instagram.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  return { ig: j.ig_user_id, token: j.access_token };
}
async function g(method, path, params) {
  const url = new URL(GRAPH + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { method });
  const body = await res.json();
  if (!res.ok) throw new Error(`Graph ${method} ${path}: ${JSON.stringify(body)}`);
  return body;
}
function readPost(folder) {
  const dir = join(ROOT, folder);
  const pie = readFileSync(join(dir, "pie.md"), "utf8");
  const cap = pie.split("## Pie")[1]?.split("## Hashtags")[0]?.trim();
  const tags = pie.split("## Hashtags")[1]?.split("\n").map((l) => l.trim()).find((l) => l.startsWith("#"));
  const files = readdirSync(dir).filter((f) => /^lamina-\d+\.png$/.test(f)).sort();
  if (!cap || !files.length) throw new Error(`No hay pie o láminas en ${dir}`);
  return { caption: `${cap}\n\n${tags ?? ""}`.trim(), files };
}
async function findLocation(token, name) {
  try {
    const r = await g("GET", "/search", { type: "place", q: name, center: "40.4168,-3.7038", distance: "20000", fields: "id,name", limit: "5", access_token: token });
    const hit = (r.data ?? []).find((p) => p.name.toLowerCase() === name.toLowerCase()) ?? r.data?.[0];
    return hit ? { id: hit.id, name: hit.name } : null;
  } catch (e) { console.warn("Ubicación no disponible:", e.message); return null; }
}
const [folder, ...flags] = process.argv.slice(2);
if (!folder) { console.log("Uso: node scripts/publicar.mjs <carpeta> [--go] [--sin-ubicacion]"); process.exit(0); }
try {
  const { ig, token } = creds();
  const { caption, files } = readPost(folder);
  const urls = files.map((f) => `${BASE}/${folder}/${f}`);
  const loc = process.env.LOCATION_ID ? { id: process.env.LOCATION_ID, name: process.env.LOCATION_NAME || "ubicación" } : null; // La búsqueda de lugares de la API está obsoleta: solo se usa si hay un LOCATION_ID conocido.
  console.log("--- VISTA PREVIA ---\nLáminas:\n" + urls.join("\n") + "\nUbicación:", loc ? `${loc.name} (${loc.id})` : "(ninguna)", "\nPie:\n" + caption + "\n--------------------");
  if (!flags.includes("--go")) { console.log("Vista previa. No se ha publicado nada. Añade --go solo con el \"envíalo\" de Christian."); process.exit(0); }
  const kids = [];
  for (const u of urls) kids.push((await g("POST", `/${ig}/media`, { image_url: u, is_carousel_item: "true", access_token: token })).id);
  const params = { media_type: "CAROUSEL", children: kids.join(","), caption, access_token: token };
  if (loc) params.location_id = loc.id;
  const container = (await g("POST", `/${ig}/media`, params)).id;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const st = (await g("GET", `/${container}`, { fields: "status_code", access_token: token })).status_code;
    console.log("estado:", st);
    if (st === "FINISHED") { const pub = await g("POST", `/${ig}/media_publish`, { creation_id: container, access_token: token }); console.log("PUBLICADO:", pub.id); process.exit(0); }
    if (st === "ERROR") throw new Error("El contenedor falló.");
  }
  throw new Error("Tiempo agotado.");
} catch (e) { console.error("ERROR:", e.message); process.exit(1); }
