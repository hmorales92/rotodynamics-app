# Rotodynamics Calculator

Calculadora de rotodinámica basada en las hojas de Excel de Wilpat Inc.:

1. **Conversión de vectores de vibración**: desplazamiento, velocidad y aceleración en Hz o CPM, con detección pico, pico a pico o RMS para cada magnitud y convención de fase de atraso (Bently Nevada / System 1) o de adelanto.
2. **Balanceo**:
   - hojas de 1, 2 (variantes A/B/C) y 3 planos, iguales al Excel;
   - **N planos × M puntos**: coeficientes de influencia generales (hasta 6 planos y 16 puntos, por ejemplo sondas X e Y en cada cojinete o varias velocidades) con mínimos cuadrados ponderados, pesos de prueba retirados o dejados puestos, balanceo en un arranque con coeficientes conocidos, corrida de verificación con ajuste fino y vibración residual predicha;
   - **tolerancia y peso de prueba**: desbalance residual permitido por API 617/684 (4W/N) e ISO 21940-11 (grado G), y el peso de prueba que da una fuerza elegida (10 % de la carga del cojinete por defecto);
   - aviso cuando un peso de prueba cambió poco la vibración (menos del 30 %), en todos los casos;
   - reparto de un peso entre dos agujeros.
3. **Coupling Draw-Torque & Thrust Load**: presión y torque por ajuste de interferencia, avance (draw) de acoples cónicos y carga de cojinetes de empuje.

Todo funciona en unidades inglesas y métricas (botón Inglés | Métrico arriba a la derecha) y en español o inglés (botón ES | EN).

En las pestañas de balanceo, **Trabajo e informe** guarda los datos con el equipo, planta, analista, fecha y notas; permite cargarlos después, exportarlos o importarlos en JSON (para pasarlos a otro computador), exportar los resultados a CSV e imprimir un informe o guardarlo como PDF.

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

Los cálculos corren en el navegador (`frontend/src/lib/*Engine.ts`), así que el archivo único no necesita el backend. La app nunca llama al backend: los motores TypeScript son los que se usan y los motores Python son la referencia contra la que se prueban (ver abajo).

### Backend (FastAPI), opcional

El backend contiene los motores de referencia en Python (las pruebas se escriben contra ellos) y los expone como API opcional; la interfaz no lo necesita.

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
- **Fase y ángulos de los pesos (N planos)**: la fase de atraso se mide contra la rotación. Si los ángulos de los pesos se miden en el sentido contrario al de la fase (atraso con ángulos a favor de la rotación, o adelanto con ángulos contra la rotación), la app los refleja al entrar y al salir, así que la corrección queda en el sentido en que mides.
- **N planos × M puntos**: S_ij = C_ij / W_j, con C_ij = B_ij − A_i (pesos retirados) o B_ij − B_i,j−1 (pesos dejados puestos). La corrección resuelve A + S·W = 0 si hay tantos puntos como planos, o minimiza la vibración residual ponderada (mínimos cuadrados por QR) si hay más puntos. El índice de condición es √|det(SᴴS)| / ∏‖columna‖ (1 = independientes, cerca de 0 = mal condicionado); en las hojas de 2 y 3 planos se calcula por filas, así que los dos números pueden diferir.
- **Tolerancias**: API U [oz·in] = 4·W [lb] / N (SI: 6350·W [kg] / N); ISO U [g·mm] = 9549·G·m [kg] / N; W o m es la carga del cojinete del plano y N la velocidad máxima continua. El desbalance de cada plano es el peso de corrección por el radio; el residual tras la corrección sale del ajuste fino de la corrida de verificación.
- **Detección de amplitud**: para una onda senoidal, p-p = 2 × pico y RMS = pico / √2.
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
