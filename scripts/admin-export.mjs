// pnpm admin:export — exporta el CSV de evidencia sin abrir el panel.
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { RAIZ, leerConfig } from "./lib/config.mjs";
import { crearCliente, validarToken } from "../admin/github-api.mjs";
import { crearEstado, aCsv } from "../admin/estado.mjs";
import { titulo, ok, info, correr } from "./lib/ui.mjs";

correr(async () => {
  titulo("Exportar CSV · Represent Pass");
  const rutaEnv = path.join(RAIZ, ".env");
  if (existsSync(rutaEnv)) process.loadEnvFile(rutaEnv);
  const token = (process.env.GITHUB_TOKEN || "").trim();
  const cfg = leerConfig();
  const v = await validarToken(token, cfg.repoOriginal);
  ok(`Token OK (${v.usuario})`);
  const estado = await crearEstado({ cfg, gh: crearCliente(token) })();
  const dir = path.join(RAIZ, "exports");
  mkdirSync(dir, { recursive: true });
  const archivo = path.join(dir, `represent-pass-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.csv`);
  writeFileSync(archivo, "﻿" + aCsv(estado.filas));
  const c = estado.contadores;
  ok(`Forks: ${c.forks} · Sellados: ${c.sellados} · Completos: ${c.completos}`);
  info(`CSV guardado en ${path.relative(RAIZ, archivo)} (carpeta ignorada por git).`);
});
