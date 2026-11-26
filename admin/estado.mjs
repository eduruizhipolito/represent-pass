// Cruza GitHub (forks + REPRESENT_PASS.md + último commit) con la blockchain (passes()).
import { execFileSync } from "node:child_process";
import { leerJson, RUTA_SIMULADOS, linkTx, esUsuarioPrueba } from "../scripts/lib/config.mjs";
import { leerTodos, buscarSellos } from "../scripts/lib/stellar.mjs";

export const ESTADOS = {
  alerta: { orden: 0, etiqueta: "Alerta: selló pero no hay fork", color: "rojo" },
  sellado: { orden: 1, etiqueta: "Sellado, falta push", color: "amarillo" },
  fork: { orden: 2, etiqueta: "Fork hecho", color: "gris" },
  completo: { orden: 3, etiqueta: "Completo", color: "verde" },
};

const REGEX_CUENTA_MD = /represent-pass:\s*cuenta=(G[A-Z2-7]{55})/;
const REGEX_CUENTA_TABLA = /Cuenta p[úu]blica\s*\|\s*`?(G[A-Z2-7]{55})/i;

export function cuentaEnMarkdown(md) {
  if (typeof md !== "string") return null;
  return (REGEX_CUENTA_MD.exec(md) || REGEX_CUENTA_TABLA.exec(md))?.[1] || null;
}

async function listarForks(gh, repoOriginal) {
  const forks = [];
  for (let pagina = 1; pagina <= 20; pagina++) {
    const r = await gh.pedir(`/repos/${repoOriginal}/forks?per_page=100&page=${pagina}&sort=oldest`);
    if (r.status === 404) return forks; // aún no existe el repo
    if (r.status !== 200) throw new Error(`GitHub /forks respondió ${r.status}`);
    forks.push(...r.body);
    if (r.body.length < 100) break;
  }
  return forks;
}

async function revisarFork(gh, f) {
  const nombreRepo = f.full_name;
  const rama = f.default_branch;
  const [md, commits] = await Promise.all([
    gh.pedir(`/repos/${nombreRepo}/contents/REPRESENT_PASS.md?ref=${encodeURIComponent(rama)}`, { raw: true }),
    gh.pedir(`/repos/${nombreRepo}/commits?per_page=1&sha=${encodeURIComponent(rama)}`),
  ]);
  const ultimo = commits.status === 200 && commits.body?.[0];
  return {
    tieneMd: md.status === 200,
    cuentaMd: md.status === 200 ? cuentaEnMarkdown(md.body) : null,
    commit: ultimo
      ? {
          sha: ultimo.sha,
          mensaje: ultimo.commit.message.split("\n")[0],
          fecha: ultimo.commit.committer?.date || ultimo.commit.author?.date,
        }
      : null,
  };
}

/** Limita la concurrencia para no disparar 100 requests a la vez. */
async function enLotes(items, n, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += n) {
    out.push(...(await Promise.all(items.slice(i, i + n).map(fn))));
  }
  return out;
}

export function crearEstado({ cfg, gh }) {
  const hashes = {}; // cuenta G -> { hash, ... } (se acumulan entre ciclos)

  return async function calcular() {
    const [forks, passes] = await Promise.all([listarForks(gh, cfg.repoOriginal), leerTodos(cfg)]);

    // Hashes de transacción: solo buscamos los que faltan.
    const faltan = passes.filter((p) => !hashes[p.viajero]);
    if (faltan.length) {
      const minLedger = Math.min(...faltan.map((p) => p.ledger));
      Object.assign(hashes, await buscarSellos(cfg, minLedger));
    }

    const simulados = new Set((leerJson(RUTA_SIMULADOS, []) || []).map((s) => s.cuenta));
    const revisiones = await enLotes(forks, 10, (f) => revisarFork(gh, f));

    const porGithub = new Map();
    forks.forEach((f, i) => {
      porGithub.set(f.owner.login.toLowerCase(), { fork: f, rev: revisiones[i] });
    });

    const filas = [];
    const vistos = new Set();
    for (const p of passes) {
      const gh_ = p.github.toLowerCase();
      vistos.add(gh_);
      const f = porGithub.get(gh_);
      let estado;
      if (!f) estado = "alerta";
      else if (f.rev.tieneMd && f.rev.cuentaMd === p.viajero) estado = "completo";
      else estado = "sellado";
      const tx = hashes[p.viajero];
      filas.push({
        github: gh_,
        nombre: p.nombre,
        lugar: p.lugar,
        region: p.region,
        idea: p.idea,
        cuenta: p.viajero,
        ledger: p.ledger,
        oculto: p.oculto,
        estado,
        simulado: simulados.has(p.viajero) || esUsuarioPrueba(gh_),
        fork: f ? f.fork.html_url : null,
        tx: tx?.hash || null,
        txLink: tx?.hash ? linkTx(tx.hash) : null,
        fechaSello: tx?.fecha || null,
        commit: f?.rev.commit || null,
        mdInvalido: !!(f?.rev.tieneMd && f.rev.cuentaMd !== p.viajero),
      });
    }
    for (const [login, f] of porGithub) {
      if (vistos.has(login)) continue;
      filas.push({
        github: login,
        nombre: null,
        lugar: null,
        estado: "fork",
        simulado: false,
        fork: f.fork.html_url,
        commit: f.rev.commit,
        mdInvalido: f.rev.tieneMd, // tiene archivo pero no hay sello on-chain
      });
    }
    filas.sort(
      (a, b) =>
        ESTADOS[a.estado].orden - ESTADOS[b.estado].orden ||
        Number(a.simulado) - Number(b.simulado) ||
        (b.ledger || 0) - (a.ledger || 0)
    );

    const reales = filas.filter((f) => !f.simulado);
    return {
      actualizado: new Date().toISOString(),
      contadores: {
        forks: forks.length,
        sellados: reales.filter((f) => f.estado !== "fork").length,
        completos: reales.filter((f) => f.estado === "completo").length,
        simulados: filas.filter((f) => f.simulado).length,
      },
      filas,
    };
  };
}

export function aCsv(filas) {
  const cols = ["usuario_github", "nombre", "cuenta", "hash_transaccion", "sha_commit", "fecha_commit", "estado"];
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lineas = [cols.join(",")];
  for (const f of filas) {
    if (f.simulado || f.estado === "fork") continue;
    lineas.push(
      [f.github, f.nombre, f.cuenta, f.tx, f.commit?.sha, f.commit?.fecha, ESTADOS[f.estado].etiqueta]
        .map(esc)
        .join(",")
    );
  }
  return lineas.join("\n") + "\n";
}

/** Llama ocultar() con la identidad admin de la Stellar CLI. */
export function ocultarConCli(cfg, cuenta, oculto) {
  const identidad = cfg.adminIdentidad || "admin";
  const admin = execFileSync("stellar", ["keys", "address", identidad], {
    encoding: "utf8",
    shell: process.platform === "win32",
  }).trim();
  const salida = execFileSync(
    "stellar",
    [
      "contract", "invoke",
      "--id", cfg.contractId,
      "--source-account", identidad,
      "--network", "testnet",
      "--send", "yes",
      "--",
      "ocultar",
      "--admin", admin,
      "--viajero", cuenta,
      "--oculto", String(oculto),
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" }
  );
  return salida.trim();
}
