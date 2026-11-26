# Represent Pass - Brief técnico

Reto práctico para **Represent Perú: Proyectos y Becas en Stellar**
Viernes 27 nov 2026, 6:30 - 8:30 pm, Lucio Caffé (San Isidro). Bloque del reto: 8:05 - 8:25 pm (20 minutos).
Repo forkeable desde **github.com/eduruizhipolito/represent-pass**, ejecutable en GitHub Codespaces, siempre en **testnet**.

> **Lineamiento obligatorio:** el ejercicio termina siempre con un **commit y push de cada participante a su fork**. Ese commit es el entregable y la evidencia de actividad de cada dev. Ningún recorte de tiempo elimina ese paso.

---

## 1. La idea

Cada asistente "sella" su pass en un contrato de Stellar (testnet) con su nombre, su lugar y su idea en una línea. Al sellarlo, aparece en un **mapa de Perú proyectado en la pantalla del evento**, que se va llenando en vivo. Para cerrar el reto, genera su `REPRESENT_PASS.md` y hace commit y push a su fork. Entre los que completan el push se sortea merch.

Conexión con el evento: "poner a Perú en el mapa".

## 2. Objetivo de aprendizaje (en 20 minutos)

- Qué es una **cuenta** y qué significa **firmar** una transacción.
- **Leer es gratis** (simular), **escribir cuesta** (firma + fee + queda registrado).
- Una transacción es **pública y permanente**: cada uno la ve en Stellar Expert (testnet).
- Paralelo: la blockchain guarda la historia de la red; Git guarda la historia del código. Los dos solo agregan.

El participante **no compila ni despliega contratos**. Solo llama al contrato central del facilitador desde scripts en Node.

## 3. Arquitectura

| Pieza | Quién la usa | Dónde corre | Qué hace |
|---|---|---|---|
| Contrato `mapa_represent` (Soroban, Rust) | Facilitador lo despliega | Testnet | Guarda los passes sellados |
| Scripts del asistente (`pnpm pass:*`) | Participantes | Codespace del fork | Crear cuenta, sellar, cerrar con commit |
| Página pública (mapa) | Todos | GitHub Pages | Mapa en vivo, solo lectura on-chain, sin claves |
| Panel del organizador (`pnpm admin:panel`) | Solo Eduardo | Laptop de Eduardo (localhost) | Estado de cada participante: fork, sellado, push |

## 4. Contrato `mapa_represent` (Soroban)

**Estructura `Pass`:**
- `viajero: Address`
- `nombre: String` (máx. 32 caracteres)
- `region: Symbol` (uno de la lista de la sección 7)
- `lugar: String` (distrito o ciudad, máx. 32)
- `idea: String` (máx. 120)
- `github: String` (máx. 39, en minúsculas)
- `ledger: u32` (ledger en que se selló)
- `oculto: bool`

**Funciones:**
- `__constructor(admin: Address)`
- `sellar(viajero: Address, nombre: String, region: Symbol, lugar: String, idea: String, github: String)`: escritura, `require_auth` del viajero. Un solo sello por dirección y un solo sello por usuario de GitHub (rechazar duplicados con error claro). Valida longitudes y que `region` esté en la lista. Emite evento `sellado`.
- `pass(viajero: Address) -> Option<Pass>`: lectura.
- `passes(desde: u32, limite: u32) -> Vec<Pass>`: lectura paginada, en orden de sello.
- `total() -> u32`: lectura.
- `ocultar(admin: Address, viajero: Address, oculto: bool)`: solo admin. Sirve para moderar la pantalla pública si alguien escribe algo inapropiado. No borra el registro.

**Tests unitarios:** sello correcto, auth requerida, doble sello por dirección rechazado, doble sello por GitHub rechazado, longitudes, región inválida, paginación, ocultar solo admin.

## 5. Flujo del asistente

### Archivo único a editar: `pass.json`

```json
{
  "nombre": "TODO: cómo quieres aparecer en el mapa",
  "region": "TODO: elige de la lista en docs/regiones.md (ej. lima)",
  "lugar": "TODO: tu distrito o ciudad (ej. San Isidro)",
  "idea": "TODO: tu idea de proyecto en una línea (es pública, aparecerá en la pantalla)"
}
```

El usuario de GitHub **no se escribe a mano**. Se detecta solo (sección 6).

### Comandos

