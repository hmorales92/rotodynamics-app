# Rotodynamics Calculator

Calculadora de rotodinámica basada en las hojas de Excel de Wilpat Inc.:

1. **Vibration Vector Conversion**: desplazamiento (pico a pico), velocidad y aceleración (pico), en Hz o CPM.
2. **Balancing 1 to 3 Planes**: balanceo por coeficientes de influencia en 1, 2 (variantes A/B/C) y 3 planos, más el reparto de un peso entre dos agujeros.
3. **Coupling Draw-Torque & Thrust Load**: presión y torque por ajuste de interferencia, avance (draw) de acoples cónicos y carga de cojinetes de empuje.

Todo funciona en unidades inglesas y métricas (botón English | Metric arriba a la derecha).

## Usar la calculadora: un solo archivo

La forma más simple es el archivo **`Rotodynamics.html`**: contiene toda la aplicación, se abre con doble clic en Chrome, Edge o Firefox, funciona sin internet y no instala nada.

Para obtenerlo, elige una opción:

- **Descargarlo de GitHub**: en la pestaña *Actions* del repositorio, abre la última ejecución verde de *CI* y descarga el artefacto `Rotodynamics-html` (es un .zip con el archivo dentro).
- **Crearlo en tu computador** (necesita [Node.js](https://nodejs.org) 20 o más nuevo, solo para crearlo):
  - Windows: doble clic en `crear-archivo-unico.bat`.
  - macOS o Linux: `./crear-archivo-unico.sh`.

  El archivo queda en la carpeta raíz del proyecto como `Rotodynamics.html`.
- **Con npm**: `cd frontend && npm ci && npm run build:single` deja el archivo en `frontend/dist-single/Rotodynamics.html`.

Cosas útiles de saber:

- Los datos que escribes se guardan en ese navegador y ese computador (no se envían a ningún lado). Cada calculadora guarda valores separados para unidades inglesas y métricas.
- Cada tarjeta tiene **Load example** (carga un caso de ejemplo) y **Clear** (borra los datos).
- **Print / PDF** imprime la página o la guarda como PDF.
- Puedes copiar `Rotodynamics.html` a una memoria USB o enviarlo por correo; no depende de otros archivos.

## Desarrollo

### Frontend (React 19 + TypeScript + Vite + Tailwind v4)

```bash
cd frontend
npm install
npm run dev            # http://localhost:5173
npm run lint
npm test               # vitest: motores TS contra Python + pruebas de pantalla
npm run build          # versión normal en dist/
npm run build:single   # un solo archivo en dist-single/Rotodynamics.html
npm run smoke:single   # comprueba que ese archivo arranca (file:// y http)
```

Los cálculos corren en el navegador (`frontend/src/lib/*Engine.ts`), así que el archivo único no necesita el backend.

### Backend (FastAPI), opcional

El backend expone los mismos cálculos como API y es la referencia para las pruebas.

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload   # http://localhost:8000/docs
pytest tests/
```

### Pruebas y espejo Python ↔ TypeScript

- `backend/tests/` valida los motores Python con valores del Excel y con rotores sintéticos de solución conocida.
- `backend/scripts/export_engine_fixtures.py` genera `frontend/src/lib/__fixtures__/engine-cases.json` con entradas y resultados de Python. `frontend/src/lib/engines.test.ts` exige que los motores TypeScript den lo mismo. Si cambias un motor Python, vuelve a ejecutar el script (la prueba `test_engine_fixtures.py` avisa si el JSON quedó desactualizado).
- GitHub Actions (`.github/workflows/ci.yml`) corre todo lo anterior y publica `Rotodynamics.html` como artefacto.

## Notas de cálculo

- **Convención de ángulos**: 0° arriba y aumentan en sentido horario en los gráficos polares, igual que en las hojas de Excel.
- **Vibración**: desplazamiento en pico a pico; velocidad y aceleración en pico (0-pk). Cada resultado muestra también su valor en el otro sistema de unidades. Los gráficos de vibración muestran solo la fase, porque las tres magnitudes tienen unidades distintas.
- **Peso de calibración negativo**: significa peso retirado; equivale a un peso positivo a 180°.
- **Si el peso de prueba se deja instalado**: además del peso a agregar (Wa), se muestra la corrección cuando el peso de prueba queda en el rotor (Wa − W).
- **Avisos de confiabilidad** (reglas prácticas, no límites del Excel):
  - 1 plano: si la respuesta |C| es menor que el 30 % de la vibración inicial, el peso de prueba fue pequeño y el resultado puede no ser confiable.
  - 2 y 3 planos: *condition index* = |det S| / producto de las normas de las filas de S, entre 0 y 1. Por debajo de 0.2 los planos responden casi igual y errores pequeños de lectura dan pesos grandes y poco fiables.
- **Reparto de peso**: reparte un peso entre los dos agujeros vecinos de N agujeros equiespaciados (agujero 1 en el ángulo indicado, numerados en el sentido de los ángulos), de modo que la suma vectorial sea el peso original.
- **Constantes del Excel**: se conservan tal como están en las hojas (por ejemplo 63000 para HP y 9548.8 para kW, frente a 63025 y 9549.3 exactos), para que los resultados coincidan con el Excel.

## Estructura

```
backend/app/modules/<módulo>/   constants.py, models.py, engine.py, router.py
backend/tests/                  pruebas pytest
frontend/src/lib/               motores de cálculo en TypeScript (espejo del backend)
frontend/src/components/        páginas y tarjetas de cada módulo
crear-archivo-unico.bat / .sh   crean Rotodynamics.html
```

Ver `CLAUDE.md` para la guía de cómo agregar un módulo nuevo.
