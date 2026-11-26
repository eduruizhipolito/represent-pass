// Utilidades de consola: colores, títulos y preguntas S/n.
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

const usarColor = stdout.isTTY && !process.env.NO_COLOR;
const c = (codigo) => (t) => (usarColor ? `\x1b[${codigo}m${t}\x1b[0m` : String(t));

export const negrita = c("1");
export const verde = c("32");
export const amarillo = c("33");
export const rojo = c("31");
export const cian = c("36");
export const gris = c("90");

export const ok = (t) => console.log(`${verde("✔")} ${t}`);
export const aviso = (t) => console.log(`${amarillo("⚠")} ${t}`);
export const fallo = (t) => console.log(`${rojo("✖")} ${t}`);
export const info = (t) => console.log(`${cian("›")} ${t}`);
export const nota = (t) => console.log(gris(`  ${t}`));

export function titulo(t) {
  console.log("\n" + negrita(cian(`== ${t} ==`)));
}

/** Explica un concepto nuevo en una línea, en gris. */
export function concepto(termino, explicacion) {
  console.log(gris(`  💡 ${termino}: ${explicacion}`));
}

export async function preguntar(texto) {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    return (await rl.question(texto)).trim();
  } finally {
    rl.close();
  }
}

/** Pregunta S/n. Enter = sí. */
export async function confirmar(texto, porDefecto = true) {
  if (!stdin.isTTY) return porDefecto;
  const r = (await preguntar(`${texto} ${porDefecto ? "(S/n)" : "(s/N)"} `)).toLowerCase();
  if (r === "") return porDefecto;
  return ["s", "si", "sí", "y", "yes"].includes(r);
}

/** Ejecuta main() y muestra errores en español sin stack trace feo. */
export function correr(main) {
  main().catch((e) => {
    console.log();
    fallo(e?.message || String(e));
    if (process.env.DEBUG) console.error(e);
    process.exit(1);
  });
}
