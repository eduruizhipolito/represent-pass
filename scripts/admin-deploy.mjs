// pnpm admin:deploy — compila, testea y despliega mapa_represent en testnet.
// Usa la identidad admin de la Stellar CLI y escribe el CONTRACT_ID en config/mapa.json.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { existsSync } from "node:fs";
import { RAIZ, leerConfig, guardarConfig, linkContrato } from "./lib/config.mjs";
import { titulo, ok, info, correr, aviso } from "./lib/ui.mjs";

const DIR_CONTRATO = path.join(RAIZ, "contracts", "mapa_represent");
const MANIFEST = path.join(DIR_CONTRATO, "Cargo.toml");
const WASM = path.join(DIR_CONTRATO, "target", "wasm32v1-none", "release", "mapa_represent.wasm");

function sh(cmd, args, { cwd = RAIZ, capturar = false } = {}) {
  const r = execFileSync(cmd, args, {
    cwd,
    stdio: capturar ? ["ignore", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  return capturar ? r.trim() : "";
}

correr(async () => {
  const cfg = leerConfig({ exigirContrato: false });
  const identidad = process.argv[2] || cfg.adminIdentidad || "admin";

  titulo("1/4 Tests del contrato");
  sh("cargo", ["test", "--manifest-path", MANIFEST]);
  ok("Tests en verde");

  titulo("2/4 Compilando a WebAssembly");
  sh("stellar", ["contract", "build", "--manifest-path", MANIFEST]);
  if (!existsSync(WASM)) throw new Error(`No se encontró el wasm en ${WASM}`);
  ok(`Wasm listo: ${path.relative(RAIZ, WASM)}`);

  titulo(`3/4 Identidad admin "${identidad}"`);
  let admin;
  try {
    admin = sh("stellar", ["keys", "address", identidad], { capturar: true });
  } catch {
    throw new Error(
      `No existe la identidad "${identidad}" en la Stellar CLI. Créala con: stellar keys generate ${identidad} --network testnet --fund`
    );
  }
  try {
    sh("stellar", ["keys", "fund", identidad, "--network", "testnet"], { capturar: true });
  } catch {
    aviso("No se pudo fondear (probablemente ya tiene fondos). Continuamos.");
  }
  ok(`Admin: ${admin}`);

  titulo("4/4 Desplegando en testnet");
  const contractId = sh(
    "stellar",
    ["contract", "deploy", "--wasm", WASM, "--source-account", identidad, "--network", "testnet", "--", "--admin", admin],
    { capturar: true }
  )
    .split(/\s+/)
    .filter((l) => /^C[A-Z2-7]{55}$/.test(l))
    .pop();
  if (!contractId) throw new Error("El deploy no devolvió un CONTRACT_ID.");

  guardarConfig({
    ...cfg,
    contractId,
    admin,
    adminIdentidad: identidad,
    desplegado: new Date().toISOString(),
  });
  ok(`CONTRACT_ID: ${contractId}`);
  info(`Stellar Expert: ${linkContrato(contractId)}`);
  info("Guardado en config/mapa.json. Haz commit y push a main para que los forks y el mapa lo usen.");
});
