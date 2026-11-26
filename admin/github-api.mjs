// Cliente mínimo de la API de GitHub con caché por ETag.
// Las respuestas 304 (sin cambios) NO consumen rate limit, así que el refresco
// cada 20 s cuesta casi nada una vez que los datos se estabilizan.

const API = "https://api.github.com";

export function crearCliente(token) {
  const cache = new Map(); // url -> { etag, status, body }
  const limite = { restante: null, total: null, reinicio: null };

  async function pedir(ruta, { raw = false } = {}) {
    const url = ruta.startsWith("http") ? ruta : API + ruta;
    const clave = url + (raw ? "#raw" : "");
    const previo = cache.get(clave);
    const headers = {
      "User-Agent": "represent-pass-panel",
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      Authorization: `Bearer ${token}`,
    };
    if (previo?.etag) headers["If-None-Match"] = previo.etag;
    const r = await fetch(url, { headers });
    if (r.headers.get("x-ratelimit-remaining") !== null) {
      limite.restante = Number(r.headers.get("x-ratelimit-remaining"));
      limite.total = Number(r.headers.get("x-ratelimit-limit"));
      limite.reinicio = Number(r.headers.get("x-ratelimit-reset")) * 1000;
    }
    if (r.status === 304 && previo) return { ...previo, headers: r.headers, desdeCache: true };
    const body = r.status === 204 ? null : raw && r.ok ? await r.text() : await r.json().catch(() => null);
    const res = { status: r.status, body, etag: r.headers.get("etag"), link: r.headers.get("link") };
    if (res.etag && (r.ok || r.status === 404)) cache.set(clave, res);
    return { ...res, headers: r.headers };
  }

  return { pedir, limite };
}

/** Valida el token: GET /user + scopes + rate limit + lectura del repo original. */
export async function validarToken(token, repoOriginal) {
  if (!token) {
    throw new Error("Falta GITHUB_TOKEN en .env. Copia .env.example a .env y pega tu token.");
  }
  const cli = crearCliente(token);
  const r = await cli.pedir("/user");
  if (r.status === 401) throw new Error("GITHUB_TOKEN inválido o vencido (401). Genera uno nuevo.");
  if (r.status !== 200) throw new Error(`GitHub respondió ${r.status} al validar el token.`);
  const scopesHeader = r.headers.get("x-oauth-scopes");
  const scopes = scopesHeader === null ? null : scopesHeader.split(",").map((s) => s.trim()).filter(Boolean);

  // ¿Puede leer repos públicos? Probamos con el repo del reto (y uno público conocido como respaldo).
  let repo = await cli.pedir(`/repos/${repoOriginal}`);
  let repoExiste = repo.status === 200;
  if (!repoExiste) {
    const prueba = await cli.pedir("/repos/octocat/Hello-World");
    if (prueba.status !== 200) {
      throw new Error("El token no puede leer repositorios públicos. Revisa sus permisos (scope public_repo o acceso de lectura).");
    }
  }
  return {
    usuario: r.body.login,
    nombre: r.body.name,
    scopes,
    limite: { ...cli.limite },
    repoExiste,
  };
}
