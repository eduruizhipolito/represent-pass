// pnpm pass:cerrar — genera REPRESENT_PASS.md y hace commit y push a tu fork.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { leerConfig, MODO_PRUEBA, RAIZ, RUTA_MD, RUTA_SELLO, leerJson, escribirJson, linkTx } from "./lib/config.mjs";
import { leerPass, buscarSellos } from "./lib/stellar.mjs";
import { cargarIdentidad, escribirMarkdown } from "./lib/pass.mjs";
import { leerOrigin, esRepoOriginal } from "./lib/github.mjs";
import { titulo, ok, aviso, fallo, info, nota, concepto, correr, negrita, confirmar, cian } from "./lib/ui.mjs";

function git(args) {
  return execFileSync("git", args, { cwd: RAIZ, stdio: "inherit" });
}

correr(async () => {
  const cfg = leerConfig();
  titulo("Represent Pass · pnpm pass:cerrar");

  const kp = cargarIdentidad();
  if (!kp) throw new Error("No encontramos tu cuenta en .represent-pass/. Primero corre: pnpm pass:sellar");
  const pass = await leerPass(cfg, kp.publicKey());
  if (!pass) throw new Error("Tu pass todavía no está sellado on-chain. Corre: pnpm pass:sellar");

  // Hash de la transacción: del archivo local o, si no está, de los eventos `sellado`.
  let sello = leerJson(RUTA_SELLO);
  if (!sello?.hash) {
    info("Buscando tu transacción en los eventos del contrato…");
    const encontrados = await buscarSellos(cfg, pass.ledger);
    const s = encontrados[pass.viajero];
    if (s) {
      sello = { hash: s.hash, ledger: s.ledger, fecha: s.fecha };
      escribirJson(RUTA_SELLO, { ...sello, cuenta: pass.viajero, github: pass.github });
    } else {
      aviso("No encontramos el hash de tu transacción; el archivo lo indicará.");
      sello = { hash: null, ledger: pass.ledger, fecha: new Date().toISOString() };
    }
  }

  escribirMarkdown(RUTA_MD, { pass, hash: sello.hash, ledger: pass.ledger, fecha: sello.fecha });
  if (MODO_PRUEBA) {
    ok(`MODO PRUEBA: REPRESENT_PASS.md generado en ${path.relative(RAIZ, RUTA_MD)} (sin clave secreta).`);
    if (sello.hash) nota(linkTx(sello.hash));
    aviso("MODO PRUEBA: no se hace commit ni push. Deja pass.json como estaba antes de cualquier commit:");
    nota("git checkout -- pass.json");
    return;
  }
  ok("REPRESENT_PASS.md generado en la raíz del repo (sin tu clave secreta).");
  if (sello.hash) nota(linkTx(sello.hash));

  titulo("Cierre: commit y push a tu fork");
  concepto("Commit", "una 'foto' de tus cambios con un mensaje; queda en la historia de Git.");
  concepto("Push", "subir tus commits a tu fork en GitHub. Esa es tu evidencia: Git, como la blockchain, solo agrega.");

  const mensaje = `Represent Pass sellado: ${pass.nombre}`;
  const comandos = [
    "git add pass.json REPRESENT_PASS.md",
    `git commit -m "${mensaje.replace(/"/g, '\\"')}"`,
    "git push",
  ];
  console.log();
  comandos.forEach((c) => console.log("  " + cian(c)));
  console.log();

  const origin = leerOrigin();
  if (esRepoOriginal(origin)) {
    aviso("Tu origin es el repo original: el push fallará. Haz fork y corre esto desde tu fork.");
    return;
  }

  if (!(await confirmar("¿Los ejecutamos ahora?"))) {
    info("Listo. Copia y pega los tres comandos de arriba cuando quieras.");
    return;
  }

  try {
    git(["add", "pass.json", "REPRESENT_PASS.md"]);
    try {
      git(["commit", "-m", mensaje]);
    } catch {
      aviso("git commit no hizo nada o falló (¿ya habías hecho commit?). Seguimos con el push.");
      nota('Si dice "Please tell me who you are", corre: git config user.name "Tu Nombre" y git config user.email "tu@correo"');
    }
    git(["push"]);
  } catch (e) {
    fallo("El push falló. Revisa el mensaje de arriba.");
    nota("Fuera de Codespaces quizá debas iniciar sesión: gh auth login, o usar un token personal.");
    throw new Error("No se completó el push.");
  }
  console.log();
  ok(negrita("¡Listo! Commit y push hechos. Ya cuentas como Completo en el panel del organizador 🎉"));
  if (origin?.dueno) info(`Tu fork: https://github.com/${origin.dueno}/${origin.repo}`);
});
