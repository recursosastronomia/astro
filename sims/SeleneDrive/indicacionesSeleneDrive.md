# ESPECIFICACIÓN TÉCNICA DE IMPLEMENTACIÓN: SELENEDRIVE 90S
**Objetivo:** Desarrollar una aplicación web 3D interactiva, multiplataforma (celular, tablet, PC y laptop) y de arquitectura modular ("caja blanca") que simule la exploración y conducción realista de un rover lunar en la región comprendida entre **80° S y 90° S** (Polo Sur lunar).

---

## 1. MODELADO DEL TERRITORIO (80° S – 90° S) Y DATOS REALES
1. **Sistema de Coordenadas:** Implementar **Proyección Estereográfica Polar Sur Lunar** (`Moon_South_Pole_Stereographic`, centro en 90° S, 0° E, radio lunar medio $R = 1737.4\text{ km}$). Las coordenadas $(X, Z)$ del mundo 3D representan metros reales respecto al Polo Sur $(0,0)$, donde la latitud $80^\circ\text{ S}$ equivale a un radio aproximado de $303\text{ km}$ desde el centro.
2. **Pirámide Multirresolución (Quadtree / Clipmaps):**
   - Cargar dinámicamente teselas (*tiles*) de elevación (DEM) derivadas de LRO LOLA / Quickmap:
     - $80^\circ\text{S} - 85^\circ\text{S}$: 20 m/píxel (`LDEM_80S_20M`).
     - $85^\circ\text{S} - 87.5^\circ\text{S}$: 10 m/píxel (`LDEM_85S_10M`).
     - $87.5^\circ\text{S} - 90^\circ\text{S}$: 5 m/píxel (`LDEM_875S_5M`) y parches locales LROC NAC de 1–2 m/píxel.
   - **Modo de Ejecución Autónoma (Fallback):** Incluir un generador topográfico procedural determinista calibrado con los perfiles reales de elevación, diámetro y pendientes del cráter Shackleton y el macizo Malapert para que el simulador funcione inmediatamente en cualquier navegador sin requerir un servidor externo de teselas.
3. **Cálculo de Alturas y Pendientes:** Implementar interpolación bilineal `getHeightAt(x, z)` y gradiente de pendientes `getSlopeAt(x, z)` (en grados y radianes) que alimenten tanto la malla visual como el motor físico.
4. **Iluminación Astronómica Real (JPL Horizons):**
   - Cielo negro sin atmósfera (`#000000`), sin niebla (*distance fog* desactivada).
   - Luz direccional solar rasante (elevación entre $-1.5^\circ$ y $+1.5^\circ$, acimut configurable o conectado a efemérides de JPL Horizons) con *Cascaded Shadow Maps* (CSM) para proyectar sombras largas y duras de alto contraste, más renderizado de la Tierra fija en el horizonte oscilando por libración.

---

## 2. MOTOR FÍSICO DE CAJA BLANCA ($g = 1.62\text{ m/s}^2$)
Implementar `LunarPhysicsEngine.js` con paso de tiempo fijo (`dt = 1/60` s, con 4 sub-pasos por fotograma):
- **Suspensión y Vuelo Balístico:** Cálculo dinámico de fuerza normal $N = \max(0, k_s \Delta y - c_d v_y)$. Cuando el rover cruza una cresta a alta velocidad, $N = 0$ y entra en caída libre balística (sin tracción ni dirección hasta volver a tocar el regolito).
- **Tracción, Frenado y Derrape:** Círculo de fricción de Mohr-Coulomb sobre regolito ($\mu_{pico} = 0.65$, $\mu_{cin} = 0.45$). Velocidad máxima segura recomendada de $10\text{–}15\text{ km/h}$ en llano y $< 5\text{ km/h}$ en pendientes $> 15^\circ$ o zonas en sombra.

---

## 3. NAVEGACIÓN LUNAR: BRÚJULA VIRTUAL Y SISTEMA "LUNANET GPS"
En la Luna no existe campo magnético dipolar global (las brújulas magnéticas terrestres no funcionan) ni satélites GPS terrestres directos. Implementar un sistema de navegación realista inspirado en la arquitectura **LunaNet / LANS** de la NASA:
1. **Brújula Selenográfica Inercial (Cinta de Rumbo):**
   - Barra horizontal superior estilo aeronáutico/espacial ($0^\circ$ Norte selenográfico hacia el meridiano $0^\circ$ que apunta a la Tierra, $90^\circ$ Este, $180^\circ$ Sur, $270^\circ$ Oeste).
   - Mostrar sobre la cinta marcadores dinámicos de: **Dirección hacia la Tierra** (enlace de comunicaciones), **Acimut del Sol** (recarga solar/deslumbramiento) y **Destino seleccionado (Waypoint)**.
2. **Receptor de Posicionamiento Lunar (PNT / Coordenadas Selenográficas):**
   - Conversión bidireccional en tiempo real entre posición 3D $(X, Z)$ y coordenadas selenográficas exactas (`Latitud °S`, `Longitud °E/O`, `Elevación en metros` respecto al radio lunar medio).
   - Indicador de estado de enlace **LunaNet / Tierra (Line-of-Sight)**: calcular mediante *raycasting* topográfico si la Tierra o un relé orbital son visibles desde la posición actual del rover o si el vehículo ha entrado en una **Zona en Sombra Permanente (PSR)** con pérdida de señal directa.
   - Trazado de **ruta de migas de pan (Breadcrumbs)** sobre el terreno y minimapa para poder regresar al punto de partida.

---

