# Represent Pass 🇵🇪

Reto práctico de **Represent Perú: Proyectos y Becas en Stellar**
Viernes 27 de noviembre de 2026 · Lucio Caffé, San Isidro · 20 minutos

Sella tu pass en un contrato de **Stellar testnet** con tu nombre, tu lugar y tu idea en una línea. Al sellarlo, apareces en el **mapa de Perú** que se proyecta en el evento. Para cerrar, haces **commit y push** a tu fork. Entre quienes completan el push se sortea merch 🎁

**Mapa en vivo:** https://eduruizhipolito.github.io/represent-pass/

## Qué vas a aprender

- Qué es una **cuenta** y qué significa **firmar** una transacción.
- **Leer es gratis** (simular); **escribir cuesta** (firma + fee + queda registrado).
- Una transacción es **pública y permanente**: la verás en Stellar Expert.
- La blockchain guarda la historia de la red; Git guarda la historia del código. Los dos solo agregan.

No vas a compilar ni desplegar contratos: solo llamas al contrato del mapa desde scripts en Node.

> Colaboramos de manera independiente con la Blockchain Acceleration Foundation. No representamos ni hablamos en nombre de la Stellar Development Foundation.

> Explicación detallada de cada paso y cada concepto: **[docs/guia-asistente.md](docs/guia-asistente.md)**

## Plan B: sin Codespaces

Con **Node 22**, **pnpm** y **git** instalados:

```bash
git clone https://github.com/TU-USUARIO/represent-pass.git
cd represent-pass
npm install -g pnpm
pnpm install
```

Luego sigue desde el paso 3. Clona **tu fork**, no el original, para que el push funcione. Si el push pide credenciales, usa `gh auth login`.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm check` | Revisa Node, la conexión a testnet, el contrato, que estés en un fork y tu usuario de GitHub. |
| `pnpm pass:sellar` | Valida `pass.json`, crea y fondea tu cuenta, simula, firma y envía tu pass. |
| `pnpm pass:ver` | Muestra tu pass on-chain y el total (solo lectura). |
| `pnpm pass:cerrar` | Genera `REPRESENT_PASS.md` y hace commit y push. |
| `pnpm mapa` | Abre el mapa en local (http://localhost:5173). |

Comandos del facilitador (`admin:*`): ver [docs/guia-facilitador.md](docs/guia-facilitador.md).

## Estructura

```
.devcontainer/                  Codespace liviano para asistentes (Node 22 + pnpm + gh)
.devcontainer/admin/            Codespace del facilitador (Rust + Stellar CLI)
contracts/mapa_represent/       contrato Soroban + tests
scripts/                        comandos pnpm en Node (@stellar/stellar-sdk)
config/mapa.json                CONTRACT_ID y red
pass.json                       el único archivo que editas
frontend/                       mapa público (GitHub Pages)
admin/                          panel local del organizador
docs/                           guías y regiones
```

---

## Paso a paso

### 1. Haz fork

Pulsa **Fork** arriba a la derecha → **Create fork**.
Un **fork** es tu copia del repo en tu cuenta: ahí sí puedes hacer push.

### 2. Abre un Codespace en tu fork

En tu fork: **Code → Codespaces → Create codespace on main**. Espera 1-2 minutos.

### 3. Revisa que todo esté listo

```bash
pnpm check
```

Debe decir "Todo listo" y mostrar tu usuario de GitHub.

### 4. Edita `pass.json`

Reemplaza los `TODO` con tus datos y guarda (`Ctrl+S`). Regiones válidas en [docs/regiones.md](docs/regiones.md).

```json
{
  "nombre": "Ana Quispe",
  "region": "lima",
  "lugar": "San Isidro",
  "idea": "Remesas baratas para familias del interior"
}
```

Tu idea es pública: saldrá en la pantalla.

### 5. Sella tu pass

```bash
pnpm pass:sellar
```

Crea tu cuenta (la clave secreta queda en `.represent-pass/`, que git ignora), la fondea con Friendbot, **simula** (gratis), te pide confirmar, **firma y envía** (cuesta un fee mínimo de prueba). Te da el hash y el link a Stellar Expert. Mira la pantalla: ya estás en el mapa.

Para ver tu pass on-chain en cualquier momento: `pnpm pass:ver`

### 6. Cierra con commit y push (obligatorio)

```bash
pnpm pass:cerrar
```

Genera `REPRESENT_PASS.md` y te ofrece ejecutar estos comandos. Pulsa Enter, o cópialos tú:

```bash
git add pass.json REPRESENT_PASS.md
git commit -m "Represent Pass sellado: <tu nombre>"
git push
```

**Ese push es tu entregable** y la evidencia de tu actividad como dev. Cuando el panel del organizador te vea en verde, entras al sorteo.
