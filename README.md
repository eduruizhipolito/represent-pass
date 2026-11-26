# Represent Pass 🇵🇪

Reto práctico de **Represent Perú: Proyectos y Becas en Stellar**
Viernes 27 de noviembre de 2026 · Lucio Caffé, San Isidro

Sella tu pass en **Stellar testnet** con tu nombre, tu lugar y tu idea, aparece en el **mapa de Perú** proyectado en el evento y cierra con **commit y push** a tu fork. Quienes completan el push entran al sorteo de merch 🎁

**Mapa en vivo:** https://eduruizhipolito.github.io/represent-pass/

⏱️ Unos **10-15 minutos**. Solo necesitas tu cuenta de GitHub con la sesión iniciada en el navegador. No instalas nada.

> Todo es en **testnet** (la red de pruebas): nada cuesta dinero real. Lo que sellas sí es **público y permanente**, y tu nombre, lugar e idea saldrán en la pantalla.

<details>
<summary><b>¿Qué vas a aprender?</b></summary>

- Qué es una **cuenta** y qué significa **firmar** una transacción.
- **Leer es gratis** (simular); **escribir cuesta** (firma + fee + queda registrado).
- Una transacción es **pública y permanente**: la verás en Stellar Expert.
- La blockchain guarda la historia de la red; Git guarda la historia del código. Los dos solo agregan.

No compilas ni despliegas contratos: llamas al contrato del mapa desde scripts en Node. Cada concepto explicado a fondo en **[docs/guia-asistente.md](docs/guia-asistente.md)**.
</details>

<details>
<summary><b>Si algo falla</b></summary>