| Comando | Qué hace |
|---|---|
| `pnpm check` | Valida Node, conexión a la RPC de testnet, que exista `config/mapa.json` con el CONTRACT_ID, que el repo sea un **fork** (si `origin` apunta a `eduruizhipolito/represent-pass`, avisa: "Primero haz fork") y muestra el usuario de GitHub detectado. |
| `pnpm pass:sellar` | Valida `pass.json` (sin TODOs, longitudes, región válida). Crea la cuenta en `.represent-pass/identidad.json` (ignorado por git) si no existe y la fondea con Friendbot. Simula primero ("leer es gratis"), luego firma y envía ("escribir cuesta"). Muestra el hash y el link a Stellar Expert testnet. Si ya selló, muestra su pass y no repite. |
| `pnpm pass:ver` | Lectura: muestra su pass on-chain y el total de passes sellados. |
| `pnpm pass:cerrar` | Genera `REPRESENT_PASS.md` en la raíz y muestra los comandos de commit y push listos para copiar. Si el participante confirma, los ejecuta. |

### `REPRESENT_PASS.md` (generado)

Incluye: nombre, región y lugar, idea, usuario de GitHub, cuenta pública (G…), hash de la transacción, link a Stellar Expert testnet, ledger y fecha. **Nunca incluye la clave secreta.**

### Cierre obligatorio (último paso numerado del README)

```
git add pass.json REPRESENT_PASS.md
git commit -m "Represent Pass sellado: <nombre>"
git push
```

En Codespaces el push al fork funciona sin configurar credenciales.

## 6. Detección automática del usuario de GitHub

Para evitar errores de tipeo, `pnpm check` y `pnpm pass:sellar` detectan el usuario en este orden:

1. Variable de entorno `GITHUB_USER` (la define Codespaces automáticamente).
2. `gh api user --jq .login` (la CLI `gh` ya viene autenticada en Codespaces).
3. Dueño del fork, leído de `git remote get-url origin`.

Reglas:
- Si las fuentes 1 o 2 no coinciden con el dueño del fork (fuente 3), avisar y usar el dueño del fork, porque el panel busca el push en ese fork.
- Mostrar al participante: "Detectamos tu usuario de GitHub: <usuario>. ¿Es correcto? (S/n)".
- Solo si todo falla (ej. clonó sin fork y fuera de Codespaces), pedirlo a mano, validar el formato y verificar que exista con la API pública de GitHub.
- Guardar siempre en minúsculas.

## 7. Regiones del mapa

Lista fija de símbolos en `docs/regiones.md` y en el contrato: `amazonas`, `ancash`, `apurimac`, `arequipa`, `ayacucho`, `cajamarca`, `callao`, `cusco`, `huancavelica`, `huanuco`, `ica`, `junin`, `la_libertad`, `lambayeque`, `lima`, `loreto`, `madre_de_dios`, `moquegua`, `pasco`, `piura`, `puno`, `san_martin`, `tacna`, `tumbes`, `ucayali`, `extranjero`.

Como se espera que la mayoría sea de Lima, el mapa público incluye un **recuadro ampliado de Lima** donde los pines se agrupan por el campo `lugar` (distrito).

## 8. Página pública: el mapa (GitHub Pages)

- Estática, en `frontend/`, publicada con una GitHub Action en GitHub Pages.
- Solo lectura: consulta `passes()` y `total()` vía simulación en la RPC de testnet cada 5 segundos. Sin claves ni tokens.
- Muestra: mapa de Perú con burbujas por región (tamaño según cantidad), recuadro de Lima, contador grande de passes sellados y un feed en vivo con **nombre, lugar e idea** de cada nuevo sello (con animación de entrada).
- Excluye los passes con `oculto = true`.
- Pensada para proyectarse: texto grande, alto contraste, sin scroll en 1920x1080.
- Pie de página obligatorio: "Colaboramos de manera independiente con la Blockchain Acceleration Foundation. No representamos ni hablamos en nombre de la Stellar Development Foundation."
- Título: "Represent Perú: Proyectos y Becas en Stellar". No usar el nombre "Starmaker"; el programa se llama "Programa de Embajadores Stellar".

## 9. Panel del organizador (`pnpm admin:panel`, solo en la laptop de Eduardo)

Servidor local en `http://localhost:4000`. Lee `GITHUB_TOKEN` desde `.env` (ignorado por git).

**Al iniciar, valida el token:** llama a `GET /user`, muestra el usuario autenticado, los scopes y el rate limit restante. Si el token es inválido o no tiene acceso de lectura a repos públicos, se detiene con un mensaje claro.

**Fuentes que cruza:**
- GitHub: `GET /repos/eduruizhipolito/represent-pass/forks?per_page=100` (paginado). Para cada fork, revisa si existe `REPRESENT_PASS.md` en su rama por defecto (`GET /repos/{dueño}/{repo}/contents/REPRESENT_PASS.md`) y toma el último commit (SHA, mensaje, fecha).
- Blockchain: `passes()` del contrato.
- Cruce por usuario de GitHub (sin distinguir mayúsculas).

