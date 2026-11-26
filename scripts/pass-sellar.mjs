// pnpm pass:sellar — sella tu pass en el contrato del mapa (testnet).
import path from "node:path";
import { leerConfig, MODO_PRUEBA, MAX, RAIZ, RUTA_IDENTIDAD, RUTA_SELLO, escribirJson, leerJson, linkTx, linkCuenta, REPO_ORIGINAL } from "./lib/config.mjs";
import { fondear, leerPass, sellar, leer, arg, leerTotal } from "./lib/stellar.mjs";
import { obtenerUsuarioGithub, leerOrigin, esRepoOriginal } from "./lib/github.mjs";
import { leerPassJson, cargarOCrearIdentidad, nombreRegion } from "./lib/pass.mjs";
import { titulo, ok, aviso, fallo, info, nota, concepto, correr, negrita, confirmar, verde } from "./lib/ui.mjs";

function mostrarPass(p) {
  nota(`Nombre: ${p.nombre}`);
  nota(`Región: ${nombreRegion(p.region)} · Lugar: ${p.lugar}`);
  nota(`Idea:   ${p.idea}`);
  nota(`GitHub: ${p.github} · Ledger: ${p.ledger}${p.oculto ? " · (oculto en la pantalla)" : ""}`);
}

correr(async () => {
  const cfg = leerConfig();
  if (MODO_PRUEBA) aviso("MODO PRUEBA: cuenta aparte en .represent-pass/prueba/ y usuario prueba-…; el panel lo marcará como PRUEBA.");
  titulo("Paso 1 · Revisando pass.json");
  const { datos, errores } = leerPassJson();
  if (errores.length) {
    errores.forEach((e) => fallo(e));
    throw new Error("Corrige pass.json y vuelve a correr: pnpm pass:sellar");
  }
  ok(`pass.json OK: ${datos.nombre} · ${nombreRegion(datos.region)} · ${datos.lugar}`);

  const origin = leerOrigin();
  if (esRepoOriginal(origin) && !MODO_PRUEBA) {
    throw new Error(
      `Primero haz fork: estás en el repo original (${REPO_ORIGINAL}). Haz fork en GitHub y abre el Codespace desde tu fork.`
    );
  }

  titulo("Paso 2 · Tu cuenta de Stellar");
  const { keypair, nueva } = cargarOCrearIdentidad();
  const g = keypair.publicKey();
  concepto("Cuenta", "un par de claves. La pública (G…) es tu dirección; la secreta firma y nunca se comparte.");
  if (nueva) ok(`Cuenta nueva creada: ${g}`);
  else ok(`Usando tu cuenta: ${g}`);
  nota(`La clave secreta quedó en ${path.relative(RAIZ, RUTA_IDENTIDAD).split(path.sep).join("/")} (git la ignora, no se sube).`);

  // ¿Ya selló? Leer es gratis.
  const existente = await leerPass(cfg, g);
  if (existente) {
    ok(verde("Ya sellaste tu pass. No hace falta repetir:"));
    mostrarPass(existente);
    const sello = leerJson(RUTA_SELLO);
    if (sello?.hash) info(`Transacción: ${linkTx(sello.hash)}`);
    info(MODO_PRUEBA ? "Siguiente paso: pnpm pass:cerrar --prueba" : "Siguiente paso: pnpm pass:cerrar");
    return;
  }

  titulo("Paso 3 · Tu usuario de GitHub");
  let github = await obtenerUsuarioGithub();
  if (MODO_PRUEBA) {
    const sufijo = Math.random().toString(36).slice(2, 6);
    const base = github.slice(0, MAX.github - 12).replace(/-+$/, "");
    github = `prueba-${base}-${sufijo}`;
    aviso(`MODO PRUEBA: se sellará con el usuario "${github}".`);
  }
  ok(`Usuario de GitHub: ${negrita(github)}`);

  info("Fondeando tu cuenta con Friendbot (XLM de prueba, solo testnet)…");
  const fondeada = await fondear(cfg, g);
  ok(fondeada ? "Cuenta fondeada con 10 000 XLM de prueba." : "Tu cuenta ya tenía fondos.");
  nota(`Mírala en: ${linkCuenta(g)}`);

  const pass = { ...datos, github };

  titulo("Paso 4 · Simular (leer es gratis)");
  concepto("Simular", "preguntarle a la red qué pasaría, sin firmar ni pagar. No queda registro.");

  let resultado;
  try {
    resultado = await sellar(cfg, keypair, pass, {
      alSimular: async ({ feeEstimado }) => {
        ok(`Simulación OK: el contrato aceptaría tu pass. Fee estimado: ${feeEstimado} stroops (${(feeEstimado / 1e7).toFixed(5)} XLM).`);
        titulo("Paso 5 · Firmar y enviar (escribir cuesta)");
        concepto("Firma", "con tu clave secreta pruebas que la cuenta G… autoriza esta transacción.");
        concepto("Fee", "la comisión en XLM que paga quien escribe en la red (1 XLM = 10 000 000 stroops).");
        nota("Recuerda: lo que firmes es público y permanente. Tu nombre, lugar e idea saldrán en la pantalla.");
        const si = await confirmar("¿Firmamos y enviamos tu pass a la red?");
        if (!si) throw new Error("Cancelado. No se envió nada. Cuando quieras, vuelve a correr: pnpm pass:sellar");
        info("Firmando y enviando… (tarda unos 5-10 segundos)");
      },
    });
  } catch (e) {
    if (/ya selló un pass/.test(e.message)) {
      nota(`Si eres tú desde otro Codespace, la cuenta original está en el .represent-pass/ de ese entorno.`);
    }
    throw e;
  }

  escribirJson(RUTA_SELLO, { ...resultado, cuenta: g, github });
  console.log();
  ok(negrita(verde("¡Pass sellado! Ya estás en el mapa 🇵🇪")));
  info(`Hash de la transacción: ${resultado.hash}`);
  info(`Stellar Expert (testnet): ${linkTx(resultado.hash)}`);
  nota(`Ledger ${resultado.ledger}${resultado.feeCobrado ? ` · Fee cobrado: ${resultado.feeCobrado} stroops` : ""}`);
  concepto("Evento", "el contrato emitió 'sellado'; así el mapa y el panel se enteran de tu pass.");
  const total = await leerTotal(cfg);
  info(`Passes sellados hasta ahora: ${total}`);
  console.log();
  ok(negrita(MODO_PRUEBA
    ? "Último paso: pnpm pass:cerrar --prueba (genera el archivo, sin commit ni push)"
    : "Último paso: pnpm pass:cerrar (genera tu REPRESENT_PASS.md y hace commit y push)"));
});
