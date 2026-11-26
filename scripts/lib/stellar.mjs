// Todo lo que habla con Stellar testnet (solo RPC, sin Horizon).
import {
  Account,
  Address,
  Contract,
  Keypair,
  TransactionBuilder,
  BASE_FEE,
  nativeToScVal,
  scValToNative,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import { FRIENDBOT } from "./config.mjs";

export const ERRORES_CONTRATO = {
  1: "Esta cuenta ya selló su pass (solo se puede sellar una vez).",
  2: "Ese usuario de GitHub ya selló un pass (solo uno por persona).",
  3: "El nombre debe tener entre 1 y 32 caracteres.",
  4: "El lugar debe tener entre 1 y 32 caracteres.",
  5: "La idea debe tener entre 1 y 120 caracteres.",
  6: "Usuario de GitHub inválido (1-39 caracteres: minúsculas, números y guiones).",
  7: "La región no está en la lista de docs/regiones.md.",
  8: "Solo el admin puede hacer esto.",
  9: "No existe un pass para esa cuenta.",
};

export function servidor(cfg) {
  return new rpc.Server(cfg.rpcUrl, { allowHttp: cfg.rpcUrl.startsWith("http://") });
}

/** Traduce "Error(Contract, #N)" a un mensaje claro. */
export function explicarError(texto) {
  const m = /Error\(Contract, #(\d+)\)/.exec(String(texto));
  if (m && ERRORES_CONTRATO[m[1]]) return ERRORES_CONTRATO[m[1]];
  return null;
}

function construir(cfg, cuentaFuente, fn, args) {
  const contrato = new Contract(cfg.contractId);
  return new TransactionBuilder(cuentaFuente, {
    fee: BASE_FEE,
    networkPassphrase: cfg.networkPassphrase,
  })
    .addOperation(contrato.call(fn, ...args))
    .setTimeout(60)
    .build();
}

/**
 * LEER = simular. No se firma, no se paga, no queda registro.
 * Usamos una cuenta "de mentira" como fuente: la simulación no la necesita on-chain.
 */
export async function leer(cfg, fn, args = []) {
  const server = servidor(cfg);
  const fuente = new Account(Keypair.random().publicKey(), "0");
  const tx = construir(cfg, fuente, fn, args);
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(explicarError(sim.error) || `La lectura falló: ${sim.error}`);
  }
  return sim.result ? scValToNative(sim.result.retval) : undefined;
}

/**
 * ESCRIBIR = simular + firmar + enviar + esperar.
 * Devuelve { hash, ledger, feeCobrado, feeEstimado }.
 */
// Margen sobre los recursos que estima la simulación. Si varias personas sellan en el
// mismo ledger, la lista de orden del contrato crece un poco entre la simulación y la
// ejecución; sin margen, la transacción fallaría por "resource_limit_exceeded".
// El fee de recursos que no se usa se devuelve.
const MARGEN_BYTES_ESCRITURA = 8_000;
const MARGEN_CPU = 1.25;
const MARGEN_FEE = 1_000_000; // stroops (0.1 XLM de prueba, máximo)

function conMargen(sim) {
  const datos = sim.transactionData;
  const r = datos.build().resources;
  datos.setResources(
    Math.ceil(Number(r.instructions) * MARGEN_CPU),
    Number(r.diskReadBytes),
    Number(r.writeBytes) + MARGEN_BYTES_ESCRITURA
  );
  datos.setResourceFee(BigInt(sim.minResourceFee) + BigInt(MARGEN_FEE));
  return sim;
}

export async function escribir(cfg, keypair, fn, args, { alSimular } = {}) {
  const server = servidor(cfg);
  let preguntado = false;
  for (let intento = 1; ; intento++) {
    const cuenta = await server.getAccount(keypair.publicKey());
    const tx = construir(cfg, cuenta, fn, args);

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      throw new Error(explicarError(sim.error) || `La simulación falló: ${sim.error}`);
    }
    const preparada = rpc.assembleTransaction(tx, conMargen(sim)).build();
    const feeEstimado = Number(sim.minResourceFee) + Number(BASE_FEE);
    if (alSimular && !preguntado) {
      await alSimular({ feeEstimado, minResourceFee: Number(sim.minResourceFee) });
      preguntado = true;
    }

    preparada.sign(keypair);
    const envio = await server.sendTransaction(preparada);
    if (envio.status === "ERROR" || envio.status === "TRY_AGAIN_LATER") {
      if (intento < 3) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }
      throw new Error(`La red rechazó la transacción (${envio.status}). Intenta de nuevo en unos segundos.`);
    }
    const hash = envio.hash;
    const final = await server.pollTransaction(hash, { attempts: 30, sleepStrategy: () => 1000 });
    if (final.status !== "SUCCESS") {
      // Una transacción fallida no cambia nada: es seguro reintentar.
      if (intento < 3) {
        console.log(`  (la red estaba ocupada, reintentando ${intento + 1}/3…)`);
        continue;
      }
      throw new Error(`La transacción ${hash} terminó en ${final.status}. Espera unos segundos y vuelve a intentar.`);
    }
    return resumen(final, hash, feeEstimado);
  }
}

