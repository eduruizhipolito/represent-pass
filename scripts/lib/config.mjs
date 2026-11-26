// Configuración compartida por todos los scripts.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const RUTA_CONFIG = path.join(RAIZ, "config", "mapa.json");
export const RUTA_PASS = path.join(RAIZ, "pass.json");
export const DIR_LOCAL = path.join(RAIZ, ".represent-pass"); // ignorado por git

// Modo de prueba del facilitador (no documentado en el README): permite sellar desde el
// repo original con una cuenta aparte, usuario "prueba-…" y sin commit ni push.
export const MODO_PRUEBA = process.argv.includes("--prueba") || process.env.REPRESENT_PRUEBA === "1";
const DIR_TRABAJO = MODO_PRUEBA ? path.join(DIR_LOCAL, "prueba") : DIR_LOCAL;

export const RUTA_IDENTIDAD = path.join(DIR_TRABAJO, "identidad.json");
export const RUTA_SELLO = path.join(DIR_TRABAJO, "sello.json");
export const RUTA_SIMULADOS = path.join(DIR_LOCAL, "simulados.json");
export const RUTA_MD = MODO_PRUEBA ? path.join(DIR_TRABAJO, "REPRESENT_PASS.md") : path.join(RAIZ, "REPRESENT_PASS.md");

/** Usuarios de GitHub que el panel marca como PRUEBA. */
export const esUsuarioPrueba = (u) => /^(prueba|sim)-/.test(u || "");

export const REPO_ORIGINAL = "eduruizhipolito/represent-pass";
export const FRIENDBOT = "https://friendbot.stellar.org";
export const EXPLORER = "https://stellar.expert/explorer/testnet";

export const MAX = { nombre: 32, lugar: 32, idea: 120, github: 39 };

export const REGIONES = [
  "amazonas", "ancash", "apurimac", "arequipa", "ayacucho", "cajamarca", "callao",
  "cusco", "huancavelica", "huanuco", "ica", "junin", "la_libertad", "lambayeque",
  "lima", "loreto", "madre_de_dios", "moquegua", "pasco", "piura", "puno",
  "san_martin", "tacna", "tumbes", "ucayali", "extranjero",
];

const POR_DEFECTO = {
  red: "testnet",
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  contractId: "",
  adminIdentidad: "admin",
  repoOriginal: REPO_ORIGINAL,
};

export function leerConfig({ exigirContrato = true } = {}) {
  let cfg = { ...POR_DEFECTO };
  if (existsSync(RUTA_CONFIG)) {
    cfg = { ...cfg, ...JSON.parse(readFileSync(RUTA_CONFIG, "utf8")) };
  }
  if (exigirContrato && !/^C[A-Z2-7]{55}$/.test(cfg.contractId || "")) {
    throw new Error(
      "config/mapa.json no tiene un CONTRACT_ID válido. El facilitador debe correr `pnpm admin:deploy` (o haz `git pull` del repo original)."
    );
  }
  return cfg;
}

export function guardarConfig(cfg) {
  mkdirSync(path.dirname(RUTA_CONFIG), { recursive: true });
  writeFileSync(RUTA_CONFIG, JSON.stringify(cfg, null, 2) + "\n");
}

export function asegurarDirLocal() {
  mkdirSync(DIR_LOCAL, { recursive: true });
}

export function leerJson(ruta, porDefecto = null) {
  if (!existsSync(ruta)) return porDefecto;
  return JSON.parse(readFileSync(ruta, "utf8"));
}

export function escribirJson(ruta, datos) {
  mkdirSync(path.dirname(ruta), { recursive: true });
  writeFileSync(ruta, JSON.stringify(datos, null, 2) + "\n");
}

/** Largo en caracteres (no bytes), igual que el contrato: "ñ" cuenta 1. */
export function largo(s) {
  return [...s].length;
}

export const linkTx = (hash) => `${EXPLORER}/tx/${hash}`;
export const linkCuenta = (g) => `${EXPLORER}/account/${g}`;
export const linkContrato = (c) => `${EXPLORER}/contract/${c}`;
