// pnpm mapa — sirve el mapa público en http://localhost:5173 (mismo contenido que GitHub Pages).
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { RAIZ, RUTA_CONFIG } from "./lib/config.mjs";
import { ok, nota } from "./lib/ui.mjs";

const PUERTO = Number(process.env.PUERTO || 5173);
const DIR = path.join(RAIZ, "frontend");
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

http
  .createServer(async (req, res) => {
    let ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (ruta === "/") ruta = "/index.html";
    const archivo = ruta === "/config.json" ? RUTA_CONFIG : path.join(DIR, path.normalize(ruta));
    if (!archivo.startsWith(DIR) && archivo !== RUTA_CONFIG) return res.writeHead(403).end();
    try {
      const datos = await readFile(archivo);
      res.writeHead(200, { "Content-Type": (TIPOS[path.extname(archivo)] || "application/octet-stream") + "; charset=utf-8", "Cache-Control": "no-store" });
      res.end(datos);
    } catch {
      res.writeHead(404).end("No encontrado");
    }
  })
  .listen(PUERTO, () => {
    ok(`Mapa en http://localhost:${PUERTO}`);
    nota("Es la misma página que se publica en GitHub Pages. Ctrl+C para cerrar.");
  });
