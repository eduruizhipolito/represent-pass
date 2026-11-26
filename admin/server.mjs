// pnpm admin:panel — panel local del organizador en http://localhost:4000
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { RAIZ, leerConfig } from "../scripts/lib/config.mjs";
import { titulo, ok, aviso, fallo, info, nota, negrita } from "../scripts/lib/ui.mjs";
import { crearCliente, validarToken } from "./github-api.mjs";
import { crearEstado, aCsv, ocultarConCli } from "./estado.mjs";

const PUERTO = Number(process.env.PUERTO || 4000);
const HTML = path.join(RAIZ, "admin", "public", "index.html");
const CICLO_MS = 15_000; // el navegador pide cada 20 s; nunca recalculamos más seguido que esto

async function main() {
  titulo("Panel del organizador · Represent Pass");
  const rutaEnv = path.join(RAIZ, ".env");
  if (existsSync(rutaEnv)) process.loadEnvFile(rutaEnv);
  const token = (process.env.GITHUB_TOKEN || "").trim();
  const cfg = leerConfig();

  // 1. Validar token antes de arrancar.
  let v;
  try {
    v = await validarToken(token, cfg.repoOriginal);
  } catch (e) {
    fallo(e.message);
    process.exit(1);
  }
  ok(`Token válido. Usuario autenticado: ${negrita(v.usuario)}${v.nombre ? ` (${v.nombre})` : ""}`);
  if (v.scopes === null) nota("Scopes: token fine-grained (GitHub no informa scopes; basta con lectura pública).");
  else nota(`Scopes: ${v.scopes.length ? v.scopes.join(", ") : "(ninguno: solo lectura pública, suficiente)"}`);
  nota(`Rate limit: ${v.limite.restante}/${v.limite.total} (se reinicia ${new Date(v.limite.reinicio).toLocaleTimeString("es-PE")})`);
  if (!v.repoExiste) aviso(`El repo ${cfg.repoOriginal} aún no existe en GitHub: el panel mostrará 0 forks.`);
  ok(`Contrato: ${cfg.contractId}`);

  const gh = crearCliente(token);
  const calcular = crearEstado({ cfg, gh });
  let ultimo = null;
  let ultimoMs = 0;
  let enCurso = null;

  async function estado(forzar = false) {
    if (!forzar && ultimo && Date.now() - ultimoMs < CICLO_MS) return ultimo;
    if (!enCurso) {
      enCurso = calcular()
        .then((e) => {
          ultimo = { ...e, rateLimit: { ...gh.limite } };
          ultimoMs = Date.now();
          return ultimo;
        })
        .finally(() => (enCurso = null));
    }
    return enCurso;
  }

  const enviarJson = (res, code, obj) => {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify(obj));
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PUERTO}`);
    try {
      if (req.method === "GET" && url.pathname === "/") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(readFileSync(HTML));
      }
      if (req.method === "GET" && url.pathname === "/api/estado") {
        const e = await estado(url.searchParams.has("forzar"));
        return enviarJson(res, 200, { ...e, contrato: cfg.contractId, repo: cfg.repoOriginal, usuario: v.usuario });
      }
      if (req.method === "GET" && url.pathname === "/api/export.csv") {
        const e = await estado();
        const nombre = `represent-pass-${new Date().toISOString().slice(0, 10)}.csv`;
        res.writeHead(200, {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${nombre}"`,
        });
        return res.end("﻿" + aCsv(e.filas));
      }
      if (req.method === "POST" && url.pathname === "/api/ocultar") {
        let cuerpo = "";
        for await (const ch of req) cuerpo += ch;
        const { cuenta, oculto } = JSON.parse(cuerpo || "{}");
        if (!/^G[A-Z2-7]{55}$/.test(cuenta || "")) return enviarJson(res, 400, { error: "Cuenta inválida" });
        info(`${oculto ? "Ocultando" : "Mostrando"} ${cuenta}…`);
        try {
          ocultarConCli(cfg, cuenta, !!oculto);
        } catch (err) {
          const msg = String(err.stderr || err.message).split("\n").filter(Boolean).slice(-3).join(" ");
          fallo(msg);
          return enviarJson(res, 500, { error: msg });
        }
        ok("Listo.");
        const e = await estado(true);
        return enviarJson(res, 200, { ok: true, estado: e });
      }
      res.writeHead(404).end("No encontrado");
    } catch (err) {
      fallo(err.message);
      enviarJson(res, 500, { error: err.message });
    }
  });

  server.listen(PUERTO, "127.0.0.1", () => {
    ok(negrita(`Panel en http://localhost:${PUERTO}`));
    nota("Solo escucha en tu laptop (127.0.0.1). Ctrl+C para cerrar.");
  });
  estado().catch((e) => aviso(`Primer ciclo falló: ${e.message}`));
}

main();
