// Detección automática del usuario de GitHub (sección 6 del brief).
import { execFileSync } from "node:child_process";
import { RAIZ, REPO_ORIGINAL, MAX } from "./config.mjs";
import { aviso, confirmar, preguntar, info, fallo } from "./ui.mjs";

const FORMATO = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/;

function ejecutar(cmd, args) {
  try {
    return execFileSync(cmd, args, {
      cwd: RAIZ,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 8000,
    }).trim();
  } catch {
    return "";
  }
}

/** Lee `git remote get-url origin` y devuelve { url, dueno, repo } o null. */
export function leerOrigin() {
  const url = ejecutar("git", ["remote", "get-url", "origin"]);
  const m = /github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(url);
  if (!m) return url ? { url, dueno: null, repo: null } : null;
  return { url, dueno: m[1].toLowerCase(), repo: m[2] };
}

/** true si origin apunta al repo original (no a un fork). */
export function esRepoOriginal(origin) {
  if (!origin?.dueno) return false;
  return `${origin.dueno}/${origin.repo}`.toLowerCase() === REPO_ORIGINAL.toLowerCase();
}

export function formatoValido(u) {
  return typeof u === "string" && u.length <= MAX.github && FORMATO.test(u);
}

async function existeEnGithub(u) {
  try {
    const r = await fetch(`https://api.github.com/users/${encodeURIComponent(u)}`, {
      headers: { "User-Agent": "represent-pass", Accept: "application/vnd.github+json" },
    });
    if (r.status === 404) return false;
    return true; // 200, o rate limit/red caída: no bloqueamos por eso
  } catch {
    return true;
  }
}

/**
 * Detecta las tres fuentes sin preguntar nada.
 * Devuelve { usuario, fuente, origin, avisos[] }.
 */
export function detectarFuentes() {
  const avisos = [];
  const env = (process.env.GITHUB_USER || "").trim().toLowerCase() || null;
  const ghBin = process.platform === "win32" ? "gh.exe" : "gh";
  const gh = env ? null : ejecutar(ghBin, ["api", "user", "--jq", ".login"]).toLowerCase() || null;
  const origin = leerOrigin();
  const fork = origin?.dueno && !esRepoOriginal(origin) ? origin.dueno : null;

  const declarado = env || gh;
  const fuenteDeclarada = env ? "GITHUB_USER (Codespaces)" : gh ? "gh api user" : null;

  if (fork) {
    if (declarado && declarado !== fork) {
      avisos.push(
        `Tu sesión dice "${declarado}" (${fuenteDeclarada}) pero el fork es de "${fork}". Usamos "${fork}", porque el panel busca tu push en ese fork.`
      );
    }
    return { usuario: fork, fuente: "dueño del fork (git remote origin)", origin, avisos };
  }
  if (declarado) return { usuario: declarado, fuente: fuenteDeclarada, origin, avisos };
  return { usuario: null, fuente: null, origin, avisos };
}

/**
 * Flujo completo: detecta, muestra, pide confirmación (S/n) y, si todo falla
 * o el usuario dice que no, lo pide a mano y lo valida contra la API pública.
 */
export async function obtenerUsuarioGithub({ interactivo = true } = {}) {
  const d = detectarFuentes();
  d.avisos.forEach(aviso);

  if (d.usuario) {
    if (!interactivo) return d.usuario;
    const si = await confirmar(`Detectamos tu usuario de GitHub: ${d.usuario}. ¿Es correcto?`);
    if (si) return d.usuario;
  } else {
    aviso("No pudimos detectar tu usuario de GitHub automáticamente.");
  }

  if (!interactivo) throw new Error("No se pudo detectar el usuario de GitHub.");
  for (let intento = 0; intento < 3; intento++) {
    const u = (await preguntar("Escribe tu usuario de GitHub (sin @): ")).replace(/^@/, "").toLowerCase();
    if (!formatoValido(u)) {
      fallo("Formato inválido: 1 a 39 caracteres, solo letras, números y guiones (sin guion al inicio o al final).");
      continue;
    }
    info("Verificando que exista en GitHub…");
    if (!(await existeEnGithub(u))) {
      fallo(`No existe el usuario "${u}" en GitHub. Revisa cómo está escrito.`);
      continue;
    }
    if (d.origin?.dueno && !esRepoOriginal(d.origin) && d.origin.dueno !== u) {
      aviso(`Ojo: tu fork es de "${d.origin.dueno}". El panel buscará tu push en el fork de "${u}".`);
    }
    return u;
  }
  throw new Error("No se pudo obtener un usuario de GitHub válido.");
}
