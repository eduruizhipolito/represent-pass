# Guía del asistente · Represent Pass

Tiempo objetivo: **15 minutos o menos**, desde que abres el Codespace hasta tu push.
Todo ocurre en **testnet**: la red de pruebas de Stellar. Nada cuesta dinero real.

---

## Paso 0 · Antes de empezar

- Ten tu cuenta de GitHub creada y la sesión iniciada en el navegador.
- No necesitas instalar nada: todo corre en **GitHub Codespaces** (una computadora en la nube con VS Code).

## Paso 1 · Haz fork del repo

1. Entra a **https://github.com/eduruizhipolito/represent-pass**.
2. Pulsa **Fork** (arriba a la derecha) y luego **Create fork**.

> 💡 **Fork:** tu copia personal del repo, en tu cuenta. En el repo original no puedes escribir; en tu fork sí. Ahí harás el push final.

## Paso 2 · Abre tu Codespace

1. En **tu fork** (verás `tu-usuario/represent-pass` arriba), pulsa **Code → Codespaces → Create codespace on main**.
2. Espera 1-2 minutos. Se instala todo solo y se abre `pass.json`.
3. En la terminal de abajo corre:

```bash
pnpm check
```

Debe decir **"Todo listo"** y mostrar tu usuario de GitHub. Si dice *"Primero haz fork"*, abriste el Codespace en el repo original: vuelve al paso 1.

> 💡 **RPC:** el servidor por el que tu código le habla a la red Stellar.
> 💡 **Ledger:** un "bloque" de Stellar. Se cierra uno cada ~5 segundos con las transacciones confirmadas.

## Paso 3 · Edita `pass.json`

Es el **único archivo** que editas. Reemplaza cada `TODO`:

```json
{
  "nombre": "Ana Quispe",
  "region": "lima",
  "lugar": "San Isidro",
  "idea": "Remesas baratas para familias del interior"
}
```

| Campo | Regla |
|---|---|
| `nombre` | Cómo quieres aparecer. Máx. 32 caracteres. |
| `region` | Uno de [docs/regiones.md](regiones.md), en minúsculas (ej. `lima`, `cusco`, `la_libertad`, `extranjero`). |
| `lugar` | Tu distrito o ciudad. Máx. 32. Si eres de Lima, pon tu distrito: hay un recuadro de Lima en el mapa. |
| `idea` | Tu idea de proyecto en una línea. Máx. 120. **Es pública: saldrá en la pantalla.** |

Tu usuario de GitHub **no se escribe**: se detecta solo.

Guarda con `Ctrl+S`.

## Paso 4 · Sella tu pass

```bash
pnpm pass:sellar
```

Qué pasa, en orden:

1. **Revisa `pass.json`.** Si falta algo, te dice qué corregir.
2. **Crea tu cuenta de Stellar** y la guarda en `.represent-pass/identidad.json`. Git ignora esa carpeta: tu clave secreta nunca se sube.
   > 💡 **Cuenta:** un par de claves. La **pública** (empieza con `G…`) es tu dirección y se puede compartir. La **secreta** (empieza con `S…`) sirve para firmar y **nunca** se comparte.
3. **Detecta tu usuario de GitHub** y te pregunta: *"Detectamos tu usuario de GitHub: tu-usuario. ¿Es correcto? (S/n)"*. Pulsa Enter si es correcto.
4. **Fondea tu cuenta** con Friendbot: un grifo que regala XLM de prueba en testnet.
5. **Simula** la transacción.
   > 💡 **Simular (leer es gratis):** le preguntas a la red "¿qué pasaría si envío esto?". No se firma, no se paga y no queda registro. Si algo está mal, falla aquí sin costo.
6. Te muestra el **fee** estimado y pregunta si firmas y envías. Pulsa Enter.
   > 💡 **Firma:** con tu clave secreta pruebas que tu cuenta autoriza la transacción. Nadie más puede sellar por ti.
   > 💡 **Fee (escribir cuesta):** pequeña comisión en XLM que paga quien escribe en la red.
7. **Envía** y espera la confirmación (5-10 s). Te muestra el **hash** y un link a **Stellar Expert**.
   > 💡 **Transacción pública y permanente:** cualquiera puede verla en el explorador. No se puede borrar.
   > 💡 **Evento:** el contrato emite `sellado`. Así el mapa y el organizador se enteran de tu pass.

Mira la pantalla del evento: **ya estás en el mapa de Perú** 🇵🇪

Si lo corres otra vez, no vuelve a sellar: te muestra tu pass.

## Paso 5 · (Opcional) Lee tu pass

```bash
pnpm pass:ver
```

Muestra tu pass tal como está guardado on-chain y el total de passes sellados. Es solo lectura: gratis.

## Paso 6 · Cierra: genera tu archivo, commit y push

```bash
pnpm pass:cerrar
```

1. Genera **`REPRESENT_PASS.md`** con tu nombre, región, lugar, idea, usuario de GitHub, cuenta pública, hash, link, ledger y fecha. **Nunca** incluye tu clave secreta.
2. Te muestra los comandos y pregunta si los ejecuta. Pulsa Enter:

```bash
git add pass.json REPRESENT_PASS.md
git commit -m "Represent Pass sellado: <tu nombre>"
git push
```

> 💡 **Commit:** una "foto" de tus cambios con un mensaje. Queda en la historia de Git.
> 💡 **Push:** subir tus commits a tu fork en GitHub.
> 💡 **El paralelo:** la blockchain guarda la historia de la red; Git guarda la historia del código. Los dos solo agregan.

**Este push es tu entregable.** Cuando el panel del organizador te vea en verde, entras al sorteo 🎁

---

## Problemas comunes

| Mensaje | Qué hacer |
|---|---|
| `Primero haz fork` | Abriste el repo original. Haz fork y abre el Codespace desde tu fork. |
| `"region" ... no es válida` | Copia el valor exacto de [regiones.md](regiones.md), en minúsculas. |
| `... todavía tiene un TODO` | Reemplaza todo el texto `TODO: ...` por tu dato y guarda `pass.json`. |
| `Ese usuario de GitHub ya selló un pass` | Ya sellaste antes (quizá en otro Codespace). Avisa al facilitador. |
| `No se pudo fondear` | Friendbot está lento. Espera 10 segundos y vuelve a correr `pnpm pass:sellar`. |
| El push falla fuera de Codespaces | Corre `gh auth login` o configura tu token de GitHub. |
| `Please tell me who you are` | `git config user.name "Tu Nombre"` y `git config user.email "tu@correo"`, y repite `pnpm pass:cerrar`. |

## Plan B: sin Codespaces

Necesitas **Node 22**, **pnpm** y **git** en tu computadora:

```bash
git clone https://github.com/TU-USUARIO/represent-pass.git
cd represent-pass
npm install -g pnpm
pnpm install
pnpm check
```

Luego sigue desde el paso 3. Si no tienes la CLI `gh`, el usuario de GitHub se toma del dueño de tu fork.
