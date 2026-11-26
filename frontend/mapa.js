// Mapa público: solo lectura. Consulta passes() y total() por simulación en la RPC
// de testnet cada 5 segundos. Sin claves, sin tokens.
(() => {
  const { rpc, Contract, Account, Keypair, TransactionBuilder, BASE_FEE, nativeToScVal, scValToNative } = StellarSdk;
  const INTERVALO = 5000;
  const SVG = "http://www.w3.org/2000/svg";

  // Proyección simple (equirectangular) a un viewBox de 560x760.
  const px = (lon) => (lon + 81.6) * 40 + 16;
  const py = (lat) => -lat * 40 + 4;

  // Contorno simplificado de Perú (lon, lat).
  const CONTORNO = [
    [-80.34, -3.38], [-80.15, -3.9], [-79.65, -4.4], [-79.0, -4.95], [-78.65, -4.55], [-78.35, -3.45],
    [-77.0, -2.9], [-76.1, -2.55], [-75.55, -1.55], [-75.2, -0.95], [-75.25, -0.05], [-74.35, -0.75],
    [-73.65, -1.25], [-73.05, -2.3], [-71.75, -2.15], [-70.95, -2.25], [-70.05, -2.7], [-70.75, -3.8],
    [-69.95, -4.2], [-70.9, -4.4], [-72.85, -5.15], [-73.2, -6.0], [-73.95, -7.35], [-73.7, -7.8],
    [-74.0, -8.0], [-73.35, -9.2], [-72.4, -9.5], [-72.2, -10.0], [-71.3, -10.0], [-70.6, -9.5],
    [-70.5, -11.0], [-69.6, -10.95], [-68.7, -12.5], [-68.9, -12.9], [-68.95, -14.2], [-69.35, -14.8],
    [-69.05, -15.3], [-69.0, -16.2], [-69.5, -17.3], [-69.85, -17.7], [-70.4, -18.35], [-71.35, -17.7],
    [-72.4, -16.95], [-73.3, -16.45], [-74.5, -15.65], [-75.9, -14.6], [-76.3, -13.4], [-76.8, -12.4],
    [-77.2, -11.9], [-77.6, -11.2], [-78.2, -10.2], [-78.9, -8.9], [-79.4, -7.9], [-79.9, -7.0],
    [-80.9, -6.0], [-81.15, -5.6], [-81.33, -4.7], [-81.1, -4.2], [-80.6, -3.6],
  ];

  const REGIONES = {
    tumbes: ["Tumbes", -80.45, -3.75], piura: ["Piura", -80.3, -5.2], lambayeque: ["Lambayeque", -79.75, -6.45],
    cajamarca: ["Cajamarca", -78.7, -6.6], amazonas: ["Amazonas", -78.05, -5.2], loreto: ["Loreto", -74.5, -4.4],
    san_martin: ["San Martín", -76.8, -7.0], la_libertad: ["La Libertad", -78.4, -7.95], ancash: ["Áncash", -77.65, -9.35],
    huanuco: ["Huánuco", -76.05, -9.5], ucayali: ["Ucayali", -73.6, -9.6], pasco: ["Pasco", -75.4, -10.45],
    junin: ["Junín", -74.9, -11.55], lima: ["Lima", -76.35, -11.65], callao: ["Callao", -77.45, -12.15],
    huancavelica: ["Huancavelica", -75.05, -12.85], ica: ["Ica", -75.55, -14.35], ayacucho: ["Ayacucho", -74.15, -13.75],
    apurimac: ["Apurímac", -72.95, -14.0], cusco: ["Cusco", -71.95, -13.1], madre_de_dios: ["Madre de Dios", -70.4, -11.95],
    puno: ["Puno", -70.05, -15.05], arequipa: ["Arequipa", -72.5, -15.9], moquegua: ["Moquegua", -70.95, -16.85],
    tacna: ["Tacna", -70.3, -17.65], extranjero: ["Extranjero", -79.6, -15.4],
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const el = (tag, attrs = {}, padre) => {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (padre) padre.appendChild(n);
    return n;
  };

  // ---------- Dibujo base ----------
  const svg = $("mapa");
  el("polygon", { class: "pais", points: CONTORNO.map(([lo, la]) => `${px(lo)},${py(la)}`).join(" ") }, svg);
  const [, exLon, exLat] = REGIONES.extranjero;
  el("rect", { class: "extranjero-caja", x: px(exLon) - 70, y: py(exLat) - 70, width: 140, height: 150, rx: 16 }, svg);
  const capaPuntos = el("g", {}, svg);
  const capaBurbujas = el("g", {}, svg);
  const burbujas = {};
  for (const [id, [nombre, lon, lat]] of Object.entries(REGIONES)) {
    el("circle", { class: "region-punto", cx: px(lon), cy: py(lat), r: 3 }, capaPuntos);
    const g = el("g", { style: "display:none" }, capaBurbujas);
    const c = el("circle", { class: "burbuja", cx: px(lon), cy: py(lat), r: 0 }, g);
    const t = el("text", { class: "burbuja-num", x: px(lon), y: py(lat) }, g);
    const etiqueta = el("text", { class: "region-nombre", x: px(lon), y: py(lat) }, g);
    etiqueta.textContent = nombre;
    burbujas[id] = { g, c, t, etiqueta, n: 0, y: py(lat) };
  }
  // Etiqueta fija del recuadro extranjero
  const tEx = el("text", { class: "region-nombre", x: px(exLon), y: py(exLat) + 70 }, svg);
  tEx.textContent = "Desde el extranjero";

  // ---------- RPC (solo lectura) ----------
  let cfg, server, contrato;
  const fuente = new Account(Keypair.random().publicKey(), "0"); // cuenta "de mentira": simular no la necesita

  async function cargarConfig() {
    for (const url of ["config.json", "../config/mapa.json"]) {
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (r.ok) return r.json();
      } catch {}
    }
    throw new Error("No se encontró la configuración del contrato.");
  }

  async function leer(fn, args = []) {
    const tx = new TransactionBuilder(fuente, { fee: BASE_FEE, networkPassphrase: cfg.networkPassphrase })
      .addOperation(contrato.call(fn, ...args))
      .setTimeout(30)
      .build();
    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
    return scValToNative(sim.result.retval);
  }

  async function leerTodo() {
    const total = Number(await leer("total"));
    const pedidos = [];
    for (let d = 0; d < total; d += 50) {
      pedidos.push(leer("passes", [nativeToScVal(d, { type: "u32" }), nativeToScVal(50, { type: "u32" })]));
    }
    const paginas = await Promise.all(pedidos);
    return paginas.flat();
  }

  // ---------- Render ----------
  const vistos = new Set();
  let primeraVez = true;
  let ultimoContador = 0;

  function radio(n) {
    return n ? 14 + 9 * Math.sqrt(n) : 0;
  }

  function pintarMapa(visibles, nuevos) {
    const cuenta = {};
    visibles.forEach((p) => (cuenta[p.region] = (cuenta[p.region] || 0) + 1));
    for (const [id, b] of Object.entries(burbujas)) {
      const n = cuenta[id] || 0;
      const r = radio(n);
      b.g.style.display = n ? "" : "none";
      b.c.setAttribute("r", r);
      b.t.textContent = n;
      b.t.setAttribute("font-size", Math.max(14, r * 0.9));
      b.etiqueta.setAttribute("y", b.y + r + 16);
      if (n !== b.n && !primeraVez) {
        b.c.classList.remove("nueva");
        void b.c.getBBox();
        b.c.classList.add("nueva");
      }
      b.n = n;
    }
    // Burbujas grandes debajo de las pequeñas
    [...capaBurbujas.children]
      .sort((a, b) => Number(b.querySelector("circle").getAttribute("r")) - Number(a.querySelector("circle").getAttribute("r")))
      .forEach((g) => capaBurbujas.appendChild(g));
  }

  function normalizarLugar(s) {
    return s.trim().replace(/\s+/g, " ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  function pintarLima(visibles) {
    const grupos = new Map();
    for (const p of visibles) {
      if (p.region !== "lima" && p.region !== "callao") continue;
      const k = normalizarLugar(p.lugar);
      const g = grupos.get(k) || { nombre: p.lugar.trim(), n: 0 };
      g.n++;
      grupos.set(k, g);
    }
    const lista = [...grupos.values()].sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre));
    const cont = $("lima");
    const firma = JSON.stringify(lista) + window.innerHeight;
    if (cont.dataset.firma === firma) return; // sin cambios: no redibujar (evita repetir la animación)
    cont.dataset.firma = firma;
    if (!lista.length) {
      cont.innerHTML = '<div class="vacio">Aún no hay pines en Lima. ¿Quién será el primero?</div>';
      return;
    }
    const vh = window.innerHeight / 100;
    cont.innerHTML = lista
      .map((g) => {
        const d = Math.round((3.2 + 1.6 * Math.sqrt(g.n)) * vh);
        return `<div class="distrito"><span class="circulo" style="width:${d}px;height:${d}px;font-size:${Math.round(d * 0.45)}px">${g.n}</span>${esc(g.nombre)}</div>`;
      })
      .join("");
  }

  function pintarFeed(visibles, nuevos) {
    const ultimos = visibles.slice(-7).reverse();
    const feed = $("feed");
    if (!ultimos.length) {
      feed.innerHTML = '<li class="vacio">Esperando el primer sello… corre <b>pnpm pass:sellar</b></li>';
      return;
    }
    feed.innerHTML = ultimos
      .map(
        (p) => `<li class="${nuevos.has(p.viajero) ? "nuevo" : ""}">
          <div class="nombre">${esc(p.nombre)}</div>
          <div class="lugar">📍 ${esc(p.lugar)} · ${esc(REGIONES[p.region]?.[0] || p.region)}</div>
          <div class="idea">“${esc(p.idea)}”</div>
        </li>`
      )
      .join("");
  }

  function pintarContador(n) {
    const c = $("contador");
    if (n !== ultimoContador && !primeraVez) {
      c.classList.remove("salto");
      void c.offsetWidth;
      c.classList.add("salto");
    }
    c.textContent = n;
    ultimoContador = n;
  }

  function estadoRed(ok, texto) {
    $("estadoRed").className = "estado-red " + (ok ? "vivo" : "error");
    $("estadoTexto").textContent = texto;
  }

  async function ciclo() {
    try {
      const passes = await leerTodo();
      const visibles = passes.filter((p) => !p.oculto);
      const nuevos = new Set();
      for (const p of visibles) {
        if (!vistos.has(p.viajero)) {
          if (!primeraVez) nuevos.add(p.viajero);
          vistos.add(p.viajero);
        }
      }
      pintarMapa(visibles, nuevos);
      pintarLima(visibles);
      const firmaFeed = visibles.slice(-7).map((p) => p.viajero).join();
      if (firmaFeed !== $("feed").dataset.firma) {
        $("feed").dataset.firma = firmaFeed;
        pintarFeed(visibles, nuevos);
      }
      pintarContador(visibles.length);
      estadoRed(true, `En vivo · testnet · ${new Date().toLocaleTimeString("es-PE")}`);
      primeraVez = false;
    } catch (e) {
      console.error(e);
      estadoRed(false, "Reconectando con la red…");
    } finally {
      setTimeout(ciclo, INTERVALO);
    }
  }

  cargarConfig()
    .then((c) => {
      cfg = c;
      server = new rpc.Server(cfg.rpcUrl);
      contrato = new Contract(cfg.contractId);
      ciclo();
    })
    .catch((e) => estadoRed(false, e.message));
})();
