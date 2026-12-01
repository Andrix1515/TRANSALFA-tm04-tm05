# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

## Módulo geográfico TRANSALFA

La sección **Rutas y franjas** incluye un mapa MapLibre, las secuencias de paraderos de TM-04 y TM-05, un editor y una animación demostrativa ligada a las asignaciones `X(i,j)` de la solución MILP. La animación es una representación de la programación matemática, no seguimiento GPS ni horarios reales.

### Ejecutar

Importa los datos y ejecuta FastAPI en una terminal:

```powershell
# Sustituye el ejemplo por un contacto real del proyecto.
$env:TRANSALFA_NOMINATIM_USER_AGENT = "NombreDeLaAplicacion/1.0 (contacto válido)"
python -m backend.geo.import_route_data
python -m uvicorn backend.main:app --reload
```

En una segunda terminal inicia Vite:

```powershell
npm run dev
```

El importador valida el orden y nombres originales, límites de Huancayo, WGS84 y los conteos antes de guardar. Configura un User-Agent identificable y un contacto válido antes de usar la búsqueda Nominatim; las consultas están limitadas y cacheadas en `backend/data/geo_cache/`. MapLibre carga el estilo oscuro de CARTO y requiere conexión a internet para el mapa base. Los cambios del editor y las geometrías OSRM se guardan en `backend/data/geographic_routes.json`.

### Publicar en Render y Vercel

Despliega el repositorio como **Web Service** en Render usando la raíz del proyecto:

- Build command: `pip install -r backend/requirements.txt`
- Start command: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`

En Render configura `CORS_ORIGINS` con el dominio de Vercel, por ejemplo `https://tu-app.vercel.app`.
Despliega también la raíz del repositorio en Vercel con el preset Vite y define
`VITE_API_BASE_URL` con la URL pública del servicio Render, sin `/` al final. Después de
cambiar esa variable, vuelve a desplegar Vercel. El archivo `vercel.json` habilita las rutas
directas de la SPA.

Los escenarios personalizados y las ediciones geográficas se escriben en archivos locales.
En un servicio alojado, esos cambios pueden perderse al reiniciar o volver a desplegar; para
conservarlos de forma fiable hace falta almacenamiento persistente.

### API geográfica

- `GET /api/v1/routes/geographic`: rutas, fuentes, paraderos, segmentos y estados.
- `GET /api/v1/routes/{route_id}/stops[?direction=ida|vuelta]`
- `GET /api/v1/routes/{route_id}/geometry[?direction=ida|vuelta]`
- `POST /api/v1/routes/{route_id}/stops/{stop_id}/geocode`: consulta candidatos para un solo paradero.
- `PATCH /api/v1/routes/{route_id}/stops/{stop_id}`: edición, selección de candidato y orden.
- `POST /api/v1/routes/{route_id}/stops`: agregar paradero.
- `DELETE /api/v1/routes/{route_id}/stops/{stop_id}?direction=ida|vuelta`
- `POST /api/v1/routes/{route_id}/rebuild`: reconstrucción explícita de segmentos sobre OSRM.
- `POST /api/v1/routes/{route_id}/validate`: validar puntos revisados.

### Procedencia y límites

Las secuencias e itinerarios de trabajo corresponden a las fichas de WikiRoutes TM-04 y TM-05, editadas el 19 de marzo y el 1 de mayo de 2019, respectivamente, y a la ficha de Alfa S.A. (TRANSALFA). Las coordenadas se importan de `trans_alfa_tm04_tm05_huancayo.json`; las fuentes individuales se conservan junto a cada punto, incluidas las coordenadas de Google Maps Places, Mapcarta y OpenStreetMap declaradas en el archivo. El PDF de los anexos universitarios no pudo verificarse porque el enlace del repositorio presentó una página de protección; sus longitudes se conservan únicamente como referencia histórica proporcionada para el proyecto. Estas referencias no certifican la vigencia actual de los recorridos.

El archivo de coordenadas declara **157 paraderos validados** y deja **73 pendientes**; los puntos aproximados conservan su nivel de precisión y los pendientes no reciben coordenadas inventadas. La geometría OSRM se reconstruye bajo demanda y solo entre puntos consecutivos disponibles: los segmentos con extremos pendientes permanecen abiertos. Cinco tramos con coordenadas idénticas consecutivas se señalan como desconectados para revisión y no se unen artificialmente. Nominatim ofrece candidatos para los puntos restantes, pero no los valida automáticamente. Las longitudes geográficas parciales son independientes de las distancias modeladas (46 km para TM-04 y 26 km para TM-05) y no alteran costos ni márgenes del solver.

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