**Validación anti-trampa:** el push solo cuenta como completo si la cuenta G… escrita en el `REPRESENT_PASS.md` del fork coincide con la dirección que selló on-chain para ese usuario de GitHub.

**Estados por participante:**

| Estado | Condición | Color |
|---|---|---|
| 1. Fork hecho | Tiene fork, no ha sellado | Gris |
| 2. Sellado, falta push | Selló on-chain, su fork no tiene `REPRESENT_PASS.md` válido | Amarillo |
| 3. Completo | Selló y su fork tiene `REPRESENT_PASS.md` válido | Verde |
| Alerta | Selló pero no se encuentra su fork | Rojo |

**Vista:**
- Contadores arriba: forks, sellados, completos.
- Tabla con nombre, usuario de GitHub, lugar, estado, link al fork, link a la transacción y hora del commit. Se ordena para que los pendientes (amarillo y rojo) queden arriba: son a quienes hay que ayudar.
- Refresco automático cada 20 segundos, con indicador de rate limit restante.
- Botón **Sorteo**: elige al azar solo entre los "Completo", con animación simple para proyectar.
- Botón **Exportar CSV**: usuario GitHub, nombre, cuenta G…, hash de transacción, SHA del commit, fecha. Es la evidencia de devs activos para BAF.
- Botón **Ocultar/mostrar** por fila, que llama a `ocultar()` con la identidad admin local de la Stellar CLI.

Dimensión esperada: 20 participantes o más. Con token, el consumo por ciclo de refresco queda muy por debajo del límite de la API.

## 10. Comandos del facilitador

| Comando | Qué hace |
|---|---|
| `pnpm admin:deploy` | Compila, testea y despliega `mapa_represent` en testnet con la identidad admin de la Stellar CLI. Escribe el CONTRACT_ID en `config/mapa.json`. |
| `pnpm admin:panel` | Levanta el panel del organizador. |
| `pnpm admin:ocultar <G…>` | Oculta un pass de la pantalla pública (alternativa al botón del panel). |
| `pnpm admin:export` | Exporta el CSV sin abrir el panel. |
| `pnpm admin:simular <n>` | Crea n cuentas desechables, las sella y genera sus `REPRESENT_PASS.md` para ensayar el mapa y el panel. |

## 11. Estructura del repo

```
.devcontainer/devcontainer.json        liviano para asistentes: Node 22 + pnpm + gh (sin Rust)
.devcontainer/admin/devcontainer.json  para el facilitador: Rust (wasm32v1-none) + Stellar CLI + Node 22 + pnpm
contracts/mapa_represent/              contrato central + tests
scripts/                               comandos pnpm en Node (@stellar/stellar-sdk)
config/mapa.json                       CONTRACT_ID y red
pass.json                         único archivo que edita el asistente
frontend/                              página pública del mapa
admin/                                 panel local del organizador
docs/guia-asistente.md                 paso a paso con explicación de cada concepto
docs/guia-facilitador.md               deploy, Pages, token, ensayo, operación en vivo y sorteo
docs/regiones.md                       lista de regiones válidas
.github/workflows/pages.yml            publica frontend/ en GitHub Pages
```

## 12. Requisitos generales

- Solo **testnet**. RPC: `https://soroban-testnet.stellar.org`. Fondeo con Friendbot. No usar Horizon.
- Mensajes de la CLI, README y guías en **español**, tono cercano, explicando cada término nuevo (cuenta, firma, simular vs enviar, fee, ledger, evento, fork, commit, push).
- `.gitignore` excluye `.env`, `.represent-pass/` y cualquier identidad o clave de la Stellar CLI.
- El README termina con el paso de commit y push como **último paso numerado**.
- Plan B sin Codespaces: el README explica cómo clonar el fork y correrlo en local con Node 22 y pnpm.
- Tiempo objetivo del asistente: de Codespace abierto a push en **15 minutos o menos**.

## 13. Antes del evento (checklist del facilitador)

- [ ] `pnpm admin:deploy` en testnet y `config/mapa.json` actualizado en `main`.
- [ ] GitHub Pages publicado y mapa visible.
- [ ] `.env` con `GITHUB_TOKEN` y `pnpm admin:panel` validando el token.
- [ ] Ensayo de punta a punta con 3 cuentas de GitHub desechables o de colaboradores: fork, Codespace, sellar, cerrar, push, y verificar que el panel los marque en verde.
- [ ] `pnpm admin:simular 5` para ver el mapa con datos y luego decidir si se ocultan antes del evento.
- [ ] QR del repo impreso para las mesas.
- [ ] Mensaje a inscritos: llegar con cuenta de GitHub creada y sesión iniciada en el navegador.
- [ ] WiFi de Lucio Caffé probado y hotspot de respaldo para la laptop del proyector.