## 4. CATÁLOGO DE DESTINOS DE INTERÉS (WAYPOINTS REALES)
Incluir un selector rápido de teletransportación y navegación guiada con ficha científica breve para cada punto de interés real entre $80^\circ\text{ S}$ y $90^\circ\text{ S}$:

1. **Borde del Cráter Shackleton (Cresta de Luz Eterna)** — `89.54° S, 129.78° E`
   - *Descripción:* Borde de un cráter de $21\text{ km}$ de diámetro y $4.2\text{ km}$ de profundidad. Recibe iluminación solar casi continua mientras su interior permanece en oscuridad perpetua con hielo de agua.
2. **Cresta de Conexión (Connecting Ridge - Sitio Candidato Artemis)** — `89.45° S, 224.00° E` (`-136.0°`)
   - *Descripción:* Puente topográfico elevado entre Shackleton y el cráter de Gerlache; terreno ideal para probar conducción en crestas estrechas con vistas a ambos cráteres.
3. **Macizo Malapert (Pico de Comunicaciones)** — `86.00° S, 2.70° E`
   - *Descripción:* Montaña lunar de más de $5\text{ km}$ de altura respecto al entorno; punto privilegiado con visibilidad directa e ininterrumpida hacia la Tierra.
4. **Mons Mouton (Meseta Plana)** — `85.60° S, 31.00° E`
   - *Descripción:* Meseta elevada de cima notablemente plana (~$100\text{ km}$ de ancho), perfecta para pruebas de velocidad máxima ($15\text{ km/h}$) y derrape controlado.
5. **Cráter Cabeus (Zona de Impacto LCROSS)** — `84.90° S, 324.50° E` (`-35.5°`)
   - *Descripción:* Cráter profundo donde la misión LCROSS confirmó la presencia de agua y compuestos volátiles en 2009; ideal para probar conducción con focos LED del rover dentro de zonas de sombra permanente (PSR).
6. **Cráter de Gerlache (Borde de Exploración)** — `88.50° S, 292.00° E` (`-68.0°`)
   - *Descripción:* Cráter adyacente al Polo Sur con pendientes escarpadas para poner a prueba el límite de inclinación segura ($20^\circ$).

---

## 5. SISTEMA DUAL DE CÁMARAS (POV CABINA Y VISTA EXTERNA)
Alternancia instantánea mediante tecla `C` o botón táctil en pantalla:
- **Vista 1: Cabina del Conductor (`COCKPIT_POV`):**
  - Vista en primera persona desde el puesto de pilotaje con marco estructural minimalista, visor antirreflejos y tablero de instrumentos diegético en 3D (velocímetro, inclinómetro de cabeceo/alabeo con alerta > $20^\circ$ y horizonte artificial).
  - Estabilización suave de cámara para amortiguar los rebotes verticales en $1/6\text{ g}$, permitiendo mirar alrededor arrastrando el dedo o el ratón.
- **Vista 2: Externa de Persecución (`CHASE_CAM` - Estilo Juegos de Carreras):**
  - Cámara situada detrás y ligeramente por encima del rover con seguimiento elástico (*spring-damper*), ligero aumento de FOV al acelerar, detección de colisión contra el terreno y visualización de partículas balísticas de polvo lunar levantadas por las ruedas.

---

## 6. GRABADORA DE RECORRIDO (CLIP DE VIDEO CORTO CON MARCA DE AGUA)
Implementar un módulo `ClipRecorder.js` usando las APIs nativas del navegador (`HTMLCanvasElement.captureStream(30)` + `MediaRecorder` en formato `.webm` o `.mp4` según soporte del dispositivo, sin librerías pesadas externas):
1. **Grabación de Clips Cortos (8 a 15 segundos):**
   - Botón accesible (`REC` con contador circular de progreso) para grabar un fragmento del recorrido en curso (ej. un salto sobre un cráter o el descenso por una cresta).
2. **Composición en Tiempo Real con Marca de Agua (Canvas Overlay):**
   - Al grabar, renderizar sobre una capa oculta (o directamente en el flujo de exportación) una marca de agua limpia y estética en la esquina inferior que incluya:
     - Logotipo/título del simulador y hashtag **`#SeleneDrive`** (configurable, ej. `#MoonTrip`).
     - Telemetría estampada del momento: Coordenadas (`Lat/Lon`), Velocidad (`km/h`), Pendiente (`°`) y Lugar de interés cercano (ej. *Shackleton Rim*).
3. **Compartir y Descargar Multiplataforma:**
   - Al finalizar los segundos de grabación, mostrar una previsualización instantánea con botón de **Descargar Video** y botón **Compartir** (`navigator.share` en celulares/tablets para enviar directamente a redes sociales o mensajería).

---

## 7. INTERFAZ ADAPTATIVA MULTIDISPOSITIVO (MÓVIL, TABLET, PC Y LAPTOP)
- **Detección Automática de Entrada:**
  - *Dispositivos Táctiles (Celular / Tablet):* Pedales táctiles de acelerador y freno a la derecha, joystick virtual o botones de dirección a la izquierda, respetando `env(safe-area-inset-*)` y bloqueo opcional a orientación horizontal (*landscape*) para mayor comodidad.
  - *PC / Laptop:* Controles `WASD` / Flechas, `Espacio` (freno), `C` (cambiar cámara), `L` (focos LED del rover para zonas en sombra), `R` (grabar clip) y soporte nativo para `Gamepad API`.
- **Rendimiento:** Escalado dinámico de `devicePixelRatio` (máx. `1.5` en móviles, `2.0` en escritorio) para garantizar fluidez en cualquier pantalla.