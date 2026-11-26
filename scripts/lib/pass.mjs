// pass.json, identidad local y REPRESENT_PASS.md.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import {
  RUTA_PASS, RUTA_IDENTIDAD, REGIONES, MAX, largo, leerJson, escribirJson, linkTx, linkCuenta,
} from "./config.mjs";

/** Lee y valida pass.json. Devuelve { datos, errores[] }. */
export function leerPassJson() {
  if (!existsSync(RUTA_PASS)) return { datos: null, errores: ["No existe pass.json en la raíz del repo."] };
  let crudo;
  try {
    crudo = JSON.parse(readFileSync(RUTA_PASS, "utf8"));
  } catch (e) {
    return { datos: null, errores: [`pass.json no es JSON válido: ${e.message}. Revisa comas y comillas.`] };
  }
  const errores = [];
  const datos = {};
  for (const campo of ["nombre", "region", "lugar", "idea"]) {
    const v = typeof crudo[campo] === "string" ? crudo[campo].trim().replace(/\s+/g, " ") : "";
    datos[campo] = v;
    if (!v) errores.push(`"${campo}" está vacío.`);
    else if (/TODO/i.test(v)) errores.push(`"${campo}" todavía tiene un TODO. Reemplázalo con tu dato.`);
  }
  datos.region = datos.region.toLowerCase();
  for (const campo of ["nombre", "lugar", "idea"]) {
    if (datos[campo] && !/TODO/i.test(datos[campo]) && largo(datos[campo]) > MAX[campo]) {
      errores.push(`"${campo}" tiene ${largo(datos[campo])} caracteres; el máximo es ${MAX[campo]}.`);
    }
  }
  if (datos.region && !/TODO/i.test(datos.region) && !REGIONES.includes(datos.region)) {
    errores.push(`"region": "${datos.region}" no es válida. Usa una de docs/regiones.md (ej. lima, cusco, la_libertad).`);
  }
  return { datos, errores };
}

/** Carga la identidad local o la crea. Devuelve { keypair, nueva }. */
export function cargarOCrearIdentidad() {
  const guardada = leerJson(RUTA_IDENTIDAD);
  if (guardada?.secret) return { keypair: Keypair.fromSecret(guardada.secret), nueva: false };
  const keypair = Keypair.random();
  escribirJson(RUTA_IDENTIDAD, {
    aviso: "CLAVE SECRETA. No la compartas ni la subas a git. Solo vale en testnet.",
    publicKey: keypair.publicKey(),
    secret: keypair.secret(),
    creada: new Date().toISOString(),
  });
  return { keypair, nueva: true };
}

export function cargarIdentidad() {
  const guardada = leerJson(RUTA_IDENTIDAD);
  return guardada?.secret ? Keypair.fromSecret(guardada.secret) : null;
}

const NOMBRES_REGION = {
  amazonas: "Amazonas", ancash: "Áncash", apurimac: "Apurímac", arequipa: "Arequipa",
  ayacucho: "Ayacucho", cajamarca: "Cajamarca", callao: "Callao", cusco: "Cusco",
  huancavelica: "Huancavelica", huanuco: "Huánuco", ica: "Ica", junin: "Junín",
  la_libertad: "La Libertad", lambayeque: "Lambayeque", lima: "Lima", loreto: "Loreto",
  madre_de_dios: "Madre de Dios", moquegua: "Moquegua", pasco: "Pasco", piura: "Piura",
  puno: "Puno", san_martin: "San Martín", tacna: "Tacna", tumbes: "Tumbes",
  ucayali: "Ucayali", extranjero: "Extranjero",
};
export const nombreRegion = (r) => NOMBRES_REGION[r] || r;

/** Contenido de REPRESENT_PASS.md. Nunca incluye la clave secreta. */
export function generarMarkdown({ pass, hash, ledger, fecha }) {
  const fechaLima = new Date(fecha).toLocaleString("es-PE", { timeZone: "America/Lima" });
  const e = (s) => String(s).replace(/\|/g, "\\|");
  return `# Represent Pass 🇵🇪

**Represent Perú: Proyectos y Becas en Stellar** · Lucio Caffé, San Isidro · 27 nov 2026

| Campo | Valor |
|---|---|
| Nombre | ${e(pass.nombre)} |
| Región | ${nombreRegion(pass.region)} |
| Lugar | ${e(pass.lugar)} |
| Idea | ${e(pass.idea)} |
| Usuario de GitHub | ${pass.github} |
| Cuenta pública | \`${pass.viajero}\` |
| Transacción | \`${hash || "no encontrada"}\` |
| Ledger | ${ledger} |
| Fecha | ${fechaLima} (hora de Lima) |

- Ver la transacción en Stellar Expert (testnet): ${hash ? linkTx(hash) : "(no disponible)"}
- Ver la cuenta: ${linkCuenta(pass.viajero)}

> Este pass quedó sellado en la testnet de Stellar: es público y permanente.
> Este archivo solo contiene datos públicos. La clave secreta nunca sale de \`.represent-pass/\`.

<!-- represent-pass: cuenta=${pass.viajero} github=${pass.github} -->
`;
}

export function escribirMarkdown(ruta, datos) {
  mkdirSync(path.dirname(ruta), { recursive: true });
  writeFileSync(ruta, generarMarkdown(datos));
}
