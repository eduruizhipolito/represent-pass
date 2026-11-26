// pnpm admin:simular <n> — crea n cuentas desechables de PRUEBA, las sella y
// genera sus REPRESENT_PASS.md en .represent-pass/simulados/ para ensayar mapa y panel.
import path from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { leerConfig, DIR_LOCAL, RUTA_SIMULADOS, leerJson, escribirJson, linkTx } from "./lib/config.mjs";
import { fondear, sellar } from "./lib/stellar.mjs";
import { escribirMarkdown } from "./lib/pass.mjs";
import { titulo, ok, fallo, info, nota, correr } from "./lib/ui.mjs";

const NOMBRES = ["Ana Q.", "Luis M.", "Rosa C.", "Diego P.", "Carla V.", "Jorge H.", "Valeria T.", "Miguel A.", "Lucía R.", "Renzo S."];
const LUGARES = {
  lima: ["San Isidro", "Miraflores", "Surco", "San Borja", "Barranco", "Lince", "Jesús María"],
  arequipa: ["Cayma", "Yanahuara"],
  cusco: ["Wanchaq", "San Sebastián"],
  la_libertad: ["Trujillo"],
  piura: ["Piura"],
  callao: ["Bellavista"],
  extranjero: ["Bogotá"],
};
const IDEAS = [
  "Remesas baratas para familias del interior",
  "Pagos con stablecoins para mypes",
  "Certificados de cursos verificables on-chain",
  "Tokenizar cosechas de café para financiar a productores",
  "Billetera simple para cobrar propinas",
  "Microcréditos transparentes para emprendedoras",
];
const PESOS = ["lima", "lima", "lima", "lima", "arequipa", "cusco", "la_libertad", "piura", "callao", "extranjero"];
const azar = (xs) => xs[Math.floor(Math.random() * xs.length)];

correr(async () => {
  const n = Number(process.argv[2] || 3);
  if (!Number.isInteger(n) || n < 1 || n > 30) throw new Error("Uso: pnpm admin:simular <n>  (1 a 30)");
  const cfg = leerConfig();
  titulo(`Simulando ${n} participante(s) de PRUEBA`);
  nota("Ojo: los sellos son reales en testnet y permanentes. El panel los marca como PRUEBA; puedes ocultarlos.");

  const sufijo = Math.random().toString(36).slice(2, 6);
  const simulados = leerJson(RUTA_SIMULADOS, []);

  const resultados = await Promise.allSettled(
    Array.from({ length: n }, async (_, i) => {
      const kp = Keypair.random();
      const region = azar(PESOS);
      const pass = {
        viajero: kp.publicKey(),
        nombre: `${azar(NOMBRES)} (prueba)`,
        region,
        lugar: azar(LUGARES[region]),
        idea: azar(IDEAS),
        github: `sim-${sufijo}-${i + 1}`,
      };
      await fondear(cfg, kp.publicKey());
      const r = await sellar(cfg, kp, pass);
      const dir = path.join(DIR_LOCAL, "simulados", pass.github);
      escribirMarkdown(path.join(dir, "REPRESENT_PASS.md"), { pass: { ...pass, ledger: r.ledger }, ...r });
      escribirJson(path.join(dir, "identidad.json"), { publicKey: kp.publicKey(), secret: kp.secret() });
      return { ...pass, ...r };
    })
  );

  for (const r of resultados) {
    if (r.status === "fulfilled") {
      const p = r.value;
      simulados.push({ cuenta: p.viajero, github: p.github, hash: p.hash, creado: new Date().toISOString() });
      ok(`${p.nombre} · ${p.region}/${p.lugar} · ${p.github}`);
      nota(linkTx(p.hash));
    } else {
      fallo(r.reason?.message || String(r.reason));
    }
  }
  escribirJson(RUTA_SIMULADOS, simulados);
  info(`REPRESENT_PASS.md de prueba en .represent-pass/simulados/ (ignorado por git).`);
  info("Míralos en el mapa (pnpm mapa) y en el panel (pnpm admin:panel).");
  if (resultados.some((r) => r.status === "rejected")) process.exitCode = 1;
});
