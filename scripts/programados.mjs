#!/usr/bin/env node
// Publica las entradas de programacion.json cuya hora ya pasó y que aún no están publicadas.
// Lo ejecuta el workflow "Publicaciones programadas" cada 30 minutos. Con --dry solo muestra qué publicaría.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(ROOT, "programacion.json");
const dry = process.argv.includes("--dry");
const data = JSON.parse(readFileSync(FILE, "utf8"));
const now = new Date();
let changed = false;
for (const p of data.publicaciones) {
  if (p.publicado) continue;
  if (new Date(p.publicar_en) > now) { console.log(`Pendiente: ${p.carpeta} (${p.publicar_en})`); continue; }
  console.log(`${dry ? "[dry] Publicaría" : "Publicando"}: ${p.carpeta}`);
  if (dry) continue;
  const r = spawnSync("node", [join(ROOT, "scripts", "publicar.mjs"), p.carpeta, "--go"], { encoding: "utf8", env: process.env });
  process.stdout.write(r.stdout ?? ""); process.stderr.write(r.stderr ?? "");
  const m = /PUBLICADO:\s*(\d+)/.exec(r.stdout ?? "");
  if (r.status === 0 && m) { p.publicado = true; p.media_id = m[1]; p.publicado_el = now.toISOString(); changed = true; }
  else { console.error(`FALLÓ ${p.carpeta}; se reintentará en la próxima ejecución.`); process.exitCode = 1; break; }
}
if (changed) writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
