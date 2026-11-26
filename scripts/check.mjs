// pnpm check — revisa que todo esté listo antes de sellar.
import { existsSync } from "node:fs";
import { RUTA_CONFIG, leerConfig, REPO_ORIGINAL, MODO_PRUEBA } from "./lib/config.mjs";
import { servidor } from "./lib/stellar.mjs";
import { detectarFuentes, esRepoOriginal } from "./lib/github.mjs";
import { titulo, ok, aviso, fallo, info, nota, concepto, correr, negrita } from "./lib/ui.mjs";

correr(async () => {
  titulo("Represent Pass · pnpm check");
  let problemas = 0;

  // 1. Node
  const mayor = Number(process.versions.node.split(".")[0]);
  if (mayor >= 22) ok(`Node ${process.versions.node}`);
  else {
    fallo(`Node ${process.versions.node}: necesitas Node 22 o superior.`);
    problemas++;
  }

  // 2. config/mapa.json
  let cfg = null;
  if (!existsSync(RUTA_CONFIG)) {
    fallo("Falta config/mapa.json. Haz `git pull` del repo original o avisa al facilitador.");
    problemas++;
  } else {
    try {
      cfg = leerConfig();
      ok(`Contrato del mapa: ${cfg.contractId}`);
    } catch (e) {
      fallo(e.message);
      problemas++;
    }
  }

  // 3. RPC de testnet
  if (cfg) {
    try {
      const server = servidor(cfg);
      const red = await server.getNetwork();
      const ultimo = await server.getLatestLedger();
      if (red.passphrase !== cfg.networkPassphrase) throw new Error("La RPC no es de testnet.");
      ok(`Conectado a la RPC de testnet (último ledger: ${ultimo.sequence})`);
      concepto("Ledger", "un 'bloque' de Stellar; se cierra uno cada ~5 segundos con las transacciones confirmadas.");
    } catch (e) {
      fallo(`No hay conexión con la RPC de testnet (${cfg.rpcUrl}): ${e.message}`);
      problemas++;
    }
  }

  // 4. Fork y usuario de GitHub
  const d = detectarFuentes();
  if (!d.origin) {
    aviso("Esta carpeta no tiene remoto `origin`. Necesitas trabajar sobre TU fork para hacer push al final.");
    problemas++;
  } else if (esRepoOriginal(d.origin) && MODO_PRUEBA) {
    aviso("MODO PRUEBA: estás en el repo original. Se puede sellar, pero no habrá commit ni push.");
  } else if (esRepoOriginal(d.origin)) {
    fallo(`Primero haz fork: tu origin apunta a ${REPO_ORIGINAL}, el repo original.`);
    nota(`Entra a https://github.com/${REPO_ORIGINAL}, pulsa "Fork" y abre el Codespace desde TU fork.`);
    concepto("Fork", "tu copia personal del repo en tu cuenta de GitHub; ahí sí puedes hacer push.");
    problemas++;
  } else {
    ok(`Trabajas en un fork: ${d.origin.dueno}/${d.origin.repo}`);
  }
  d.avisos.forEach(aviso);
  if (d.usuario) ok(`Usuario de GitHub detectado: ${negrita(d.usuario)} (${d.fuente})`);
  else aviso("No detectamos tu usuario de GitHub. `pnpm pass:sellar` te lo pedirá.");

  console.log();
  if (problemas === 0) {
    ok(negrita(`Todo listo. Edita pass.json y luego corre: pnpm pass:sellar${MODO_PRUEBA ? " --prueba" : ""}`));
  } else {
    fallo(negrita(`Hay ${problemas} cosa(s) por resolver antes de sellar.`));
    process.exitCode = 1;
  }
  info("Guía paso a paso: docs/guia-asistente.md");
});