| Mensaje | Qué hacer |
|---|---|
| `Primero haz fork` | Abriste el Codespace en el repo original. Vuelve al paso 1 y ábrelo desde **tu** fork (arriba debe decir `tu-usuario/represent-pass`). |
| `... todavía tiene un TODO` | Reemplaza todo el texto `TODO: ...`, comillas incluidas, y guarda con `Ctrl+S`. |
| `"region" ... no es válida` | Usa un valor exacto de [docs/regiones.md](docs/regiones.md), en minúsculas (`lima`, `la_libertad`…). |
| `pass.json no es JSON válido` | Revisa que cada valor esté entre comillas `"..."` y que haya una coma al final de cada línea menos la última. |
| `No se pudo fondear` / red lenta | Espera 10 segundos y vuelve a correr el mismo comando. Es seguro repetirlo. |
| `Ese usuario de GitHub ya selló un pass` | Ya sellaste antes (quizá en otro Codespace). Avisa al facilitador. |
| `config/mapa.json no tiene un CONTRACT_ID válido` | En tu fork en GitHub pulsa **Sync fork → Update branch** y luego, en la terminal, `git pull`. |
| No ves la terminal | En el Codespace: menú ☰ → **Terminal → New Terminal** (o `` Ctrl+` ``). |
| `Please tell me who you are` | `git config user.name "Tu Nombre"` y `git config user.email "tu@correo"`, y repite `pnpm pass:cerrar`. |

¿Sigues trabado? Levanta la mano: el facilitador ve en su panel quién necesita ayuda.
</details>

<details>
<summary><b>Plan B: sin Codespaces (en tu computadora)</b></summary>

Necesitas **Node 22**, **pnpm** y **git**. Clona **tu fork**, no el original:

```bash
git clone https://github.com/TU-USUARIO/represent-pass.git
cd represent-pass
npm install -g pnpm
pnpm install
```

Luego sigue desde el paso 3. Si el push pide credenciales, usa `gh auth login`.
</details>

<details>
<summary><b>Comandos y estructura del repo</b></summary>

| Comando | Qué hace |
|---|---|
| `pnpm check` | Revisa Node, la conexión a testnet, el contrato, que estés en un fork y tu usuario de GitHub. |
| `pnpm pass:sellar` | Valida `pass.json`, crea y fondea tu cuenta, simula, firma y envía tu pass. |
| `pnpm pass:ver` | Muestra tu pass on-chain y el total (solo lectura, gratis). |
| `pnpm pass:cerrar` | Genera `REPRESENT_PASS.md` y hace commit y push. |
| `pnpm mapa` | Abre el mapa en local (http://localhost:5173). |

```
contracts/mapa_represent/   contrato Soroban + tests
scripts/                    comandos pnpm en Node (@stellar/stellar-sdk)
config/mapa.json            CONTRACT_ID y red
pass.json                   el único archivo que editas
frontend/                   mapa público (GitHub Pages)
admin/                      panel local del organizador
docs/                       guías y regiones
```

Comandos del facilitador (`admin:*`): [docs/guia-facilitador.md](docs/guia-facilitador.md).
</details>

> Colaboramos de manera independiente con la Blockchain Acceleration Foundation. No representamos ni hablamos en nombre de la Stellar Development Foundation.

---

## Paso a paso

### 1. Haz fork (30 s)

Arriba a la derecha de esta página: **Fork → Create fork**.

Un **fork** es tu copia del repo en tu cuenta. En el original no puedes escribir; en tu fork sí, y ahí harás el push final.

### 2. Abre un Codespace en tu fork (2 min)

Ya en tu fork (arriba dice `tu-usuario/represent-pass`): botón verde **Code → pestaña Codespaces → Create codespace on main**.

Espera 1-2 minutos mientras se instala todo. Se abrirá VS Code en el navegador con `pass.json` listo para editar y una terminal abajo.

### 3. Revisa que todo esté listo (30 s)

Al abrirse, el Codespace ya corre la revisión por ti. Si no la ves, escribe en la terminal:

```bash
pnpm check
```

Busca al final: **✔ Todo listo** y tu usuario de GitHub. Si ves un ✖, revisa **Si algo falla** (arriba).

### 4. Edita `pass.json` (2 min)

Es el **único archivo** que editas. Reemplaza cada `TODO: ...` completo con tu dato, sin borrar las comillas:

```json
{
  "nombre": "Ana Quispe",
  "region": "lima",
  "lugar": "San Isidro",
  "idea": "Remesas baratas para familias del interior"
}
```

- `nombre`: como quieres aparecer en el mapa (máx. 32 caracteres).
- `region`: en minúsculas, de [docs/regiones.md](docs/regiones.md). Ej.: `lima`, `callao`, `arequipa`, `cusco`, `la_libertad`, `extranjero`.
- `lugar`: tu **distrito** si eres de Lima o Callao (`Miraflores`, `San Borja`…), o tu ciudad. Así apareces en el recuadro de Lima del mapa. Máx. 32.
- `idea`: tu idea de proyecto en una línea (máx. 120). **Es pública.**

Tu usuario de GitHub **no se escribe**: se detecta solo.

Guarda con **`Ctrl+S`** (en Mac, `Cmd+S`).

### 5. Sella tu pass (3 min)

```bash
pnpm pass:sellar
```

Te hará **dos preguntas**. En las dos basta con pulsar **Enter**:

1. `Detectamos tu usuario de GitHub: tu-usuario. ¿Es correcto? (S/n)`: confirma que es tu usuario.
2. `¿Firmamos y enviamos tu pass a la red? (S/n)`: aparece después de la simulación, con el fee estimado.

Mientras tanto, el script:

- crea tu **cuenta** de Stellar. La clave secreta se queda en `.represent-pass/`, que git ignora y nunca se sube;
- la fondea con **Friendbot**, que regala XLM de prueba;
- **simula** la transacción: leer es gratis, sin firmar ni pagar;
- la **firma** con tu clave y la **envía**: escribir cuesta un fee de ~0.01 XLM de prueba.

Sabrás que salió bien cuando veas **✔ ¡Pass sellado! Ya estás en el mapa 🇵🇪**, el hash de tu transacción y un link a Stellar Expert. Mira la pantalla del evento o abre el mapa en tu laptop o celular: **https://eduruizhipolito.github.io/represent-pass/**. Tu pass aparece en unos 5 segundos.

Si lo corres otra vez, no vuelve a sellar: te muestra tu pass. Para verlo cuando quieras: `pnpm pass:ver`.

### 6. Cierra con commit y push (1 min, obligatorio)

```bash
pnpm pass:cerrar
```

Genera tu `REPRESENT_PASS.md` (nombre, lugar, idea, cuenta pública, hash y link; **nunca** tu clave secreta) y pregunta `¿Los ejecutamos ahora? (S/n)`. Pulsa **Enter** y hará esto por ti:

```bash
git add pass.json REPRESENT_PASS.md
git commit -m "Represent Pass sellado: <tu nombre>"
git push
```

Un **commit** es una "foto" de tus cambios con un mensaje; el **push** la sube a tu fork en GitHub.

Sabrás que terminaste cuando veas **✔ ¡Listo! Commit y push hechos**. Para comprobarlo, abre tu fork en GitHub: debe aparecer `REPRESENT_PASS.md`. **Ese push es tu entregable** y te pone en verde en el panel del organizador, listo para el sorteo 🎁
