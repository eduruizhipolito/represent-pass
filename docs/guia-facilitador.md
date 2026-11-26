# Guía del facilitador · Represent Pass

Solo para Eduardo. Todo en **testnet**.

## Requisitos (laptop o Codespace de admin)

- Rust con target `wasm32v1-none`, Stellar CLI, Node 22 y pnpm.
- En Codespaces: abre el repo con **Code → Codespaces → ⋯ → New with options → Dev container: "Represent Pass (facilitador)"** (`.devcontainer/admin/devcontainer.json`).
- Una identidad `admin` en la Stellar CLI:

```bash
stellar keys generate admin --network testnet --fund
```

El nombre se configura en `config/mapa.json` (`adminIdentidad`). La clave vive en la configuración de la Stellar CLI, fuera del repo; `.gitignore` excluye `.stellar/` y `.soroban/` por si acaso.

## 1. Desplegar el contrato

```bash
pnpm install
pnpm admin:deploy
```

Corre los tests de `contracts/mapa_represent`, compila el wasm, fondea la identidad admin y despliega el contrato con esa cuenta como admin. Escribe el `contractId` en `config/mapa.json`.

Luego súbelo a `main` (los forks y el mapa leen ese archivo):

```bash
git add config/mapa.json
git commit -m "Contrato desplegado"
git push
```

> Si redespliegas, el contrato nuevo empieza vacío. Los asistentes que ya hicieron fork deben hacer `git pull` del original (o "Sync fork" en GitHub).

## 2. Publicar el mapa (GitHub Pages)

1. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. El workflow `.github/workflows/pages.yml` publica `frontend/` y copia `config/mapa.json` como `config.json`. Corre en cada push a `main` que toque `frontend/` o `config/mapa.json`, o a mano desde **Actions → Publicar mapa → Run workflow**.
3. El mapa queda en **https://eduruizhipolito.github.io/represent-pass/**.

Solo se publica desde el repo original (los forks no publican nada).

Para verlo en local: `pnpm mapa` → http://localhost:5173

## 3. Token de GitHub para el panel

1. Crea un token: **GitHub → Settings → Developer settings → Personal access tokens**.
   - *Fine-grained*: "Public repositories (read-only)". Basta.
   - *Classic*: sin scopes, o `public_repo`.
2. Copia `.env.example` a `.env` y pega el token:

```bash
GITHUB_TOKEN=github_pat_xxx
```

`.env` está en `.gitignore`. Nunca lo subas.

## 4. Panel del organizador

```bash
pnpm admin:panel
```

Al arrancar valida el token (`GET /user`) y muestra usuario, scopes y rate limit. Si el token es inválido, se detiene.

Abre **http://localhost:4000** (solo escucha en tu laptop).

| Estado | Condición | Color |
|---|---|---|
| Alerta | Selló pero no se encuentra su fork | Rojo |
| 2 · Sellado, falta push | Selló, su fork no tiene `REPRESENT_PASS.md` válido | Amarillo |
| 1 · Fork hecho | Tiene fork, no ha sellado | Gris |
| 3 · Completo | Selló y su fork tiene `REPRESENT_PASS.md` con la misma cuenta G… | Verde |

- Los pendientes (rojo y amarillo) salen arriba: son a quienes hay que ayudar.
- **Validación anti-trampa:** el push solo cuenta si la cuenta G… del `REPRESENT_PASS.md` del fork es la misma que selló on-chain para ese usuario. Si no coincide, verás la etiqueta **MD NO COINCIDE**.
- Refresco cada 20 s. Usa caché por ETag: las respuestas sin cambios no gastan rate limit.
- **PRUEBA:** los passes creados con `pnpm admin:simular` llevan esta etiqueta, no cuentan en los contadores, no entran al sorteo ni al CSV.
- **Ocultar/Mostrar:** llama a `ocultar()` firmando con la identidad admin de la Stellar CLI. No borra nada: solo lo saca de la pantalla pública.
- **Exportar CSV:** usuario GitHub, nombre, cuenta G…, hash de transacción, SHA del commit, fecha y estado. Es la evidencia de devs activos para BAF.
- **Sorteo:** elige al azar solo entre los **Completo** (sin PRUEBA), con animación para proyectar.

Sin panel:

```bash
pnpm admin:ocultar GABC...          # ocultar de la pantalla
pnpm admin:ocultar GABC... --mostrar
pnpm admin:export                    # CSV en exports/ (ignorado por git)
```

## 5. Ensayo

```bash
pnpm admin:simular 3
```

Crea 3 cuentas desechables, las fondea, las sella y genera sus `REPRESENT_PASS.md` en `.represent-pass/simulados/`. En el mapa aparecen como cualquier pass. En el panel aparecen en **rojo con la etiqueta PRUEBA**, porque no tienen fork real.

Antes del evento, decide si los ocultas (botón **Ocultar** del panel) o redespliegas un contrato limpio con `pnpm admin:deploy`.

Ensayo completo recomendado: 2-3 cuentas reales de GitHub (tuyas de prueba o de colaboradores) haciendo fork → Codespace → `pnpm pass:sellar` → `pnpm pass:cerrar`, y verificar que el panel las marque en **verde**.

## 5b. Probar el flujo del participante con tu propia cuenta (modo prueba)

No puedes hacer fork de tu propio repo, así que hay un modo de prueba que **no aparece en el README**. Abre un Codespace (o tu clon local) en el repo original y agrega `--prueba` a cada comando:

```bash
pnpm check --prueba
# edita pass.json
pnpm pass:sellar --prueba
pnpm pass:ver --prueba
pnpm pass:cerrar --prueba
```

Qué cambia:

- Permite sellar desde el repo original (sin fork).
- Usa una cuenta aparte en `.represent-pass/prueba/` (ignorada por git).
- Sella con el usuario `prueba-<tu-usuario>-xxxx`, así tu usuario real queda libre y el panel lo marca como **PRUEBA** (fuera de contadores, CSV y sorteo).
- `pass:cerrar --prueba` genera `REPRESENT_PASS.md` dentro de `.represent-pass/prueba/` y **no hace commit ni push**.

Al terminar, **no hagas commit de `pass.json`** en el repo original: los participantes deben recibirlo con los `TODO`. Restáuralo con `git checkout -- pass.json`. Para repetir la prueba desde cero, borra `.represent-pass/prueba/`.

## 6. Operación en vivo (8:05 - 8:25 pm)

1. Proyecta el mapa de GitHub Pages en pantalla completa (F11). Está pensado para 1920x1080 sin scroll.
2. Panel abierto en tu laptop. Atiende a los amarillos y rojos.
3. Si alguien escribe algo inapropiado: **Ocultar** en su fila.
4. A las 8:25: **Exportar CSV** y luego **Sorteo**.

## Checklist del día anterior

- [ ] `pnpm admin:deploy` y `config/mapa.json` en `main`.
- [ ] GitHub Pages publicado y mapa visible.
- [ ] `.env` con `GITHUB_TOKEN` y `pnpm admin:panel` validando el token.
- [ ] Ensayo con 3 cuentas de GitHub: fork, Codespace, sellar, cerrar, push, verde en el panel.
- [ ] `pnpm admin:simular 5` para ver el mapa con datos; decidir si se ocultan.
- [ ] QR del repo impreso para las mesas.
- [ ] Mensaje a inscritos: llegar con cuenta de GitHub creada y sesión iniciada.
- [ ] WiFi de Lucio Caffé probado y hotspot de respaldo.
