# Batalla astronómica · Sistema Solar

> Antes se llamaba «Cartas astronómicas» (cambio de nombre: 2/12/2026). El servidor `Code.gs` conserva el nombre anterior en sus comentarios y avisos hasta la próxima publicación en Apps Script.

Juego de naipes de astronomía: un duelo de datos con 30 astros del Sistema Solar. Se juega entre dos celulares, que se invitan con un código QR. Las partidas y las jugadas se guardan en la planilla **adriancartas** (https://docs.google.com/spreadsheets/d/1FufzI9K0DzNpW6vYBhNP6ddsmZZS-scbxc-9uCUt40o/edit) en el momento en que ocurren.

**Naipes y mecánica de juego:** Prof. Adrián Basedas · DGES - Observatorio Astronómico Liceo n°9
**Juego entre dispositivos:** con la colaboración del plantel UE · Astronomía para todos · DGES - EDyTIC
Contacto: recursosastronomia@uruguayeduca.edu.uy · Contenidos bajo licencia CC BY-SA 4.0.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | **El juego: es el archivo que se abre para jugar.** Partidas entre dos celulares, práctica contra la computadora, catálogo, ranking e impresión de naipes. |
| `css/base.css`, `fonts/`, `js/tema.js` | Capa visual de la versión p1: tipografías de p1 (Bricolage Grotesque y Atkinson Hyperlegible, licencia OFL), paleta, modo noche y alto contraste con las claves comunes de p1 (`astro-tema`, `astro-contraste`). |
| `js/vendor/qrcode.min.js` | Generador de QR (qrcodejs 1.0.0, licencia MIT, ver `LICENSE-qrcodejs.txt`). Copia local: antes se cargaba de cdnjs. |
| `config.js` | La URL del servidor (Apps Script). Se completa una sola vez; con eso el juego se conecta solo. |
| `data.js` | Mazo original del Prof. Basedas (30 cartas, 10 datos cada una). Lo usan la práctica y el catálogo cuando no hay planilla conectada. |
| `img/` | Imágenes de las cartas (`<id>.jpg`). |
| `Code.gs` | El servidor: se pega en Apps Script, dentro de la planilla. Ya trae el ID de la planilla *adriancartas* (constante `ID_PLANILLA`). |
| `manifest.json`, `sw.js`, `icon.svg` | Instalación como app y funcionamiento sin conexión de la práctica y el catálogo. |

**Versión p1** (migrada desde `GithubUE/naipes` el 2/12/2026): no depende de la carpeta `../ue/`; usa la misma planilla y el mismo servidor (`config.js`), así que las partidas y el ranking son los mismos en las dos versiones. No incluye `versiones_anteriores/` ni `video/` (siguen en `GithubUE/naipes`). El service worker usa caché `naipes-p1-…` y solo borra sus propias versiones viejas.

## Puesta en marcha (una sola vez)

1. **Planilla.** Abrir la planilla, ir a *Extensiones › Apps Script*, borrar lo que haya y pegar todo `Code.gs`. Guardar.
2. **Crear las hojas.** Elegir la función `setup` y tocar *Ejecutar*. Aceptar los permisos con tu cuenta. Se crean:
   - **Mazo**: las 30 cartas de Basedas, con los valores en el mismo formato que en las cartas impresas (`0,387`, `1.407,6`, `2,2e-12`). Una nota corta va después de `|`, por ejemplo `2,21|semieje`.
   - **Parámetros**: `rondas_tope`, `segundos_actualizacion`, `segundos_cache_mazo`, `segundos_turno` (tiempo para elegir; al terminar se elige un dato al azar; 0 = sin límite).
   - **Partidas**: una fila por partida (código, estado, turno, jugadores, cartas de cada uno, centro de la mesa, última jugada).
   - **Jugadas**: el historial de cada ronda, con los valores comparados.
   - **Finales**: una fila por partida terminada, con el ganador, el motivo (juntó todas las cartas, tope de rondas o abandono), las rondas y la duración.
   - **Jugadores**: partidas jugadas, ganadas, perdidas, empatadas y abandonadas de cada nombre.
   - **Ranking**: iniciales, modalidad, jugadas y segundos de cada partida ganada juntando todo el mazo.
3. **Publicar el servidor.** *Implementar › Nueva implementación ›* **Aplicación web**. *Ejecutar como:* **Yo**. *Quién tiene acceso:* **Cualquier persona**. Copiar la URL que termina en `/exec`.
4. **Conectar (una sola vez).** Abrir `config.js` y pegar la URL entre las comillas:
   `window.NAIPES_API = "https://script.google.com/macros/s/…/exec";`
   Subir el cambio a GitHub. Desde ese momento el juego se conecta solo: los estudiantes no configuran nada y no ven el panel *Conexión con la planilla*.
   Para revisar la conexión como docente: abrir `…/naipes/?docente`. Aparece el panel y debe decir "Conectada: 30 cartas".

El juego tiene que estar publicado dentro del portal (por ejemplo `GithubUE/naipes/`), porque toma la barra, los modos y las tipografías de `../ue/`.

## Una partida (modo clásico con selección silenciosa)

1. Primer celular: escribir el nombre y tocar **Crear partida e invitar**. Aparecen un QR y un código de 4 letras.
2. Segundo celular: escanear el QR con la cámara y escribir el nombre (sin cámara, se puede escribir el código).
3. **Reparto y navegación libre.** Cada jugador recibe la mitad del mazo y la recorre en un carrusel. La carta del centro es su **carta activa**. Ninguno ve las cartas del otro.
4. **Jugada silenciosa del atacante.** Ataca quien tiene el turno (al azar al principio; después, quien ganó la mano anterior). Deja su carta activa en el centro y toca un dato.
5. **Resolución automática.** En ese instante el juego toma la carta que el rival tiene en el centro de su pantalla, compara el mismo dato y muestra el resultado en los dos celulares a la vez. Cada celular informa a la planilla su carta activa cada vez que el carrusel se detiene (columnas ocultas `activa_anfitrion` y `activa_invitado`), sin que el rival la vea.
6. **Consecuencia.** Gana el valor más alto: se lleva las dos cartas al final de su mano y ataca de nuevo. En empate, las cartas van al centro, sigue atacando el mismo jugador y el próximo ganador se las lleva.
7. Gana quien junta todo el mazo. Si se llega a `rondas_tope`, gana quien tenga más cartas.

El atacante tiene `segundos_turno` para elegir y puede sumar 30 segundos con el botón «+30 s» todas las veces que necesite (WCAG 2.2.1). Si el tiempo se termina, se juega un dato al azar con la carta activa.

Si un celular se cierra o se recarga, en el inicio aparece **Volver a la partida XXXX**.

## Ranking

- Entra quien gana **juntando las 30 cartas** (no cuentan el tope de rondas ni los abandonos). Escribe 3 iniciales; se rechazan combinaciones inconvenientes, tanto en el juego como en la planilla.
- Orden principal: **menos jugadas** (mínimo posible: 15), y a igual cantidad, **menos tiempo**. También se puede ver ordenado por tiempo.
- Las partidas entre dos celulares y las de práctica (por nivel) van en tablas separadas. En las partidas entre celulares, las jugadas y el tiempo los mide la planilla, no el teléfono.
- El ranking se muestra como los créditos de una película: los primeros 15 pasan despacio y después acelera hasta la fila de quien acaba de terminar, que queda resaltada. Tiene botones para pausar y saltar.
- Para borrar una entrada inconveniente, se elimina su fila en la hoja **Ranking**.

## Modificar desde la planilla

- **Mazo**: se pueden corregir valores o agregar cartas (`id` en minúsculas, igual al nombre de su imagen en `img/`). Los cambios llegan al juego en unos 30 segundos. Si el mazo queda impar, un jugador recibe una carta más. El tipo tiene que ser uno de los seis de `data.js` para tomar su color.
- **Partidas**: `mano_anfitrion`, `mano_invitado` y `pozo` son listas de `id` separadas por comas; la primera es la carta visible. `turno` vale `anfitrion` o `invitado`; `estado` vale `esperando`, `jugando` o `fin`. Las columnas ocultas guardan los tokens de cada celular: no hay que tocarlas.
- **Parámetros**: con muchas parejas jugando a la vez conviene subir `segundos_actualizacion` a 3 o 4.

Si se cambia `Code.gs`: *Implementar › Gestionar implementaciones › Editar › Versión nueva*. Así la URL `/exec` no cambia.

## Imprimir los naipes

En *Catálogo › Imprimir naipes* se imprimen las 30 cartas en 63 × 88 mm, 9 por hoja A4 (4 hojas). Conviene activar "Gráficos de fondo" en el diálogo de impresión.

## Accesibilidad (WCAG 2.2 AA)

- Revisado con axe-core en todas las pantallas (inicio, sala con QR, mesa, enfrentamiento, final con iniciales, ranking, catálogo, carta ampliada y reglas), en modo claro, noche y alto contraste, en celular y computadora: sin fallas. Sin desplazamiento horizontal a 320 px.
- Teclado: todo se maneja con Tab, Enter y las flechas (carrusel). Foco visible también sobre las cartas oscuras.
- Movimiento: el efecto de naipe (inclinación y brillo) se desactiva con «reducir movimiento» del sistema y en alto contraste. El ranking tipo créditos tiene Pausar y Saltar. El punto de «esperando» se detiene a los 5 segundos.
- Tiempo: botón «+30 s» ilimitado y aviso a los 20 segundos para lectores de pantalla.
- Celular: botones ‹ › para recorrer la mano sin deslizar.
