// pnpm admin:ocultar <G…> [--mostrar] — oculta (o vuelve a mostrar) un pass en la pantalla pública.
import { leerConfig } from "./lib/config.mjs";
import { leerPass } from "./lib/stellar.mjs";
import { ocultarConCli } from "../admin/estado.mjs";
import { titulo, ok, info, correr } from "./lib/ui.mjs";

correr(async () => {
  const cuenta = process.argv[2];
  const mostrar = process.argv.includes("--mostrar");
  if (!/^G[A-Z2-7]{55}$/.test(cuenta || "")) {
    throw new Error("Uso: pnpm admin:ocultar <cuenta G…> [--mostrar]");
  }
  const cfg = leerConfig();
  titulo(mostrar ? "Mostrar pass" : "Ocultar pass");
  const p = await leerPass(cfg, cuenta);
  if (!p) throw new Error("Esa cuenta no tiene pass sellado.");
  info(`${p.nombre} · ${p.github} · "${p.idea}"`);
  try {
    ocultarConCli(cfg, cuenta, !mostrar);
  } catch (e) {
    throw new Error(String(e.stderr || e.message).trim().split("\n").slice(-3).join(" "));
  }
  ok(mostrar ? "Visible otra vez en el mapa." : "Oculto de la pantalla pública (el registro on-chain sigue ahí).");
});
