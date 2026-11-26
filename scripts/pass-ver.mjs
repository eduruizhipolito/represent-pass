// pnpm pass:ver — solo lectura: tu pass on-chain y el total.
import { leerConfig, MODO_PRUEBA, RUTA_SELLO, leerJson, linkTx } from "./lib/config.mjs";
import { leerPass, leerTotal } from "./lib/stellar.mjs";
import { cargarIdentidad, nombreRegion } from "./lib/pass.mjs";
import { titulo, ok, aviso, info, nota, concepto, correr, negrita } from "./lib/ui.mjs";

correr(async () => {
  const cfg = leerConfig();
  titulo("Represent Pass · pnpm pass:ver" + (MODO_PRUEBA ? " (MODO PRUEBA)" : ""));
  concepto("Leer", "es gratis: se simula en la RPC, sin firmar ni pagar fee.");

  const total = await leerTotal(cfg);
  ok(`Passes sellados en el mapa: ${negrita(total)}`);

  const kp = cargarIdentidad();
  if (!kp) {
    aviso("Todavía no tienes cuenta. Corre: pnpm pass:sellar");
    return;
  }
  const p = await leerPass(cfg, kp.publicKey());
  if (!p) {
    aviso(`Tu cuenta ${kp.publicKey()} aún no sella su pass. Corre: pnpm pass:sellar`);
    return;
  }
  ok("Tu pass on-chain:");
  nota(`Nombre: ${p.nombre}`);
  nota(`Región: ${nombreRegion(p.region)} · Lugar: ${p.lugar}`);
  nota(`Idea:   ${p.idea}`);
  nota(`GitHub: ${p.github}`);
  nota(`Cuenta: ${p.viajero}`);
  nota(`Ledger: ${p.ledger}${p.oculto ? " · oculto en la pantalla pública" : ""}`);
  const sello = leerJson(RUTA_SELLO);
  if (sello?.hash) info(`Transacción: ${linkTx(sello.hash)}`);
});