function resumen(final, hash, feeEstimado) {
  let feeCobrado = null;
  try {
    feeCobrado = Number(final.resultXdr.feeCharged().toBigInt());
  } catch {}
  return { hash, ledger: final.ledger, feeEstimado, feeCobrado, fecha: new Date(final.createdAt * 1000).toISOString() };
}

/** Fondea una cuenta nueva con Friendbot (XLM de prueba, solo testnet). */
export async function fondear(cfg, publicKey) {
  const server = servidor(cfg);
  try {
    await server.getAccount(publicKey);
    return false; // ya existía
  } catch {}
  let ultimoError;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${FRIENDBOT}?addr=${encodeURIComponent(publicKey)}`);
      if (r.ok) break;
      const cuerpo = await r.text();
      if (cuerpo.includes("createAccountAlreadyExist")) break;
      ultimoError = new Error(`Friendbot respondió ${r.status}`);
    } catch (e) {
      ultimoError = e;
    }
    await new Promise((res) => setTimeout(res, 2000));
  }
  // Esperamos a que la cuenta aparezca en la red.
  for (let i = 0; i < 15; i++) {
    try {
      await server.getAccount(publicKey);
      return true;
    } catch {
      await new Promise((res) => setTimeout(res, 1000));
    }
  }
  throw new Error(`No se pudo fondear la cuenta con Friendbot. ${ultimoError?.message || ""}`);
}

// ---------- Funciones del contrato ----------

export const arg = {
  direccion: (g) => new Address(g).toScVal(),
  texto: (s) => nativeToScVal(s, { type: "string" }),
  simbolo: (s) => nativeToScVal(s, { type: "symbol" }),
  u32: (n) => nativeToScVal(n, { type: "u32" }),
  bool: (b) => nativeToScVal(b, { type: "bool" }),
};

export const leerPass = (cfg, g) => leer(cfg, "pass", [arg.direccion(g)]).then((p) => p ?? null);
export const leerTotal = (cfg) => leer(cfg, "total");

export async function leerTodos(cfg) {
  const total = await leerTotal(cfg);
  const todos = [];
  for (let desde = 0; desde < total; desde += 50) {
    const pagina = await leer(cfg, "passes", [arg.u32(desde), arg.u32(50)]);
    todos.push(...pagina);
  }
  return todos.map((p, i) => ({ ...p, indice: i }));
}

export function sellar(cfg, keypair, d, opciones) {
  return escribir(
    cfg,
    keypair,
    "sellar",
    [
      arg.direccion(keypair.publicKey()),
      arg.texto(d.nombre),
      arg.simbolo(d.region),
      arg.texto(d.lugar),
      arg.texto(d.idea),
      arg.texto(d.github),
    ],
    opciones
  );
}

/**
 * Busca el hash de la transacción de cada sello leyendo los eventos `sellado`.
 * Devuelve { [cuentaG]: { hash, ledger, fecha } }. Solo funciona dentro de la
 * ventana de retención de eventos de la RPC (~7 días en testnet).
 */
export async function buscarSellos(cfg, desdeLedger) {
  const server = servidor(cfg);
  const topic = xdr.ScVal.scvSymbol("sellado").toXDR("base64");
  const salida = {};
  let ultimo;
  try {
    ultimo = (await server.getLatestLedger()).sequence;
  } catch {
    return salida;
  }
  let inicio = Math.max(desdeLedger || ultimo - 17000, ultimo - 120000, 2);
  let cursor;
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    let r;
    const filtros = [{ type: "contract", contractIds: [cfg.contractId], topics: [[topic, "*"]] }];
    try {
      r = cursor
        ? await server.getEvents({ filters: filtros, cursor, limit: 200 })
        : await server.getEvents({ filters: filtros, startLedger: inicio, limit: 200 });
    } catch (e) {
      const m = /ledger range: (\d+) - (\d+)/i.exec(e?.message || "");
      if (m && !cursor && vuelta === 0) {
        inicio = Number(m[1]);
        continue;
      }
      break;
    }
    for (const ev of r.events || []) {
      try {
        const g = scValToNative(ev.topic[1]);
        salida[g] = { hash: ev.txHash, ledger: ev.ledger, fecha: ev.ledgerClosedAt };
      } catch {}
    }
    if (!r.events || r.events.length < 200) break;
    cursor = r.cursor;
  }
  return salida;
}
