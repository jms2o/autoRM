# Trazo Studio

**Estado actual: v0.19.** Primera exportación IFC de arquitectura, IFC4 ADD2 TC1, con informe previo de objetos, propiedades, materiales, geometría y límites. Conserva las funciones anteriores; las secciones por versión documentan su evolución y límites.

Editor arquitectónico web, primera entrega funcional. **No es AutoCAD ni ofrece equivalencia completa con AutoCAD Architecture/MEP.**

## Versión publicada en ChatGPT Sites

React + TypeScript + Vite, plano vectorial SVG y visualización Three.js. Los documentos se almacenan localmente en el navegador. Cada guardado explícito conserva hasta 10 versiones por proyecto. Exportar `.trazo.json` permite conservar una copia fuera del navegador. No se ha conectado MySQL en Sites.

### Funciones implementadas

- Barra de comandos con alias en español e inglés, autocompletado, historial y catálogo `HELP`. Incluye `LINE`, `WALL`, `COPY`, `MOVE`, `ERASE`, `ZOOM`, `SAVE` y controles de vista.
- Área de dibujo ampliada, paneles de capas, propiedades y herramientas ocultables; `Ctrl+0` o `CLEANSCREEN` alterna el modo ampliado. Las preferencias de paneles se conservan en este navegador.
- `COPY` por punto base y destino conserva las aberturas del muro copiado. Coordenadas numéricas y distancias, `FINISH` para terminar y `CLOSE` para cerrar cadenas de líneas o muros.

- Muros rectos con longitud, espesor y altura; puertas y ventanas hospedadas en muros con validación de ancho, altura y solapamientos.
- Líneas, círculos, espacios rectangulares, textos y cotas lineales.
- Selección múltiple con Shift, mover, duplicar, eliminar, deshacer y rehacer.
- Coordenadas absolutas `x,y`, relativas `@dx,dy` y polares `@distancia<ángulo`.
- Rejilla de 0.10 m, modo ortogonal y referencias a extremos, centros y puntos medios.
- Capas con visibilidad, color y bloqueo; niveles con elevación y copia de plantas.
- Vista 3D del modelo con huecos reales de aberturas, órbita y niveles.
- Resumen geométrico de superficies, longitudes y volumen de muros.
- Importación/exportación del formato nativo, SVG y DXF 2007 AC1021 de planta 2D (alcance y pérdidas en v0.18).
- Impresión/PDF mediante el navegador, papel A3/A4 y escala explícita.

> Las secciones anteriores a v0.18 son un registro histórico: sus menciones a DXF R12, texto ASCII y bloques descompuestos describen el exportador sustituido en esta entrega.

### Edición 2D v0.3

La cinta tiene pestañas **Dibujar** y **Modificar**; ambas pueden ocultarse. Las operaciones entran en el historial de deshacer/rehacer y en el guardado local.

| Comando | Uso |
| --- | --- |
| `TRIM` / `RECORTAR` | Selecciona límites con Shift, activa el comando y pulsa el tramo que quitarás. Sin selección, usa todos los límites visibles del nivel. «Usar todos» limpia la selección de límites. |
| `EXTEND` / `EXTENDER` | Elige límites de la misma forma y pulsa cerca del extremo que prolongarás. Busca el límite más próximo en esa dirección. |
| `OFFSET 0.20` / `DESFASE` | Selecciona una línea, muro recto o círculo; marca el lado de la copia. La distancia también se puede cambiar en el cuadro de la herramienta o escribiendo un número. |
| `ROTATE` / `GIRAR` | Selecciona objetos, indica centro por clic o `x,y`, y escribe grados, por ejemplo `90`. Un segundo punto indica la dirección del giro desde el eje X. |
| `MIRROR` / `ESPEJO` | Selecciona objetos y marca dos puntos del eje. Crea una copia reflejada con aberturas asociadas y conserva los originales. |
| `SCALE` / `ESCALAR` | Selecciona objetos, indica base y escribe un factor positivo, por ejemplo `1.5`. |

El ajuste a referencias incluye intersecciones línea/línea y línea/círculo y pies perpendiculares desde un punto base; se consideran también los ejes de muros. `F3` alterna referencias y `F8` alterna orto. Los puntos escritos conservan sus coordenadas exactas.

**Alcance de estas herramientas:**

- Recortar y extender modifican líneas y muros rectos. Los límites pueden ser líneas, ejes de muros o círculos finitos del mismo nivel. No se prolongan los límites implícitamente. No recortan círculos ni crean arcos.
- Al dividir o extender un muro, las aberturas mantienen su posición física y se reasignan al fragmento correcto. Se rechaza un corte que atraviese o elimine una abertura; el usuario debe moverla o borrarla primero.
- El desfase de un muro crea otro muro sin copiar puertas o ventanas. No resuelve uniones entre muros.
- Giro, espejo y escala incluyen las aberturas dependientes. No transforman una abertura aislada de su muro. Las capas bloqueadas protegen también los elementos dependientes.
- Escala afecta la planta, espesores, radios, anchos de aberturas, tamaño de texto y separación de cotas. Conserva alturas, antepechos y elevaciones.
- Los espacios siguen siendo rectángulos alineados con los ejes: solo permiten giros de múltiplos de 90° y espejos compatibles. Se rechazan otras transformaciones sin modificar el proyecto.
- Textos y rótulos se mantienen horizontales y legibles al girar o reflejar; cambia su posición, no su orientación tipográfica.

### Límites generales

- DXF intercambia el subconjunto 2D documentado en v0.18. El modelo interno usa metros y el archivo declara unidades elegidas. La arquitectura se exporta como geometría de planta y pierde su parametría; conserva `.trazo.json` como respaldo completo.
- Las cantidades son estimaciones geométricas. El resumen lateral conserva sus sumas por objeto; Presupuesto calcula uniones por nivel y materiales netos como se describe en las entregas posteriores. No son cálculos estructurales.
- El área corresponde a rectángulos dibujados manualmente; no detecta recintos cerrados.
- Los espacios rectangulares conservan su piso visual implícito. Las losas editables rectangulares y poligonales tienen el alcance descrito en v0.5 y v0.11.
- No hay apertura DWG, importación IFC, MEP, restricciones paramétricas generales ni cálculo estructural. La primera exportación IFC tiene el alcance de v0.19. La importación DXF, los objetos de arquitectura y las vistas verticales tienen el alcance descrito en las entregas posteriores.
- No hay colaboración en tiempo real. Borrar los datos del navegador elimina el guardado local; exporta copias.
- La vista 3D requiere WebGL. El trabajo detallado se recomienda en escritorio.

## Desarrollo y validación

Node.js 22.12 o posterior. `npm ci`, `npm run dev`, `npm test`, `npm run check`, `npm run build`.

Las pruebas comprueban integridad del modelo, aberturas, volumen neto, eliminación de dependencias, proyección de puntos y ajuste ortogonal. El renderizador WebGL es JavaScript; el modelo y el editor usan TypeScript estricto.

## Preparación para Hostinger Business + MySQL

Destino actual: **https://stately-beige-shark-17.hostingersite.com/**. No conectar ni modificar `betaulountasociados.com` ni sus DNS.

El directorio `server/` contiene la API Express/MySQL de cuentas, sesiones y revisiones. El despliegue temporal actual tiene MySQL y se valida con operaciones autenticadas de guardado y recuperación; las instrucciones siguientes son la guía inicial de configuración. Sites conserva almacenamiento local, sin esa API. Mantén backups y revisión operativa antes de confiarle planos reales.

1. Usar `package.hostinger.json` como `package.json` en una copia destinada a Hostinger, e instalar sus dependencias generando su propio lockfile.
2. Crear una nueva aplicación Node.js en el sitio correcto; comprobar primero cualquier contenido existente.
3. Configurar `DB_HOST=127.0.0.1`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` o `DATABASE_URL` como secretos del servidor.
4. Configurar `NODE_ENV=production`, `APP_ORIGIN=https://stately-beige-shark-17.hostingersite.com`, `VITE_API_ENABLED=true` (antes del build) y `ALLOW_REGISTRATION` según la política de acceso. Nunca publicar contraseñas en variables `VITE_*`.
5. Ejecutar `npm run db:migrate`; build `npm run build`; arranque `npm start`, entrada `dist-server/index.js`.
6. Verificar creación de cuenta, aislamiento entre propietarios, sesión, guardado, conflictos de revisión, restauración, backups y HTTPS antes de usar planos reales.

La API usa consultas parametrizadas, contraseñas derivadas con scrypt, sesiones HttpOnly con token hash, control de origen para escrituras, validación compartida del documento y revisiones optimistas en transacciones. Deben verificarse límites de proxy/rate-limit de Hostinger, retención de versiones, mantenimiento de sesiones y recuperación de cuentas antes de abrir el registro público.

## Siguientes hitos

1. Motor 2D ampliado: matrices, selección por ventana, polilíneas con segmentos curvos, referencias a tangencias/intersecciones de círculos y edición avanzada de bloques.
2. Arquitectura: muros compuestos, espacios poligonales, losas poligonales, escaleras de varios tramos, cubiertas complejas y bibliotecas paramétricas.
3. Documentación: cortes y fachadas derivados, láminas múltiples, bloques dinámicos, tablas y referencias externas.
4. Interoperabilidad: evaluar SDK CAD licenciado, corpus DWG/DXF/IFC y pruebas de round-trip sin pérdida.
5. Instalaciones MEP y coordinación por especialidad.

La referencia de alcance acordada es Architecture y MEP 2027. Cada ampliación debe documentarse y probarse con proyectos reales antes de declararse equivalente.

## Ampliación v0.4: detalles, uniones y presentación

- **PLINE / POLILINEA:** objeto único de segmentos rectos; Enter guarda abierto, CLOSE cierra y Esc descarta el trazo pendiente. Hasta 256 vértices, editables en Propiedades. Los contornos cerrados no se pueden cruzar a sí mismos.
- **ARC / ARCO:** tres puntos (inicio, intermedio, final), con sentido horario o antihorario. Se conserva como arco real en DXF.
- **FILLET / EMPALME:** radio configurable y dos líneas rectas elegidas por el lado que se conserva. Ajusta ambas y crea un arco tangente. No empalma muros, círculos ni polilíneas directamente; se pueden descomponer estas últimas primero.
- **HATCH / SOMBREADO:** líneas, cruzado o sólido; toma un espacio o una polilínea cerrada, o un contorno dibujado manualmente. Separación y ángulo editables. Contorno independiente, sin islas ni huecos interiores y sin asociatividad al elemento de origen.
- **BLOCK / BLOQUE, INSERT / INSERTAR, EXPLODE / DESCOMPONER:** biblioteca por proyecto de símbolos 2D, punto base, inserción repetida, escala, giro y reflexión. Se guardan definiciones y referencias en el JSON. Admiten líneas, círculos, arcos, polilíneas, sombreados y textos; no incluyen muros, vanos, espacios, cotas, bloques anidados, atributos ni parámetros dinámicos.
- En SVG y PDF se conserva la apariencia 2D. En DXF R12 los bloques se descomponen en geometría; los patrones se convierten en trazos recortados y los sólidos se triangulan. El formato nativo es el respaldo editable completo.

### Unión de muros

**WALLJOIN ON/OFF** o **Unir encuentros de muros** activa una unión reversible de contornos, predeterminada al abrir proyectos. Resuelve solapamientos y encuentros en L, T y cruz. Los ejes deben tocarse o los espesores solaparse; no cierra separaciones a distancia. Las esquinas con extremos coincidentes usan encuentros a inglete limitados para evitar picos excesivos. Cada muro y sus aberturas siguen siendo objetos editables independientes.

La planta y el DXF unifican contornos por capa visible y nivel; el modelo 3D construye la unión por nivel y tramos de altura, conservando los vanos. El resumen de cantidades sigue siendo una estimación por elemento: todavía no usa esta unión para descontar todos los solapamientos del presupuesto. No es un motor BIM de materiales compuestos ni una comprobación estructural.

### Render, escalas y coordenadas

**RENDER** abre la vista WebGL con materiales y sombras. Permite cambiar iluminación y color de muros y descargar la cámara actual como PNG de 1280, 1920 o 3840 píxeles de ancho, conservando la proporción del visor. No es un motor fotorrealista con trazado de rayos. Los símbolos de dibujo 2D no se convierten automáticamente en sólidos. Requiere WebGL y memoria gráfica suficiente.

**COORDS / COORDENADAS** muestra una entrada de puntos absolutos X,Y, relativos ΔX,ΔY o polares distancia/ángulo. Relativos y polares requieren un punto inicial. También funciona la barra de comandos: 0,0; @5,0; @5<90.

El modelo se dibuja en metros a tamaño real. **SCALE** modifica geometría. **PLOTSCALE 1:100** configura exclusivamente SVG e impresión/PDF; admite 1:25, 1:50, 1:75, 1:100, 1:150, 1:200 y 1:500. El zoom de pantalla es independiente, y la barra gráfica se adapta a él. Imprimir al 100 %, sin ajustar a página, con el papel seleccionado.

### Verificación y límites

Pruebas automatizadas de geometría, arcos, contornos, empalmes, bloques, exportación, unión de muros y conservación de vanos. La revisión visual y la descarga PNG en un navegador real no pudieron ejecutarse mientras el acceso automatizado al navegador estuviera indisponible. No se ha conectado MySQL ni cambiado el dominio Hostinger.

## v0.5 — Primera ampliación de construcción y presupuesto

Botón **Construcción**: columnas, vigas, losas y zapatas rectangulares editables por nombre, nivel, posición, dimensiones y giro. Se representan en planta y 3D, participan en el encuadre y se conservan en JSON. SVG/PDF y DXF incluyen sus huellas 2D. No son elementos dimensionados por cálculo estructural y no tienen armados, aberturas, uniones ni materiales compuestos.

**Presupuesto opcional**: partidas configurables en MXN, base tomada del modelo o manual, consumo por unidad base, desperdicio, precio de material y mano de obra por unidad neta. Sólo calcula al pulsar el botón; los cambios posteriores invalidan el reporte y bloquean la exportación CSV hasta recalcular. Configuración guardada en el proyecto; resultados se recalculan al volver a abrir el panel. Sin impuestos ni indirectos automáticos. Los proyectos anteriores permanecen compatibles.

Áreas: unión de habitaciones rectangulares por nivel. Volumen de muros: unión por tramos de altura, descontando aberturas y solapamientos. Caras de muro: dos caras netas por tramo, aproximadas, sin corregir encuentros. Elementos rectangulares: suma bruta, sin descontar intersecciones. Todos los niveles/capas, incluso ocultos. El resumen lateral antiguo mantiene sus métricas por elemento.

### Alcance pendiente del listado solicitado

La ampliación no completa toda la hoja de ruta: siguen pendientes edición 2D avanzada y restricciones, muros compuestos/curvos, catálogo paramétrico, escaleras/rampas/cubiertas, espacios poligonales y detección de recintos, cotas asociativas, láminas múltiples, cortes/fachadas derivados, importación DXF y DWG/IFC, bloques dinámicos, estados de capas, referencias externas y fases, instalaciones MEP y detección de interferencias, terreno, colaboración y análisis estructural validado.

## v0.6 — Edición dinámica y visualización del tiempo

**G / GRIPS / EDITAR** o Modificar → Editar con mouse. Selecciona un objeto y arrastra un control azul para cambiar su posición/punto, o un control ámbar verticalmente para aumentar/reducir una medida. Las etiquetas al pasar el mouse indican la propiedad. Paso general 0.01 m, Shift 0.001 m; el grosor de trazo cambia a velocidad reducida, con paso 0.001 m. Giro: 30° por metro de desplazamiento vertical; escala adimensional. La vista previa no se guarda hasta soltar. Esc, pérdida/cancelación de captura o cambio de herramienta descartan el arrastre; una edición confirmada ocupa un único paso de deshacer.

- Muros: extremos, espesor y altura. Puertas/ventanas: posición a lo largo del anfitrión, ancho, altura y antepecho. Se rechazan salidas del muro, solapamientos, dimensiones inválidas y cambios en capas bloqueadas o sus dependencias.
- Líneas, círculos, arcos y polilíneas: puntos/radio/ángulos y grosor de trazo. Espacios: esquinas; textos: posición y tamaño; bloques: posición, escala y giro; sombreados: vértices y separación; cotas: extremos y separación.
- Columnas, vigas, losas y zapatas: posición, ancho, fondo, altura, elevación y giro. Selección y modificación con G; edición numérica/eliminación en Construcción.
- El grosor de trazo usa metros del modelo, se conserva en JSON, SVG e impresión. DXF R12 sigue exportando geometría sin grosores de impresión; no equivale a CTB/STB.

**Render → Paso del día**: deslizador 0–24 h, reproducción y pausa; dirección, color e intensidad de luz y cielo. **Años transcurridos**: 0–50 años, reproducción, pausa y comparación con el estado recién construido. Texturas procedurales deterministas, cambio de rugosidad y color de materiales; entorno para reflejos y vidrio físico. Controles ocultables y PNG de la cámara actual. Ajustes de presentación temporales durante esa vista; no modifican la geometría ni se guardan en el archivo.

El sol es una trayectoria ilustrativa, sin ubicación, calendario ni efemérides. El envejecimiento es artístico y no calcula durabilidad, cargas ni seguridad. No es fotorrealismo profesional ni trazado de rayos.

Validación v0.6: 69 pruebas automatizadas aprobadas y compilación correcta. En navegador se comprobó G, selección, arrastre de espesor de muro (0.18 → 0.40 m) y deshacer (0.18 m). El navegador de pruebas no dispone de WebGL: se verificó el mensaje de fallback, pero quedan pendientes la revisión visual de materiales/animación y la descarga PNG en un equipo con aceleración gráfica. El resto de la hoja de ruta de v0.5 sigue pendiente; esta entrega no representa equivalencia con AutoCAD.

## v0.7 — Trazado preciso y hojas LAYOUT

- Orto F8 y rastreo polar F10 independientes. `POLAR 30` configura el incremento; la barra ofrece 15°, 30°, 45°, 60° y 90°. Orto tiene prioridad si ambos están activos. El rastreo polar guía dentro de 7° del ángulo configurado; las referencias a objetos conservan prioridad.
- Tras el primer punto, mueve el cursor y escribe una distancia seguida de Enter. Las coordenadas absolutas `x,y`, relativas `@dx,dy` y polares `@distancia<ángulo` siguen disponibles. Los espacios rectangulares aceptan dos esquinas o `@ancho,alto`; no se bloquean por Orto. Barra espaciadora repite o termina un comando desde el lienzo.
- En selección, arrastra desde un área vacía: izquierda a derecha incluye objetos contenidos; derecha a izquierda cruza objetos. Shift agrega resultados. Clic derecho en la selección abre Mover, Copiar, Escalar, Girar, controles, Propiedades y Borrar.
- Dibujo 2D oculta las herramientas de muros, puertas, ventanas, espacios, Construcción, Modelo 3D y Render. Arquitectura mantiene el plano 2D como origen del edificio y las vistas 3D derivadas.
- MODEL y hojas LAYOUT: papel A3/A4 horizontal, varias ventanas de planta con nivel, posición, tamaño, centro y escala independientes, anotaciones de línea, rectángulo y texto en papel, exportación SVG y salida de impresión/PDF. Las hojas se guardan en `.trazo.json` y MySQL junto con el proyecto. Cada ventana recorta su planta, sin cambiar el modelo.

El LAYOUT es una primera implementación: faltan cotas asociativas de papel, cajetines, estilos de impresión CTB/STB, ventanas con rotación y geometría editable completa sobre la hoja. Los objetos 3D siguen siendo una visualización de elementos arquitectónicos y no un modelador sólido CAD.

## v0.8 — DXF, cotas vinculadas y vistas verticales

- **Importar DXF** desde Exportar: geometría ASCII 2D LINE, CIRCLE, ARC, TEXT, POLYLINE y LWPOLYLINE sin curvatura. Inserta en el nivel activo con capas nuevas, respeta unidades `$INSUNITS` conocidas o permite forzar metros/milímetros; si el archivo no declara unidades, asume metros. Omite bloques, bulges, sombreados, cotas nativas y objetos 3D e informa el número omitido. No recupera semántica arquitectónica ni abre DWG.
- **Cotas vinculadas**: si los dos puntos coinciden con los extremos de una línea o muro, la cota conserva su referencia y sigue sus extremos al modificarlos. Las cotas existentes sin referencia siguen siendo estáticas; si se elimina el objeto, la cota conserva los puntos con que fue creada.
- **Cortes / fachadas**: vista esquemática automática del modelo actual, con elección de eje y coordenada de corte, niveles, muros y vanos proyectados; descarga SVG. La fachada proyecta todos los muros del eje. No hay eliminación completa de líneas ocultas, composición de materiales, losas/techos o cotas de proyecto ejecutivo.

Validación: 72 pruebas automatizadas y compilación web y Hostinger. Es una ampliación funcional para anteproyecto; los planos para obra requieren revisión profesional.

## v0.9 — Documentación de hojas

- Cada LAYOUT puede activar un cajetín editable con proyecto, cliente, responsable, revisión y fecha. Se imprime y exporta como parte del SVG de la hoja.
- Cuadro de puertas y ventanas del nivel de la primera ventana: agrupa por tipo, ancho, alto y antepecho; cuenta las instancias del modelo y se actualiza con él. Su cabecera se arrastra en modo Seleccionar. Se muestran hasta 25 filas por hoja; no es un inventario de todos los niveles.
- Herramienta Cota en papel: dos clics crean una cota con líneas auxiliares y medida. Si ambos puntos están en la ventana activa, muestra metros según su escala; fuera, milímetros de la hoja. Se guarda en el proyecto, sale en SVG/impresión y se elimina con clic derecho.

Las cotas de papel miden puntos de la hoja y no se adhieren a extremos del modelo. El cajetín y el cuadro son componentes de documentación básica; siguen pendientes estilos de impresión, tablas configurables, anotación asociativa avanzada, DWG/IFC y desarrollo de proyecto ejecutivo.


## v0.10 — Objetos paramétricos y cotas de LAYOUT vinculadas

Continúa v0.9 sin cambiar `schemaVersion: 1`, las entidades existentes, el cajetín ni el cuadro de vanos. Los campos nuevos son opcionales; los proyectos anteriores siguen abriéndose. Se conserva el guardado local, historial y JSON editable; la API MySQL usa la misma validación compartida. La persistencia contra MySQL real requiere comprobación en el servidor de destino.

### Construcción

En **Construcción → Elementos** se pueden añadir y editar:

- **Escalera recta maciza**: ancho, desarrollo horizontal (Fondo), desnivel total (Altura), número entero de peldaños, nivel, centro X/Y, elevación relativa y giro. Huella = desarrollo / peldaños; contrahuella = desnivel / peldaños. La planta muestra peldaños y flecha de subida; el sólido 3D tiene peldaños reales y base horizontal. No incluye descansos, huecos, barandales, zancas ni varios tramos.
- **Rampa recta**: ancho, desarrollo horizontal, desnivel y espesor vertical de placa. La planta muestra la dirección de subida y el 3D la placa inclinada; el espacio bajo ella queda vacío. La interfaz informa pendiente y superficie inclinada.
- **Cubierta rectangular** de una o dos aguas: ancho, desarrollo, subida desde alero, espesor vertical y forma. En dos aguas la cumbrera central es paralela al ancho; ambos faldones tienen igual desarrollo y pendiente. La planta muestra cumbrera y dirección de subida. No incluye aleros adicionales, limahoyas, canalones, perforaciones, tejas ni encuentros automáticos con muros.

En los tres objetos, giro 0° sube en +Y; giro 90° sube hacia −X. X/Y son el centro de la huella. Elevación relativa es la cota inferior de arranque respecto del nivel; en rampas y cubiertas la cara superior del arranque está un espesor vertical más arriba. El espesor se mide verticalmente, no normal al faldón. Modificar el nivel o su elevación mueve el sólido en 3D. **G** permite desplazar y cambiar medidas, giro, peldaños o espesor; la edición numérica completa está en Construcción. Las operaciones confirmadas pasan por deshacer/rehacer.

Se conservan en JSON y aparecen en SVG, LAYOUT/impresión y DXF como contorno, peldaños/cumbrera y flechas 2D. DXF no transmite sólidos 3D ni parámetros; el respaldo editable es `.trazo.json`. Se incluyen en el encuadre, incluso en hojas con sólo elementos constructivos. Las vistas de corte/fachada esquemáticas existentes siguen mostrando muros y vanos; aún no incorporan estos sólidos.

**Cantidades y presupuesto**: el volumen total de elementos suma los sólidos reales. Escalera: `ancho × desarrollo × desnivel × (n+1)/(2n)`. Rampa/cubierta: `ancho × desarrollo × espesor vertical`. Hay bases independientes de volumen de escaleras, rampas y cubiertas y de superficie inclinada de rampas/cubiertas. Una agua/rampa: `ancho × hypot(desarrollo, desnivel)`; dos aguas: `ancho × hypot(desarrollo, 2 × desnivel)`. No se cuentan como superficie de espacios/piso ni se descuentan intersecciones con otros objetos. Los valores existentes de columnas, vigas, losas y zapatas conservan su fórmula.

Se validan números finitos, dimensiones, niveles, IDs y huellas rotadas dentro de ±100000 m. Peldaños: 2–256, huella mínima 0.05 m y contrahuella entre 0.01 y 1 m; espesor vertical 0.02–5 m. El proyecto admite hasta 10000 tramos constructivos acumulados para limitar la carga geométrica. Estos son límites del editor: **no comprueban reglamentos, accesibilidad, evacuación, drenaje ni seguridad estructural**.

### Cotas de hoja

Activa **Cota** y elige **Tipo de cota**:

- **Vinculada al modelo**: marca dos puntos dentro de la ventana activa. A menos de 2.5 mm de papel de un punto reconocido, el marcador ámbar vincula un extremo/centro/vértice del objeto; en otra posición, el marcador azul crea un punto fijo en coordenadas del modelo. Admite extremos y medios de líneas/muros, esquinas de espacios, vértices de polilíneas/sombreados, centros y puntos característicos de círculos/arcos, inserciones de textos/bloques, centros/extremos de vanos y esquinas/centro de elementos constructivos. No desciende a la geometría interior de los bloques.
- Los extremos asociados siguen la geometría del objeto; los puntos fijos siguen siendo coordenadas del modelo. La proyección se recalcula al cambiar escala, centro, posición o tamaño de ventana. La medida representa la distancia real en metros y no cambia sólo por cambiar la escala.
- **Papel independiente (mm)** mantiene los dos puntos de hoja sin vínculo. **Papel a escala (v0.9)** conserva exactamente la opción anterior: puntos fijos de hoja cuya etiqueta se convierte a metros con la escala de la ventana. Las cotas existentes no se convierten automáticamente.

Selecciona una cota para editar su separación en mm, eliminarla o convertirla a papel independiente. El clic derecho también elimina anotaciones. SVG/PDF incluyen los extremos y textos recalculados. Cada vínculo pertenece a una ventana concreta, incluso cuando hay varias ventanas del mismo nivel. Al quitar una ventana secundaria se eliminan sus cotas vinculadas y se reajustan los índices de las demás; Deshacer recupera la operación completa.

Si se borra un objeto, cambia de nivel o desaparece un vértice referido, se conserva el respaldo de puntos de creación y se muestra **REF. PERDIDA**, sin presentar una medida como válida. Cambiar la ventana a otro nivel también puede producir ese aviso. Recrea la cota o conviértela en papel. Los vértices se identifican por índice: insertar/reordenar vértices puede cambiar el punto seguido. Si dos puntos pasan a coincidir, se indica **PUNTOS COINCIDENTES**. No hay cotas angulares, cadenas, estilos de cota, asociación topológica persistente ni edición de objetos desde LAYOUT.

### Validación y publicación

Pruebas de compatibilidad JSON, entradas y referencias, volumen de malla triangulada frente a cantidades, orientación/elevación, superficies inclinadas, exportaciones, encuadre y grips. Pruebas de cotas ante cambios de geometría, escala, ventana, pérdida de referencias y puntos coincidentes; se preservan cotas de papel y v0.9. Resultado de esta entrega: `npm run build:hostinger` correcto y **86 pruebas aprobadas** en `npm test`. Revisión local con Edge/Playwright: creación y edición de los tres objetos, reapertura del guardado, planta, WebGL (incluidas ambas cubiertas), cotas que siguen esquinas y escala, SVG con la medida actual, cajetín/tabla conservados y referencia eliminada/restaurada con Deshacer; sin errores JavaScript de página. La comprobación 3D usó WebGL por software y no mide rendimiento en una GPU real.

Cada compilación emite `version.json` con versión, commit cuando Git está disponible y hash del código `src/` + `shared/`. Permite contrastar el contenido desplegado entre Hostinger y Sites; un push o una respuesta HTTP 200 no demuestra por sí solo que el commit esté en producción. Sites sigue siendo una publicación estática con almacenamiento local, independiente del servidor Express/MySQL de Hostinger.

Trazo Studio sigue siendo una herramienta de anteproyecto. **No emite cálculos estructurales certificados ni planos ejecutivos certificados.** Para acercarse a AutoCAD Architecture faltan un motor de sólidos y edición CAD más amplio, encuentros multicapa constructivos, escaleras y cubiertas complejas, cortes/fachadas completos, documentación y estilos profesionales, referencias externas, intercambio DWG/IFC fiable, coordinación MEP y colaboración.


## v0.11 — Espacios y losas poligonales con huecos

Conserva `schemaVersion: 1` y todos los objetos de v0.10. Añade entidades `polygonRoom` y `polygonSlab`; no convierte ni sustituye espacios rectangulares ni losas rectangulares existentes. Los huecos pertenecen a su objeto y se guardan con sus vértices.

### Crear y editar

- En **Arquitectura → Dibujar**, elige **Espacio poligonal** (`ROOMPOLY`, `RP`, `ESPACIOPOL`) o **Losa poligonal** (`SLABPOLY`, `SP`, `LOSAPOL`). Marca vértices con clics o introduce coordenadas en metros, absolutas `X,Y`, relativas `@dx,dy` o polares. **Enter / Terminar / FINISH / CLOSE** cierra el contorno sin repetir el primer punto; Esc descarta el trazo pendiente. Se admiten exteriores cóncavos y convexos de segmentos rectos.
- Con un espacio o losa poligonal seleccionado, activa **Hueco** (`HOLE` / `HUECO`), marca sus vértices interiores y termina. Cada hueco debe estar estrictamente dentro del exterior y separado de los otros huecos; no hay islas dentro de huecos ni perforaciones que alcancen el borde.
- Selecciona el objeto y abre **Propiedades**, o activa **G** manteniendo la selección. Edita nombre, nivel, origen X/Y, elevación y espesor de losa. El origen es el primer vértice y sus campos trasladan exterior y huecos juntos. El editor de vértices ofrece X/Y para cada punto. Los campos de **Contornos completos** admiten `X,Y` por línea (también `;`): puedes añadir/eliminar/mover vértices y añadir/quitar huecos; **Aplicar contornos** confirma todas las coordenadas juntas en una sola operación. Los borradores inválidos muestran el error sin cambiar el proyecto.
- **G** muestra controles para cada vértice exterior y de los huecos, elevación y espesor. Arrastrar ofrece vista previa; soltar confirma, Esc/cancelación descarta. **Mover, Copiar, Girar, Espejo y Escalar** incluyen los huecos. Giro libre para los polígonos; los espacios rectangulares conservan su restricción de giros de 90°. Escalar afecta la planta y conserva elevación y espesor. Copia de planta incluye estas entidades por nivel.
- Crear, modificar y eliminar entran en el historial de deshacer/rehacer y el autoguardado local. Las capas controlan visibilidad y bloqueo. Los nuevos espacios usan inicialmente la capa Espacios y las losas la capa Dibujo auxiliar; puede cambiarse en Propiedades.

### Geometría, salidas y cantidades

En planta y SVG se dibuja un camino de relleno par/impar: los huecos quedan vacíos. La visualización 3D triangula la superficie con huecos y genera caras superiores, inferiores y paredes interiores. La losa es horizontal, con base a `elevación del nivel + elevación relativa` y espesor vertical 0.02–5 m. El espacio es una delimitación de área; su piso visual de 0.12 m está debajo de su elevación y **no añade volumen de losa al presupuesto**. No crea muros automáticamente.

Área neta = área del exterior menos áreas de huecos. El resumen lateral suma áreas netas por espacio, conservando su comportamiento de no descontar solapes. En **Presupuesto**, la base de piso usa la unión de espacios rectangulares y poligonales por nivel: no duplica solapes y otro espacio puede cubrir un hueco. Las bases nuevas **Losas: superficie neta** y **Losas: volumen neto** incluyen losas poligonales y losas rectangulares anteriores. Volumen poligonal = área neta × espesor. El volumen total de elementos incluye las losas poligonales una vez. Losas superpuestas o intersecciones con otros elementos no se unen ni descuentan; no hay armados, cargas, materiales compuestos ni dimensionamiento estructural.

SVG, impresión/PDF y todas las ventanas de **LAYOUT** incluyen contornos y huecos. Las cotas vinculadas pueden seguir vértices exteriores y de huecos; su resolución se actualiza con las ediciones y la escala. Al eliminar huecos o cambiar el número de vértices de un contorno, los vínculos afectados se marcan **REF. PERDIDA** para evitar que salten silenciosamente a otro punto. Las referencias siguen siendo por índice: reordenar puntos sin cambiar su cantidad requiere revisar/recrear las cotas. DXF R12 exporta todos los anillos como líneas y sus rótulos/áreas; no transmite sólidos ni semántica de espacio/losa/hueco. Conserva `.trazo.json` como respaldo editable.

JSON/MySQL conserva nivel, capa, nombre, elevación, espesor y todos los anillos. La API existente valida el mismo esquema y guarda el documento completo con revisiones optimistas; no requiere migración SQL nueva. La integración usa las rutas autenticadas existentes. La disponibilidad de MySQL se comprueba con `/api/health`; eso por sí solo no verifica una sesión ni el ciclo completo de guardar/restaurar una cuenta real.

### Validación y límites

- Se rechazan números no finitos, coordenadas fuera de ±100000 m, segmentos menores de 0.001 m, cruces/autocontactos, vértices repetidos, huecos exteriores, tangencias, solapes y huecos anidados. Cada anillo y el área neta deben tener al menos 0.0001 m². El sentido de recorrido de los anillos es independiente.
- Máximo 256 vértices exteriores, 16 huecos, 128 vértices por hueco y 512 vértices totales por objeto, además de los límites globales del proyecto. La elevación relativa está entre −100 y 1000 m. Son límites geométricos del editor y no límites reglamentarios.
- No hay bordes curvos, pendientes en losas poligonales, operación booleana automática entre sólidos, detección automática de recintos ni asociación de espacios a muros. Los cortes/fachadas esquemáticos existentes siguen mostrando muros y vanos; todavía no incorporan estas losas.
- Validación de entrega: `npm run build:hostinger` correcto y **95 pruebas aprobadas** en `npm test`. El servidor compilado arranca y sirve la aplicación y `/api/health`. Pruebas de validez, concavidad y orientación, triangulación sin relleno de huecos, volumen y cierre de malla, cantidades/uniones/precios, copia/giro/espejo/escala, grips y bloqueo de capas, JSON, DXF/SVG, encuadre LAYOUT y cotas en huecos. Revisión local Edge/Playwright de creación numérica y con mouse, edición, errores, deshacer, guardado/reapertura, WebGL y LAYOUT/SVG sin errores JavaScript. WebGL se probó por software, sin evaluación de rendimiento de GPU.

**Hostinger se mantiene en `https://stately-beige-shark-17.hostingersite.com/`. No conectar `betaulountasociados.com` ni cambiar DNS para esta entrega.** Tras subir el commit, contrastar `/version.json` (versión, commit y hash) y `/api/health`. Las cantidades y vistas son de anteproyecto y no constituyen cálculo estructural certificado ni planos ejecutivos certificados.


## v0.12 — Cortes y fachadas derivados del modelo

Amplía la vista esquemática existente con definiciones de vista guardadas (`views`) y referencias desde ventanas LAYOUT (`viewId`). Ambos campos son opcionales y se mantiene `schemaVersion: 1`: los proyectos v0.11 y anteriores siguen abriéndose sin convertir sus entidades ni sus hojas. El antiguo adaptador de perfiles X/Y sigue disponible para compatibilidad; la interfaz nueva usa la geometría derivada completa descrita aquí.

### Línea y definición de vista

**Arquitectura → Dibujar → Línea de corte** (`SECTIONLINE`, `CUTLINE`, `LINEACORTE`) permite marcar A y B por clics o coordenadas en planta. La línea se guarda con flechas de dirección y nombre. En **Cortes / fachadas**, **Nueva vista** propone una línea sobre el modelo; **Colocar línea nueva en planta** permite dibujarla desde cero. Las definiciones no cuentan como elementos constructivos ni alteran las cantidades.

Selecciona una vista guardada para editar nombre, tipo **Corte/Fachada**, coordenadas A/B, **Dirección de vista** (izquierda o derecha de A hacia B), **Profundidad de vista**, escala, niveles incluidos, cotas de nivel, etiquetas y marca en planta. **Editar línea en planta** cierra el panel y muestra controles azules en los extremos; arrastrarlos cambia posición y orientación. G también muestra esos controles. La vista previa del arrastre sólo se confirma al soltar; Esc/cancelación descarta y Deshacer recupera la definición anterior. Para trasladar exactamente toda la línea, modifica ambas coordenadas A/B; para redefinirla con dos puntos, usa la herramienta de línea desde el panel.

A y B delimitan un ancho finito. La coordenada horizontal de la vista aumenta desde A hacia B; invertir los extremos invierte ese eje. Las flechas señalan el semiplano observado y la profundidad limita la distancia desde la línea a lo largo de esa dirección. No hay una cámara en perspectiva ni selección automática de la fachada exterior: coloca la línea fuera del edificio para una fachada exterior y selecciona el lado que lo contiene.

### Representación geométrica

El corte intersecta un plano vertical con los sólidos del modelo; la proyección se limita por ancho, dirección y profundidad. Se representan niveles, muros rectos, puertas y ventanas, losas rectangulares, espacios/pisos visuales, losas y espacios poligonales con huecos, escaleras, rampas, cubiertas de una/dos aguas y los demás componentes rectangulares. Se aplican elevaciones de nivel, elevaciones relativas, giros, pendientes y alturas actuales. Los vanos mantienen sus vacíos en los muros, y las losas dejan vacíos donde el plano atraviesa sus huecos.

- **Material cortado:** relleno oscuro y trazo fuerte. Sólo se considera cortado un sólido atravesado por el plano; los contactos tangentes sin sección de área se muestran como proyección.
- **Material proyectado:** silueta por objeto, relleno tenue y trazo fino; puertas y ventanas, contornos sin relleno. En **Fachada** no se generan rellenos de corte.
- **Cotas de nivel:** líneas de referencia y elevaciones absolutas con signo, tomadas de los niveles seleccionados. Las etiquetas básicas muestran el nombre/tipo del objeto y el título de vista con su escala. Se limita la rotulación a 100 objetos por vista y no se evita automáticamente que las etiquetas se solapen.

La geometría se recalcula desde el modelo actual; no es una copia congelada. Cambios de muros/vanos, contornos/huecos, componentes, niveles, visibilidad de capas o definición de vista actualizan la vista y todas sus ventanas LAYOUT. El encuadre de cada ventana se conserva; usa **Centrar plano** o recorre la ventana si la geometría sale de su marco.

**No hay eliminación de líneas ocultas.** Se combinan las siluetas de las partes de cada objeto, pero no se resuelve la oclusión entre objetos: los elementos que estén detrás de otros pueden seguir visibles o superponerse. No se calculan encuentros constructivos, capas de materiales, armados, carpinterías detalladas, uniones estructurales ni documentación ejecutiva completa. Los pisos visuales de espacios siguen siendo una representación de 0.12 m, no una nueva losa presupuestada. Las líneas/círculos/textos/símbolos de dibujo 2D no se convierten en objetos verticales.

### LAYOUT, SVG y PDF

En el panel de vista, **Destino LAYOUT** permite elegir **Nueva hoja** o una hoja existente y **Insertar en LAYOUT**. En una hoja existente añade una ventana secundaria; se mantienen las ventanas y anotaciones anteriores. También puede elegirse una vista guardada en **Contenido** de cualquier ventana. Cada ventana conserva escala, tamaño, posición y centro propios; cambiar su escala no cambia la geometría ni la escala predeterminada de la vista guardada. Puede haber varias ventanas de una misma vista con escalas distintas y combinarse con plantas.

**Descargar SVG** exporta la vista a su escala predeterminada con dimensiones físicas en mm. **Imprimir vista / PDF** usa el navegador; para papel A3/A4 y encuadre explícitos, usa la exportación SVG o **Imprimir / PDF** de LAYOUT. Imprime al 100 %, sin ajustar a página. La vista previa de pantalla se ajusta al panel y no es una regla física de impresión.

Las cotas de nivel y etiquetas salen en SVG/PDF. Las cotas de papel independientes y a escala siguen disponibles para completar la documentación. Las cotas asociativas a vértices del modelo se conservan para ventanas de planta; no se permite asignarlas silenciosamente a una vista vertical. Al cambiar una ventana vinculada a una vista vertical, sus antiguas referencias de planta se muestran como perdidas. Para eliminar una definición usada en LAYOUT, primero cambia el contenido o quita las ventanas que la usan; la interfaz y el esquema impiden referencias colgantes.

### Persistencia, validación y pruebas

Definiciones, filtros de nivel y vínculos de hoja se guardan en `.trazo.json`, autoguardado, historial y el documento MySQL existente. No se requieren tablas ni migración SQL nuevas. Se mantienen autorización por propietario y revisiones optimistas de la API. La disponibilidad de `/api/health` no sustituye una prueba de guardar/restaurar con una cuenta real.

Máximo 50 vistas por proyecto; longitud de línea entre 0.01 y 10000 m, profundidad de 0.01–10000 m y denominador de escala de 1–5000. Se validan coordenadas finitas, IDs únicos, niveles existentes y referencias de ventanas. Se mantienen los límites del modelo y de ocho ventanas por hoja.

Pruebas de compatibilidad JSON y referencias, recorte por ancho/dirección/profundidad, varios niveles, muros con puertas/ventanas, huecos y concavidad, escaleras y pendientes de rampas/cubiertas, giro conjunto de modelo y línea, cambios posteriores del modelo y cotas de nivel. Se comprueban escalas físicas SVG, independencia de ventanas, edición inmutable y separación entre cortado/proyectado. Revisión local en Edge/Playwright: colocación de línea, arrastre y Deshacer, edición numérica de dirección/profundidad, LAYOUT, actualización de una losa tras insertarla, SVG/PDF y reapertura JSON, sin errores JavaScript.

Validación de entrega: `npm run build:hostinger` correcto y **104 pruebas aprobadas** en `npm test`. Se conserva **https://stately-beige-shark-17.hostingersite.com/** y se contrastan `/version.json` (versión, commit y hash) y `/api/health` tras el push. No conectar ni modificar `betaulountasociados.com` o sus DNS. Las vistas siguen siendo de anteproyecto y no constituyen cálculo estructural ni planos ejecutivos certificados.


## v0.13 — Estilos reutilizables de muros rectos compuestos

**Estilos de muro** abre una biblioteca guardada dentro de cada proyecto. **Nuevo estilo**, **Duplicar estilo** y **Aplicar estilo** permiten preparar un borrador con capas ordenadas: nombre, material, espesor, color y apariencia sólida, diagonal o cruzada. Se pueden añadir, quitar y subir/bajar capas. Aplicar confirma el borrador en un solo paso de Deshacer y actualiza el espesor de todos los muros vinculados. No modifica las bibliotecas de otros proyectos.

Selecciona uno o varios muros y usa **Asignar estilo a selección**; para uno, también está **Estilo de muro** en Propiedades. **Convertir selección a una capa** conserva el espesor total y desvincula el estilo. Los proyectos anteriores mantienen sus muros genéricos de una sola capa, sin conversión automática. Para dibujar con un estilo, activa Muro y elige **Estilo para nuevos muros** en Propiedades. El estilo se resuelve al crear cada tramo; longitud, posición y altura siguen editándose numéricamente o con las herramientas existentes.

El orden va desde la izquierda a la derecha del eje A→B. **Invertir capas** cambia el lado de los acabados sin mover el eje. Espejo conserva físicamente los lados reflejados invirtiendo el orden; copia, giro, mover, desfase, recortar, extender y copia de planta conservan las referencias del estilo. **Escalar un muro con estilo escala su planta y sus vanos, conservando el espesor definido por el estilo**; en muros genéricos se conserva la regla anterior de escalar también el espesor. Alturas y elevaciones permanecen iguales.

### Representación y encuentros

Planta, ventanas LAYOUT de planta, SVG e impresión/PDF muestran límites, colores y patrones de las capas. Puertas y ventanas interrumpen todas las capas en planta simbólica. La vista 3D extruye las regiones por material, conserva sus colores y abre los vanos con antepecho/dintel en todas las capas. Los patrones son gráficos de documentación, no texturas 3D; los colores de estilos no se sustituyen con el color global ni el envejecimiento artístico del render.

Cortes/fachadas usan las mismas regiones de material por altura, con sus huecos reales, niveles y visibilidad. En corte se muestran relleno/patrón y contorno fuerte; en proyección, color y trazo fino. Los cambios de estilo o geometría actualizan también las vistas insertadas en LAYOUT. No hay eliminación de líneas ocultas; las proyecciones de materiales/objetos superpuestos pueden coincidir. Se conserva el límite de 100 etiquetas y no se evita su solape.

El contorno exterior procede de las uniones existentes de muros, incluidos encuentros L, T y cruz. Se **particiona** esa envolvente: cada región pertenece a un único material, sin duplicar volumen en intersecciones. En solapes, tienen prioridad las bandas finitas del muro con ID menor (orden lexicográfico), después sus prolongaciones para cubrir las esquinas; el remanente geométrico se asigna a la primera capa del primer muro. La prioridad es estable al reordenar las entidades y no es una prioridad constructiva de núcleos/acabados. Desactivar unión quita los parches de esquina, pero la partición sigue evitando duplicar intersecciones. No se modelan retornos de acabado en jambas, encuentros constructivos editables, membranas de espesor cero, muros curvos, inclinados o perfiles variables.

### Cantidades y presupuesto

**Construcción → Presupuesto opcional → Calcular cantidades y presupuesto** incluye una tabla de volumen neto por material (m³), todos los niveles y capas ocultas. Descuenta uniones y vanos por franjas de altura. Los muros antiguos se agrupan como **Muro genérico**. Nombres de material iguales (tras quitar espacios exteriores, distinguiendo mayúsculas) suman cantidades aunque tengan colores/patrones diferentes. En los encuentros el reparto entre materiales sigue la prioridad geométrica descrita; la suma coincide con el volumen unido neto anterior.

Cada partida puede usar **Volumen de muro por material (m³)** y seleccionar el material. Consumo/factor convierte los m³ a unidades de compra; desperdicio afecta sólo al material y la mano de obra se aplica a cantidad neta. No hay catálogo de densidades, rendimientos ni precios automáticos. Si se renombra un material, una partida con el nombre anterior muestra aviso y su base será cero hasta reasignarlo. No hay cantidades certificadas, comprobación de cargas ni dimensionamiento estructural. El resumen lateral sigue sumando muros individualmente; para cantidades sin solapes usa Presupuesto.

DXF R12 exporta líneas de los límites de regiones en planta y rótulos de material ASCII, con discontinuidades simbólicas de ancho completo en puertas/ventanas. No transmite colores/patrones, capas constructivas nativas, sólidos 3D ni semántica editable de estilos. Los muros genéricos sin estilos conservan la exportación anterior. **Conserva `.trazo.json` para los estilos editables.**

### Persistencia, límites y comprobación real de MySQL

Se mantiene `schemaVersion: 1`; `wallStyles`, `wall.styleId` y `wall.styleFlipped` son opcionales. JSON, autoguardado local, revisiones y el documento MySQL conservan la biblioteca y sus asignaciones. No requiere migración SQL. Se rechazan referencias inexistentes, IDs/nombres de estilo duplicados, espesor de muro distinto del total del estilo, capas vacías, números no finitos y colores inválidos. Máximo 100 estilos por proyecto, 1–12 capas por estilo, 0.001–2 m por capa y 0.05–2 m de espesor total. Aplicar/convertir estilos protege muros y vanos en capas bloqueadas. Las operaciones inválidas no dejan cambios parciales. La partición es numérica con tolerancias; no se ha medido rendimiento para proyectos grandes ni GPU real.

La comprobación de persistencia se puede repetir contra la API real con una cuenta de prueba existente, definiendo `TRAZO_TEST_EMAIL` y `TRAZO_TEST_PASSWORD` **en el entorno**, o crear una cuenta dedicada con credenciales aleatorias sólo en memoria:

```powershell
node --import tsx scripts/verify-mysql.ts --base https://stately-beige-shark-17.hostingersite.com/ --create-account
```

La opción de creación requiere registro habilitado y deja una cuenta/proyecto QA identificable para auditoría; no toca proyectos existentes. El script no imprime ni guarda correo, contraseña o cookies. Guarda y recupera una primera revisión con estilo y ventana, cambia el estilo, guarda la segunda, comprueba el conflicto 409, cierra sesión, vuelve a autenticarse y recupera tanto la revisión actual como la histórica desde las rutas SQL. Comprueba igualdad del documento completo y cantidades recalculadas. Un `/api/health` correcto por sí solo **no** prueba este ciclo. Sites sigue usando guardado local y no usa la base MySQL de Hostinger.

Validación: `npm run build:hostinger` y `npm test` (**114 pruebas**) más revisión Edge/Playwright de creación/edición/duplicación/asignación de estilos, espesores numéricos, Deshacer/Rehacer real, creación de muros, planta, WebGL, presupuesto por material, cortes, LAYOUT, SVG/PDF y reapertura local. Pruebas automáticas de compatibilidad, errores, bloqueo, vanos en cada capa, L/T/cruz/coincidencias/encuentro oblicuo, ausencia de solapes de materiales, volumen de malla, varios niveles, estilos distintos, espejo/escala, presupuesto y actualización posterior del modelo.

Se publica únicamente en **https://stately-beige-shark-17.hostingersite.com/** y el Site existente. La entrega comprueba por separado el commit/hash de `/version.json`, `/api/health` y el ciclo autenticado anterior. La API admite explícitamente el origen temporal solicitado además del `APP_ORIGIN` configurado; no confía en encabezados Host/Forwarded para autorizar escrituras. Esto corrige el rechazo 403 observado en la prueba real del despliegue previo. No modificar `betaulountasociados.com` ni sus DNS. Para acercarse a AutoCAD Architecture siguen faltando prioridades y encuentros constructivos por núcleo/acabado, edición CAD y sólidos más amplia, HLR, documentación profesional, referencias externas, intercambio DWG/IFC fiable, coordinación MEP y colaboración. El resultado es de anteproyecto, sin certificación estructural ni ejecutiva.


## v0.14 — Puertas y ventanas paramétricas

La biblioteca **Estilos de aberturas** conserva estilos reutilizables por proyecto, con nombre, tipo Puerta/Ventana, funcionamiento **Abatible / Corredera / Fija** (fija sólo para ventanas), marco, hojas/paneles, materiales y colores independientes. Permite crear, editar, duplicar y asignar a uno o varios vanos del mismo tipo. Los marcos tienen ancho y profundidad; los paneles tienen cantidad, espesor, material, color y opción de vidrio translúcido ilustrativo. Las aberturas anteriores continúan con su símbolo y geometría genéricos; no se convierten automáticamente ni requieren estilos.

### Crear, asignar y editar

- Activa Puerta o Ventana, abre Propiedades y elige **Estilo para nuevos vanos**. Carga ancho, alto y antepecho predeterminados, que puedes ajustar antes de colocar el vano por clic o coordenadas sobre un muro. El vano se guarda hospedado al mismo muro, como antes. Los valores de apertura se toman del estilo al crearlo.
- Con un vano seleccionado, **Estilo de abertura** asigna un estilo conservando sus medidas. **Editar estilos de aberturas** abre la biblioteca. **Asignar estilo a vanos** admite selección múltiple; una selección de tipos incompatibles se rechaza completa. **Volver a abertura genérica** conserva sus dimensiones y su marca, con la representación anterior.
- La apariencia y construcción rectangular se resuelven desde el estilo actual. Las dimensiones son valores de instancia. En la biblioteca, **Aplicar dimensiones y apertura predeterminadas** es opcional: al asignar afecta la selección y al aplicar una edición afecta todos los vanos vinculados. Sin esa opción, editar las medidas predeterminadas no cambia las medidas/apertura de instancias ya creadas en la interfaz. Si algún marco no cabe, se supera el muro o se solapa otro vano, se rechaza toda la operación y se muestra el error.
- Propiedades conserva ancho, altura, posición porcentual y antepecho. Añade **Identificador / marca**, **Mano** izquierda/derecha y **Apertura** 0–100 %. La marca es de tipo, no un ID único de instancia: se puede repetir para agrupar productos iguales; vacía usa una marca automática estable calculada del tipo, estilo, medidas y materiales. El UUID del objeto sigue siendo su identidad interna.
- **Invertir apertura** cambia el lado respecto al eje del muro. Mano escoge el extremo de bisagra o el sentido de desplazamiento; con dos hojas abatibles, las bisagras están en los extremos exteriores. Apertura controla 0–90° para abatibles y un recorrido ilustrativo para correderas; las ventanas fijas la ignoran. Puertas abatibles admiten una o dos hojas, correderas y ventanas hasta seis paneles.
- Crear, editar, asignar y duplicar estilos participan del historial existente. Deshacer/Rehacer recupera biblioteca, referencias, dimensiones y tablas. Mover, copiar, giro, espejo y copia de planta conservan el estilo, la marca y los valores de instancia; espejo invierte el lado manteniendo la geometría reflejada. Escalar conserva el marco/espesor de panel definidos por el estilo y las reglas anteriores para ancho/altura del vano; una escala que impida alojar el producto se rechaza.

### Geometría, cantidades y salidas

Una misma función geométrica genera jambas, dintel, antepecho de ventana, montantes cuando corresponden y paneles rectangulares, con nivel, posición, giro, lado, mano y apertura. Planta/SVG muestran las piezas y barridos abatibles; 3D usa sólidos de esas piezas y vidrio ilustrativo. Cortes/fachadas derivan sus perfiles desde los mismos sólidos; el marco se agrupa y los paneles mantienen su separación. Las etiquetas usan una marca por producto para reducir repeticiones. LAYOUT, SVG e impresión/PDF se actualizan al editar modelo o estilo.

El marco se centra en el espesor del muro; su profundidad es independiente y puede sobresalir. El hueco pertenece al vano y siempre usa su ancho × alto × antepecho, no el tamaño del panel abierto. Se descuenta en **todas las capas** de muros compuestos y conserva la unión L/T/cruz y los volúmenes netos anteriores. Cambiar sólo apariencia, mano o apertura no cambia el volumen descontado. La tabla cuenta piezas por tipo; el presupuesto conserva bases de puertas/ventanas en piezas y materiales netos de muros. No añade cantidades de herrajes, peso, vidrio comprado ni volumen de carpintería al presupuesto automáticamente.

Son productos rectangulares simplificados: no hay perfiles comerciales de marco/hoja, galces, juntas, herrajes, barandales, mosquiteros, particiones desiguales, apertura oscilobatiente ni formas curvas. Las correderas se representan en dos pistas y desplazan paneles alternos hasta el 80 % del ancho de una celda, no como un mecanismo de fabricante. No hay comprobación de colisiones de hojas abiertas con muros/otros productos ni de accesibilidad, evacuación, estanqueidad o resistencia. Los colores de producto no siguen el envejecimiento artístico global del render. **No hay eliminación de líneas ocultas** entre productos, capas de muro y otros objetos; las proyecciones pueden superponerse. No es un plano ejecutivo certificado.

**DXF R12:** exporta contornos de las piezas proyectadas en planta como LINE, barridos abatibles aproximados por 16 segmentos y la marca en TEXT ASCII. No conserva biblioteca, funcionamiento paramétrico, hospedaje, marco/paneles editables, materiales/colores/transparencia, medidas predeterminadas, referencias de tabla, hojas LAYOUT ni sólidos 3D. Al reimportarlo sólo habrá geometría de dibujo, no puertas o ventanas nativas. En muros compuestos se mantienen discontinuidades de vano simbólicas; la exportación genérica anterior conserva sus límites históricos. Usa `.trazo.json` para intercambio editable completo.

### Cuadro de puertas y ventanas en LAYOUT

**Tabla de aberturas** muestra **ID/marca, tipo/estilo/funcionamiento, ancho × alto, antepecho, material de marco/panel y cantidad**. Agrupa por marca, tipo, referencia de estilo y dimensiones efectivas; mano, lado y estado de apertura no separan cantidades. Materiales y nombres se leen del estilo actual. Los productos genéricos se indican como anteriores con material **Sin especificar**; no se inventan especificaciones comerciales.

**Nivel de tabla** permite escoger un nivel independientemente de las ventanas de la hoja; la opción **Nivel de ventana principal** conserva el comportamiento anterior. Cuenta todas las aberturas de ese nivel, incluidas las capas ocultas. **Página de tabla** divide las filas sin descartarlas; el encabezado muestra nivel, página y total de tipos. El ancho es 190 mm, con altura de filas según su texto y páginas de hasta 175 mm. Para imprimir todas las páginas, cambia la página entre exportaciones o prepara hojas adicionales. Sólo sale la página seleccionada en cada SVG/PDF.

El cuadro puede moverse desde su cabecera y se limita visualmente al papel. Las posiciones de cuadros antiguos se conservan en el archivo y se ajustan al marco visible si el nuevo ancho lo requiere. Cambiar nivel/página/estilos no reemplaza las anotaciones, cotas ni cajetín existentes. La tabla se recalcula desde el modelo; no es texto congelado.

### Persistencia, validación y pruebas

Se mantiene `schemaVersion: 1`. Son opcionales `openingStyles`, `styleId`, `tag`, `hand`, `openRatio` en los vanos y `levelId`/`page` en la tabla. JSON, autoguardado, revisiones locales y MySQL conservan las bibliotecas, valores de instancia, tabla y anotaciones. La API valida el mismo esquema y conserva revisiones optimistas y autorización de propietario. No requiere tablas SQL nuevas. Sites continúa con almacenamiento local, separado de MySQL.

Se validan IDs/nombres de estilo únicos, referencias existentes, correspondencia Puerta/Ventana, números finitos, dimensiones, encaje de marco/paneles y nivel de tabla. Se respetan capas bloqueadas del vano y su muro. Máximo 100 estilos, 1–6 paneles (1–2 en puerta abatible), ancho de marco 0.01–0.20 m, profundidad 0.02–0.50 m y espesor de panel 0.005–0.15 m. Medidas predeterminadas de ancho/alto 0.2–10 m, antepecho 0–10 m (cero para puerta); cada panel conserva al menos 0.05 m libres según el validador. Se mantienen los límites de host, coordenadas y solapamiento existentes. No se ha evaluado rendimiento de grandes proyectos ni GPU real.

Validación de entrega: `npm run build:hostinger` y `npm test` (**124 pruebas**). Diez pruebas nuevas cubren documentos antiguos, medidas de instancia y aplicación explícita, duplicación, cambios atómicos ante vecinos/extremos/altura, referencias/bloqueos, geometría por tipo/hojas, mano/lado/espejo/giro, huecos multicapa y cantidades netas en uniones, tablas por nivel, agrupación/materiales, paginación sin pérdida, anotaciones, SVG/DXF/cortes y estados de Deshacer/Rehacer. Revisión Edge/Playwright de creación/edición/duplicación/asignación, apertura y orientación, rechazo de altura inválida, creación de vanos, planta, WebGL, vistas derivadas, tabla por nivel, anotaciones, SVG/PDF y reapertura local, sin errores JavaScript.

`scripts/verify-mysql.ts` comprueba ahora un proyecto v0.14 con muro compuesto, estilo de ventana, cuadro y anotación: guarda dos revisiones, modifica medidas/materiales y el muro, vuelve a iniciar sesión, recupera documentos completos y verifica tabla/cantidades, histórico y conflicto 409. Credenciales aleatorias sólo en memoria con `--create-account`; queda un proyecto/cuenta QA para auditoría, sin tocar proyectos existentes. La prueba se ejecuta contra el despliegue después de verificar versión y hash; `/api/health` por sí solo sigue siendo insuficiente.

Destino: **https://stately-beige-shark-17.hostingersite.com/** y el Site existente con sus permisos conservados. No conectar ni modificar `betaulountasociados.com` ni sus DNS. La documentación y cantidades son de anteproyecto, sin certificación ejecutiva o estructural.


## v0.15 — Oclusión vectorial en cortes y fachadas

Las vistas derivadas resuelven ahora qué superficies y aristas quedan delante de otras en la dirección de observación. **Cortes / fachadas → Líneas ocultas** permite **Suprimir** (predeterminado) o **Mostrar con trazos**, guardado de forma independiente por vista. Las vistas anteriores sin ese campo se abren con ocultas suprimidas. Cambiar la opción es una operación del historial y se conserva en JSON, versiones locales y MySQL, sin migración SQL.

### Representación y geometría

- **Material cortado:** sección a profundidad cero, relleno opaco, patrones de material existentes y contorno fuerte. Se mantiene la distinción de las capas de muros compuestos. Las intersecciones superpuestas en el mismo plano tienen una única prioridad estable de dibujo.
- **Superficie y contorno visibles:** relleno tenue sólo en las regiones visibles, con aristas continuas finas. Las superficies que estén detrás se recortan; no se simula ocultación pintando simplemente un objeto entero encima de otro.
- **Línea oculta:** segmentos de aristas detrás de otra cara, en gris y con trazos cuando se activan. No se rellenan superficies ocultas. Las líneas ocultas se suprimen al elegir esa opción; etiquetas de objetos totalmente ocultos también se omiten. Las cotas de nivel y los títulos son anotaciones, no sólidos y no se ocultan.

El motor trabaja en coordenadas de la vista, con profundidad desde su plano y caras planas de los sólidos actuales. Recorta las caras por ancho, dirección y profundidad. Cada cara conserva una función de profundidad sobre su proyección; se sustrae la región de cada cara que tenga otra por delante, incluso si dos superficies inclinadas cambian de orden dentro de la imagen. Los sólidos atravesados por el plano tienen tapa de recorte a profundidad cero; en fachada esa tapa se representa sin patrón de corte.

Las caras opuestas coplanares de prismas adyacentes del mismo objeto se cancelan antes de extraer contornos, y se unen caras coplanares para evitar diagonales de triangulación. Las aristas se subdividen por su intervalo visible/oculto, manteniendo profundidad variable. Un índice espacial reduce comparaciones entre piezas alejadas. La representación es vectorial, no un mapa de profundidad de píxeles.

Se aplica a muros genéricos y compuestos, huecos de puertas/ventanas, marcos y paneles paramétricos (incluidas hojas abiertas), losas rectangulares y poligonales con huecos, pisos visuales de espacios, escaleras, rampas, cubiertas y demás componentes rectangulares. Usa niveles, giros, pendientes, medidas, estado de apertura y visibilidad de capas actuales. Las capas ocultas y niveles excluidos tampoco actúan como obstáculos. El vidrio se trata **como sólido opaco en estas vistas técnicas**, aunque sea translúcido en 3D: esta política se indica en la interfaz y en SVG/PDF. Una puerta abierta puede dejar libre su hueco; una hoja o vidrio cerrado situado delante puede ocultar lo que haya detrás.

Los huecos siguen la geometría real. En una losa horizontal, su borde delantero o posterior puede ocultar un objeto situado más allá del hueco; no se vuelve transparente toda la losa por tener un patio. Una línea de corte dentro de un hueco permite ver un objeto dentro de él si ninguna otra cara está delante.

### Consistencia, límites y comportamiento ante errores

Vista previa, ventanas LAYOUT, SVG e impresión/PDF usan el mismo resultado de visibilidad en coordenadas de modelo. Cambiar escala modifica grosores y separación de trazos físicos, sin recalcular otra geometría aproximada. Cambios del modelo, niveles, estilos, capas o definición de vista actualizan la oclusión; se conservan encuadre, anotaciones, tabla y cajetín de cada hoja. El exportador no obtiene una captura de pantalla. DXF continúa siendo la exportación en planta de las entregas anteriores; esta entrega no añade exportación DXF de vistas verticales ni DWG.

Precisión y alcance explícitos:

- Cálculo para **sólidos de caras planas generados por los objetos existentes**. No es un motor de visibilidad de superficies curvas, splines o BRep arbitrarios; los símbolos 2D no aportan sólidos. El resultado no añade detalles que no existen en la geometría (herrajes, armados, encuentros de fabricante, etc.).
- Tolerancia de profundidad de 0.0000001 m; superficies a menor separación se consideran empatadas. Se agrupan planos con coeficientes cuantizados a esa precisión. En un empate entre objetos, gana el ID lexicográficamente menor, de modo que reordenar entidades no cambia arbitrariamente el dibujo. Esta regla no determina prioridad constructiva de materiales.
- Las caras de área proyectada menor de 0.0000000001 m² se omiten; superficies casi tangentes y detalles submicrométricos no son fiables. No se presenta precisión absoluta de un kernel CAD industrial ni análisis de tolerancias constructivas.
- Presupuesto máximo por vista: 20000 triángulos de entrada, 3000 caras resultantes, 12000 aristas, 800000 unidades de trabajo de recorte/unión y 100000 fragmentos intermedios. Son límites de ejecución, no límites de construcción. La complejidad depende del solape y no sólo del número de objetos.
- Si se supera un límite o no se pueden cerrar contornos numéricamente ambiguos, se muestra **Vista no resuelta** con la causa. Se suprime toda la geometría no verificada de esa vista; el aviso sale también en LAYOUT/SVG/PDF. No se sustituye por la antigua superposición engañosa. Reduce profundidad, niveles o detalle, separa caras casi coincidentes o ajusta la línea de vista. El modelo permanece guardable y editable.
- No hay transparencia óptica, comprobación de choques ni certificación de detalles. Etiquetas y cotas siguen siendo básicas y pueden solaparse. Las cantidades del modelo no cambian por activar líneas ocultas. No es un plano ejecutivo ni un cálculo estructural certificado.

### Validación y publicación

`npm run build:hostinger` y `npm test`: **136 pruebas**. Doce pruebas nuevas comprueban inicialización ESM sin ciclos, ocultación parcial/total entre sólidos a distintas profundidades; cruces de profundidad entre caras inclinadas; dirección, ancho/profundidad y tapas de recorte; vanos y paneles abiertos/cerrados; patrones de muros compuestos; huecos de losa, niveles y pendientes; capas ocultas y filtros; empates estables; escaleras/rampas/cubiertas y aristas; compatibilidad/instantáneas de historial; coincidencia de caminos entre vista y LAYOUT; exportación y avisos de límite. Se actualiza la prueba de la antigua leyenda, que ya no debe afirmar ausencia de oclusión.

La prueba de rendimiento usa 60 sólidos sencillos separados, exige menos de 50000 unidades de trabajo y un margen de cinco segundos para detectar regresiones grandes; el tiempo medido localmente es de decenas de milisegundos para ese caso. No es una garantía para cualquier modelo ni un benchmark de GPU. El caso que supera el límite de entrada se rechaza con aviso en menos de un segundo en la máquina de prueba. Revisión Edge/Playwright de oclusión, opción de ocultas y Deshacer/Rehacer real, dirección/profundidad, patrones, mismos caminos de vista previa y LAYOUT, actualización tras editar el modelo, SVG/PDF, escala y reapertura JSON, sin errores JavaScript de página.

El script autenticado de MySQL conserva además una vista con `hiddenLines: dashed` y su vínculo a LAYOUT al guardar/restaurar revisiones. Tras subir el commit se contrasta **versión, commit y hash** de `/version.json` y `/api/health` en **https://stately-beige-shark-17.hostingersite.com/**; el Site existente se publica por separado con el mismo código y sus permisos actuales. No conectar ni modificar `betaulountasociados.com` ni sus DNS.


## v0.16 — Revisar interferencias bajo demanda

**Revisar** abre un apartado opcional. Sólo **Calcular/Revisar** inicia el análisis: abrir el panel, editar el modelo o cambiar filtros no lo ejecuta. Se distinguen **Intersección física**, **Holgura insuficiente** y **Barrido de puerta**. La holgura configurable admite 0.001–10 m; es una distancia elegida por el usuario, no un requisito normativo.

Cada aviso identifica ambos objetos mediante nombre, ID, tipo y nivel; incluye ubicación aproximada XYZ, magnitud y motivo. **Ir al problema → Planta / 3D** encuadra el lugar y marca las cajas aproximadas de ambos objetos. Para pares de niveles diferentes ofrece también la planta del segundo nivel; 3D muestra todos los niveles. Las cajas y el punto no representan el volumen exacto de intersección. Las marcas de revisión no se añaden al plano ni a LAYOUT/SVG/PDF.

### Alcance geométrico y relaciones previstas

- Compara sólidos actuales de caras planas: muros rectos genéricos/compuestos con vanos descontados en todo el espesor, marcos/paneles, losas rectangulares y poligonales con huecos, columnas, vigas, zapatas, escaleras, rampas y cubiertas. Usa giros, pendientes y elevaciones absolutas entre niveles; el vidrio cuenta como sólido. Las capas de un muro forman un único sólido arquitectónico a efectos de choque, sin avisos entre sus propios materiales.
- La intersección usa SAT entre piezas convexas; su magnitud es la máxima profundidad de penetración de un par de piezas, **no volumen intersectado ni desplazamiento mínimo del objeto compuesto completo**. La holgura es distancia euclídea entre superficies (incluye contactos de distancia cero). Tolerancia geométrica: 0.00001 m; detalles menores no son fiables.
- Excluye las parejas vano/muro anfitrión. Con las uniones de muros activadas, excluye contactos/solapes entre muros del mismo nivel que resuelve su unión geométrica; incluye los parches de sus esquinas al comprobar otros obstáculos. Un espacio separado entre dos muros sigue siendo candidato de holgura. Con uniones desactivadas, sus solapes se avisan.
- Omite apoyo horizontal losa/muro cuando la base de la losa coincide con la coronación del muro dentro de 1 mm, hay proximidad real y la penetración no supera 1 mm. Una losa que penetra más se avisa. No infiere todas las relaciones constructivas previstas: una unión de viga/columna, por ejemplo, puede requerir interpretación del proyectista.
- Filtros de nivel, tipo y categoría: al menos uno de los dos extremos debe coincidir a la vez con niveles y tipos seleccionados; el otro puede pertenecer a otro nivel/tipo. Así se conservan los conflictos entre plantas. Por defecto se excluyen entidades en capas ocultas; **Incluir capas ocultas** permite revisarlas. Los componentes constructivos no tienen capa y siempre participan en ese alcance.
- **Construcción → Mueble / obstáculo** permite modelar cajas 3D con nombre, nivel, dimensiones, posición y giro mediante la edición existente. Se guardan en JSON/MySQL y participan en planta, 3D, vistas derivadas, exportaciones y deshacer/rehacer. Quedan fuera de la base automática de volumen constructivo del presupuesto. Los bloques/símbolos 2D no aportan volumen: se enumeran como no resueltos para evitar declarar libre un mueble sin geometría. Espacios, textos, líneas y demás anotaciones no se consideran sólidos físicos.

### Barrido abatible

Se revisan las hojas de puertas abatibles desde 0 hasta el ángulo elegido (1–90°), independientemente de su apertura actual, contra los demás sólidos modelados salvo su propio muro anfitrión. Respeta mano/lado, giros, doble hoja y estilos actuales. Las puertas anteriores sin estilo usan la hoja rectangular genérica con bisagra izquierda del símbolo anterior; asigna un estilo si necesitas otra mano. Las correderas y puertas fijas no se analizan como abatibles; tampoco se comprueban barridos de ventanas ni mecanismos no modelados.

El barrido evalúa posiciones reales, acota el movimiento máximo de la hoja y subdivide intervalos de forma adaptativa. Confirma un aviso sólo al encontrar contacto/intersección en una posición concreta, indicando su ángulo y penetración (cero para contacto). Los intervalos que no puede demostrar libres al llegar a 0.25° o 512 posiciones por pareja se muestran en **Casos no resueltos**; no se presenta un muestreo incierto como barrido libre. Tampoco se atribuyen al barrido partes inmóviles del marco.

### Reporte calculado y compatibilidad

El reporte es una instantánea separada del proyecto editable: conserva fecha, opciones, huella SHA-256 del documento, resultados, estadísticas y casos no resueltos. Se guarda localmente por ID de proyecto y se exporta como JSON independiente. **No se incorpora al JSON del plano, revisiones del plano, MySQL, cantidades ni hojas LAYOUT**, y no se sincroniza entre dispositivos. Exporta el reporte para conservar una copia externa; no hay importación de reportes en esta entrega. Al reabrir el panel se recuperan las opciones del último reporte calculado.

Cualquier cambio del documento o filtros lo marca **INVALIDADO / HISTÓRICO** y deshabilita la navegación; el resultado anterior sigue disponible para exportación, marcado como histórico. La huella es conservadora e incluye todo el documento, incluso cambios no geométricos. Deshacer hasta la instantánea exacta y recuperar sus filtros puede devolverle vigencia sin recalcular. Cerrar o cancelar detiene el trabajador sin crear un resultado nuevo. Se mantiene `schemaVersion: 1`; proyectos anteriores conservan sus muros y aberturas. El único tipo nuevo del plano es el componente opcional `furniture`, validado por el esquema común de dimensiones y referencias existente, sin migración SQL.

### Rendimiento y límites visibles

La geometría y las pruebas se ejecutan en un **Web Worker** creado sólo por el botón; no hay alternativa síncrona que bloquee el editor si el navegador no lo admite. Un barrido inicial de cajas reduce los pares candidatos; la confirmación usa la geometría real. El reporte muestra 25 avisos o 50 casos no resueltos por página para no construir miles de tarjetas a la vez.

Presupuestos por cálculo: 2048 piezas por objeto, 20000 piezas totales, 50000 pares candidatos, 200000 comprobaciones de geometría, 50000 posiciones de hojas, 2000 avisos y 15 s de trabajador. Alcanzarlos produce un reporte **incompleto**, con el alcance restante indicado; no equivale a ausencia de problemas. Si el trabajador no responde en 25 s se termina sin un reporte nuevo. Cancelar/cerrar también lo termina. Geometría degenerada, bloques 2D e intervalos inciertos se enumeran explícitamente. Reduce filtros o divide la revisión cuando se agote un límite.

No es un kernel BRep ni un análisis de tolerancias constructivas; no resuelve superficies curvas arbitrarias, deformaciones, herrajes, recorridos humanos, intención de montaje ni objetos no modelados. **No verifica reglamentos, accesibilidad, evacuación ni seguridad estructural y no certifica planos ejecutivos.** Los avisos requieren revisión del proyectista; las exclusiones previstas no prueban una solución constructiva correcta.

### Validación

`npm run build:hostinger` y `npm test`: **148 pruebas**, incluidas 12 nuevas de SAT/distancia euclídea, cajas superpuestas sin choque, penetración/holgura, vanos en muros compuestos, contactos previstos y uniones desactivadas, huecos de losa, rampas inclinadas, varios niveles, capas ocultas, barridos intermedios y extremos de puertas anchas giradas, correderas, intervalos inciertos, compatibilidad, reporte separado/huellas de deshacer y límites de resultados. El caso de 600 sólidos separados exige menos de 100 candidatos y cinco segundos de margen; localmente toma alrededor de 80 ms. No garantiza ese tiempo en cualquier dispositivo o modelo.

La prueba Edge/Playwright comprueba ejecución explícita sin recálculos al editar, categorías, exportación separada, navegación planta/WebGL, invalidación y deshacer real, filtros, persistencia local, paginación de 2000 avisos, cancelación y respuesta de la interfaz con 600 objetos densamente solapados. El intervalo de comprobación de respuesta mantuvo una separación máxima aproximada de 31 ms en la ejecución local; no es un benchmark general. La prueba autenticada MySQL incluye ahora un Mueble / obstáculo y conserva dos revisiones del proyecto, estilos, vistas y documentación sin guardar el reporte en el plano.

La publicación se verifica por separado en **https://stately-beige-shark-17.hostingersite.com/** (`version.json`, commit, hash de fuentes, API y guardado/recuperación autenticados) y en el Site existente, conservando sus permisos. No conectar ni modificar `betaulountasociados.com` ni sus DNS.


## v0.17 — Documentación, estilos e impresión vectorial

### Hoja y ventanas

En LAYOUT, **Configurar hoja** permite elegir **A3/A4**, orientación horizontal/vertical y márgenes superior, derecho, inferior e izquierdo en mm (0–100). Las hojas anteriores sin configuración siguen siendo horizontales y usan márgenes de referencia de 10 mm. No hay tamaños arbitrarios, A0/A1/A2 ni consulta automática de márgenes de una impresora: introduce el área imprimible real de tu equipo.

Cada ventana conserva su propia escala, contenido, centro y marco. **Posición y escala numéricas de ventana** permite editar X/Y/ancho/alto en mm, centro del modelo en metros y denominador 1–5000, además de la selección de escalas y los controles con mouse anteriores. **Cambiar tamaño/orientación de papel conserva la escala y las coordenadas; no reduce ni recorta automáticamente las ventanas para hacerlas caber.** Puede dejar contenido fuera: el aviso permite corregirlo. Los marcos de ventana siguen recortando el modelo de forma intencional; amplía el marco o cambia su encuadre si necesitas mostrar más geometría.

Cajetín con tres plantillas nativas: **Clásico**, **Compacto** y **Técnico**, conservando proyecto, cliente, responsable, revisión y fecha editables por hoja. El técnico muestra además las escalas de ventanas. Los cajetines nuevos se colocan dentro de los márgenes con espacio para el trazo; los textos largos se ajustan reduciendo su tamaño, sin eliminar caracteres. No hay editor de plantillas arbitrarias, logos ni campos automáticos de fabricante. Los cajetines anteriores mantienen sus campos y plantilla clásica.

### Estilos reutilizables

**Estilos reutilizables de trazado, cota y texto** contiene bibliotecas del proyecto para crear, editar y duplicar estilos y asignarlos a la hoja. Una edición actualiza sus asignaciones y participa en deshacer/rehacer. Un estilo propio de una anotación prevalece sobre el predeterminado de hoja; en su ausencia se conserva la representación anterior. Propiedades permite asignar estilos a cotas/textos del modelo. Selecciona una anotación de papel para asignarle estilo; los textos de papel tienen también edición de contenido y posición.

- **Trazado:** grosor físico 0.05–5 mm, color y patrón continuo, discontinuo, puntos o trazo/punto por capa o categoría. Prioridad: capa, categoría de corte/visible/oculta, categoría del objeto y predeterminado. Incluye categorías de arquitectura, dibujo, anotación, tabla y cajetín. Modo monocromo usa negro/grises y mantiene los patrones materiales. Los trazos discontinuos usan 3/1.5 mm; puntos 0.25/1 mm; trazo/punto 4/1/0.25/1 mm. Sus medidas no cambian con la escala de la ventana.
- Las regiones materiales de muros compuestos unidos ya no tienen una capa única; se trazan por categoría de muro/corte, evitando atribuirlas arbitrariamente a la primera capa. Las geometrías con fuente identificable conservan la regla de capa en planta y vistas derivadas. Las reglas de trazado pueden uniformar grosores/patrones cuando el usuario lo elige; no cambian el resultado de visibilidad del modelo.
- **Cotas:** unidades m/cm/mm, precisión 0–6 decimales, tamaño físico del texto, flechas cerradas/marca diagonal/punto, tamaño de flecha, prolongación auxiliar, separación de etiqueta, color y formato con `{value}` y `{unit}`. Miden la geometría real para cotas vinculadas; las de papel independiente miden el papel aunque la etiqueta esté expresada en otra unidad. Las cotas de papel a escala conservan su comportamiento histórico. Las referencias perdidas siguen mostrándose explícitamente.
- **Textos:** tamaño físico 1–30 mm, color y formato con `{value}`; aplicado a textos nativos del modelo/papel. Las alturas corresponden al tamaño tipográfico em, no a la altura exacta de una mayúscula. El modelo muestra los estilos físicos con referencia 1:100; cada ventana LAYOUT usa su escala real. Las etiquetas generadas de espacios, niveles, productos y tablas conservan sus tamaños propios; no son entidades de texto editables mediante esta biblioteca.

Los estilos son **propios de Trazo Studio**. **No hay importador de CTB/STB ni se afirma compatibilidad con esos archivos de AutoCAD.** El trazado de hoja se aplica en LAYOUT/SVG/PDF; no cambia la apariencia del editor MODEL ni exporta estilos de impresión en DXF. DXF sigue siendo geometría de las entregas anteriores y no conserva estas bibliotecas, formatos, hojas o configuración física. Usa `.trazo.json` para conservarlos editables.

### Publicación de hojas

**PDF de hoja** descarga directamente un PDF vectorial con el tamaño físico configurado, sin diálogo del navegador. **Publicar varias hojas** (también accesible desde Exportar) permite seleccionar hojas, ordenar con Subir/Bajar y generar **un único PDF vectorial de páginas mixtas A3/A4 y orientación propia**, hasta 100 páginas. El orden se guarda en el proyecto y puede deshacerse. La selección de publicación es temporal.

**Incluir todas las páginas de las tablas**, activado inicialmente, repite cada hoja con las páginas sucesivas de su tabla. No reduce las filas ni cambia escalas para comprimirlas. La vista previa de publicación permite inspeccionar cada página generada; desactiva la opción para incluir sólo la página del cuadro elegida en cada hoja. Las copias calculadas de publicación no se añaden al plano editable. **SVG de hoja** conserva la página de tabla actual; elige otra página de tabla si necesitas su SVG. No hay lote SVG/ZIP en esta entrega.

Vista previa de hoja, vista previa de publicación, SVG y PDF parten del mismo SVG canónico. Guías de margen, marcos azules, controles y selección son ayudas del editor y no se exportan. PDF conserva trazos, superficies, recortes, patrones y texto vectoriales mediante jsPDF/svg2pdf.js; no rasteriza las páginas ni obtiene capturas de pantalla. Las fuentes Noto Sans regular/negrita (licencia OFL incluida en `public/fonts/LICENSE.txt`) se integran en PDF y SVG para conservar acentos y símbolos. Se comprueban los caracteres disponibles: si falta un glifo (por ejemplo muchos ideogramas o emojis) se muestra el código Unicode y se detiene la publicación; no se reemplaza silenciosamente por otro carácter. No hay selección libre de fuentes ni soporte universal de escrituras complejas. Algunos visores SVG pueden ignorar fuentes integradas; el PDF lleva su subconjunto de fuente incorporado.

### Área imprimible y compatibilidad

LAYOUT avisa si marcos, anotaciones, cajetín o tabla exceden los márgenes. Antes de generar PDF/SVG se vuelve a comprobar la geometría y las cajas de texto con la fuente cargada, incluidos los extremos físicos de los trazos. Se detiene la exportación y se indica qué ajustar: **no se recorta ni se altera la escala para ocultar el problema**. Márgenes y contenido pueden conservarse fuera del papel mientras se edita una hoja configurada; el documento sigue siendo guardable para corregirlo. Esta tolerancia de edición no autoriza su impresión recortada. Tablas/anotaciones que se solapen entre sí requieren revisión visual: esta comprobación detecta desbordes, no compone automáticamente la hoja ni resuelve todas las colisiones de etiquetas de vistas derivadas.

No se modifican cotas anteriores sin asignación de estilo, cotas vinculadas, anotaciones, tablas, cajetines, niveles o estilos arquitectónicos. Se mantiene `schemaVersion: 1` con campos opcionales; se validan referencias, reglas duplicadas, formatos, números finitos y límites físicos. JSON, guardado local, versiones y MySQL conservan las nuevas bibliotecas/configuraciones sin migración SQL. Sites continúa con guardado local separado de la API MySQL de Hostinger.

Al imprimir el PDF, selecciona **100 % / Tamaño real**, sin Ajustar al papel. El archivo contiene dimensiones físicas verificadas; la configuración del visor, el controlador y el área imprimible de la impresora siguen siendo responsabilidad del usuario. No es documentación ejecutiva ni certificación normativa o estructural.

### Pruebas reproducibles

- `npm run build:hostinger` y `npm test`: **158 pruebas**. Diez nuevas comprueban tamaños/orientaciones, márgenes, escalas 1:50/1:100, grosores y patrones físicos, prioridad/color/monocromo, patrones de corte, estilos/unidades de cota y texto, compatibilidad, referencias, JSON/instantáneas, tablas completas y orden. Una prueba genera PDF y comprueba sus MediaBox reales para las cuatro combinaciones A3/A4 horizontal/vertical, sin páginas raster.
- Con `npm run dev` activo: `npm run test:publication` usa Edge instalado mediante Playwright Core. `TRAZO_QA_URL` permite verificar el despliegue temporal; `TRAZO_CHROMIUM_PATH` permite otro Chromium instalado. Los proyectos de prueba están en `tests/fixtures/documentation*.trazo.json`. Se usa un contexto aislado, sin editar proyectos del usuario. Descarga PDFs y una vista previa a `tmp/pdfs/`.
- `python scripts/verify-layout-pdf.py` requiere PyMuPDF (`fitz`) y pypdf. Comprueba los archivos generados: A3 420×297 mm, A4 vertical 210×297 mm, orden invertido, línea de 5 m impresa a **100 mm en 1:50 y 50 mm en 1:100**, grosor **0.50 mm** en ambas, extracción de ñ/Ø/±/°/²/α/Ω/Ж, ausencia de imágenes, 42 filas únicas en el PDF de seis páginas, recursos vectoriales de patrones y trazo discontinuo. También renderiza las páginas para revisión visual.
- Revisión adicional de interfaz: configuración numérica, avisos que impiden publicar, duplicación/edición de estilos, orden y deshacer real, reapertura local, comparación visual de vista previa y PDF renderizado, cortes con patrones, monocromo y tablas completas. Sin errores JavaScript en los casos comprobados. El script MySQL comprueba además orientación, márgenes, plantillas y las tres bibliotecas al guardar y recuperar dos revisiones autenticadas.

Publicación: verificar versión, commit y hash de `/version.json`, API y persistencia en **https://stately-beige-shark-17.hostingersite.com/**; publicar y comprobar por separado el Site existente con los mismos fuentes y permisos. No conectar ni modificar `betaulountasociados.com` ni sus DNS.


## v0.18 — Intercambio DXF de texto 2D con revisión de pérdidas

### Auditoría y versión de destino

El importador anterior recuperaba LINE/CIRCLE/ARC/TEXT y polilíneas rectas, descartaba tablas y bloques y no conservaba bulges. Además interpretaba erróneamente como radianes los ángulos DXF de ARC. El exportador R12 AC1009 descomponía bloques y cotas, eliminaba diacríticos y no emitía unidades, colores ni grosores físicos. La proyección arquitectónica existente se conserva dentro del nuevo escritor.

**Destino documentado: AutoCAD 2007, AC1021, DXF de texto con pares código/valor.** Aunque se denomina habitualmente «ASCII DXF», desde 2007 el contenido textual se escribe en **UTF-8**, conservando ñ, acentos, Ø y ±. No es DXF binario. Las importaciones anteriores a 2007 usan la página de códigos declarada entre las admitidas (1250/1251/1252, Shift JIS, GBK, Big5 y coreano); la codificación inválida se rechaza. Referencias: [estructura y encabezado Autodesk](https://help.autodesk.com/cloudhelp/2023/ENU/AutoCAD-DXF/files/GUID-A85E8E67-27CD-4C59-BE61-4DC9FADBE74A.htm), [LWPOLYLINE y bulges](https://help.autodesk.com/cloudhelp/2017/ENU/AutoCAD-DXF/files/GUID-748FC305-F3F2-4F74-825A-61F04D757A50.htm), [codificación DXF](https://ezdxf.readthedocs.io/en/stable/dxfinternals/fileencoding.html).

### Flujo de trabajo y datos conservados

Desde **Exportar → Importar DXF** se analiza el archivo en un trabajador separado. El informe previo muestra unidades, registros por ámbito ENTITIES/BLOCKS, conservados, aproximados y omitidos, con sus motivos; permite filtrar, paginar y descargar JSON. **Cancelar deja intacto el proyecto.** Sólo **Aplicar importación** agrega objetos al nivel activo, como una operación de Deshacer/Rehacer. Cambiar las unidades o el modelo invalida la revisión y requiere analizar de nuevo. Exportar DXF tiene el mismo informe previo, selección de unidades y opción de excluir geometría oculta. Tras aplicar o solicitar la descarga aparece el informe posterior; el último se conserva localmente separado del plano. El navegador puede pedir permiso para completar la descarga.

- Unidades `$INSUNITS`, con salida m/mm/cm/pulgadas/pies. Internamente todo se convierte a metros. Sin unidades se asumen metros **con aviso**, y se puede forzar otra unidad antes de aplicar. Conviene revisar una distancia conocida.
- Capas, incluidos nombres Unicode, color ACI/true color, visibilidad, bloqueo, estado congelado, lineweight en centésimas de mm y tipos de línea simples. Se conservan capas vacías importadas. Los atributos BYLAYER/BYBLOCK se resuelven para visualizar bloques. Un lineweight no estándar se aproxima al valor DXF válido más cercano y se informa.
- LINE, CIRCLE, ARC y POLYLINE/LWPOLYLINE 2D con bulges circulares y ancho constante. La planta y SVG usan arcos reales; encuadre y referencias consideran sus extremos curvos. El inspector permite editar cada bulge. Descomponer produce ARC/LINE; no se rellena un contorno curvo mediante cuerdas como si fuera exacto.
- Definiciones BLOCK, punto base e INSERT con posición, giro, escalas X/Y y espejo. Se exportan como bloques/inserciones; no se convierten en mobiliario o arquitectura nativa. Capas propias de las primitivas y herencia de capa 0 se conservan. La visualización no uniforme de curvas usa cuerdas con error máximo **0.0001 m**; el DXF conserva la definición y transformación exactas.
- TEXT con posición, tamaño, giro, alineación, factor de anchura y reflejo. MTEXT conserva texto plano, párrafos, giro y anclaje; pierde formato enriquecido, columnas y ajuste de líneas. ATTRIB conserva el valor como texto independiente. Fuentes CAD se sustituyen en pantalla por las disponibles y se informa; se guarda su nombre para reexportar. MTEXT se escribe con vector de dirección. Si el origen sólo trae código 50, se interpreta en grados como las muestras LibreCAD/ezdxf probadas y se pide revisar su orientación.
- Planta, SVG, impresión y ventanas LAYOUT usan la misma geometría de dibujo importada. Los estilos de trazado de hoja pueden reemplazar su apariencia como en v0.17. Los nuevos atributos, bloques y curvas quedan en JSON y en los datos del guardado MySQL; los documentos anteriores siguen usando sus valores históricos.

### Límites explícitos

El intercambio comprende **espacio modelo XY con Z=0**. Se omiten con motivo geometría 3D/OCS incompatible, espacio papel, referencias externas, MINSERT y entidades no soportadas como SPLINE, ELLIPSE, LEADER y HATCH. SOLID/TRACE se recupera como contorno sin relleno. Los bloques anidados compatibles se descomponen dentro de su definición y se informa la pérdida del anidamiento; las definiciones cíclicas o incompletas se señalan. DIMENSION sólo recupera su bloque gráfico cuando existe: no es una cota asociativa. Patrones de línea complejos se representan continuos; conflictos de nombres de patrón conservan el ya existente y avisan.

La exportación arquitectónica sigue siendo planta 2D: contornos y etiquetas de muros/capas/vanos, espacios/losas y componentes. Pierde hospedaje, sólidos 3D, estilos paramétricos de muros y aberturas, materiales editables, cantidades, vínculos de cotas, bibliotecas de estilos de texto/cota/trazado y hojas LAYOUT. Los sombreados nativos se convierten a trazos o triángulos; las cotas nativas se descomponen a líneas y etiqueta fija. El grosor histórico en metros no equivale a lineweight físico y se declara esa pérdida. Nombres no válidos en tablas DXF se renombrarán con aviso. No se conserva toda propiedad arbitraria de DXF.

**Ninguna geometría importada se infiere como muro, puerta, ventana o losa.** `.trazo.json` sigue siendo el respaldo editable completo. No hay apertura de DWG o IFC, compatibilidad CAD general certificada, ni planos ejecutivos o cálculos estructurales certificados.

Límites de protección: archivo de texto hasta 8 MB/500000 líneas, hasta 10000 objetos nuevos, 100 capas y 100 bloques totales, 200 primitivas por definición, anidamiento máximo 8; coordenadas ±100000 m, radios hasta 10000 m y escalas 0.001–1000. Una curva no uniforme que necesite más de 4096 segmentos para la tolerancia se rechaza con motivo. El análisis se puede cancelar y se detiene a los 25 s; no modifica el plano hasta confirmar. Los límites globales pueden rechazar la propuesta completa en vez de insertar un modelo inválido.

### Pruebas y corpus

- `npm run build:hostinger` y `npm test`: **170 pruebas**, incluidas 12 de intercambio. Cubren cinco unidades, medidas/posiciones, capas y apariencias, bulges, bloques con punto base/giro/escalas/espejo, Unicode/anclaje, omisiones, JSON, documentos anteriores y proyección arquitectónica.
- `npm run test:dxf`: prueba Edge/Playwright de informe sin cambios, cancelación, cambio de unidades y revisión obligatoria, aplicación, informe posterior, deshacer/rehacer y exportación sin mutación. Se inspeccionaron las capturas de la vista previa y geometría importada.
- `npm run test:dxf:files` genera los ciclos de tres archivos. `python scripts/verify-dxf-audit.py` (requiere ezdxf) los abre con un lector independiente: **0 errores y 0 reparaciones** en ambas generaciones; compara posiciones, medidas, unidades, capas, bloques, giros, escalas y bulges. Tolerancia de coordenadas del subconjunto conservado: **1e-8 m**; no se aplica esa tolerancia a texto con fuente sustituida ni gráficos aproximados.
- `tests/fixtures/dxf/sources.json` fija URL y SHA-256 de dos muestras externas del repositorio LibreCAD, con comentarios de productor libdxfrw y licencia incluida. `alg1` recupera 4 entidades, sin omisiones; `dim_sample` recupera 30 y omite 2 LEADER, con pérdidas en textos y cotas gráficas. Se añade un archivo generado por ezdxf, biblioteca externa, con unidades mm, bloques y casos 3D/SPLINE omitidos; **no se presenta ese archivo como prueba de un CAD externo**. Este corpus limitado no demuestra compatibilidad general con LibreCAD o AutoCAD.

Para acercarse a un intercambio CAD más completo faltan más archivos de productores externos, espacio papel/ventanas DXF, cotas nativas asociativas, patrones y fuentes complejos, bloques anidados editables, elipses/splines/sombreados, atributos vinculados y preservación de metadatos. El soporte DWG/IFC requiere otro alcance e implementación.


## v0.19 — Primera exportación IFC de arquitectura

### Esquema y alcance del intercambio

**IFC4 ADD2 TC1 (4.0.2.1), archivo IFC-SPF ISO 10303-21, `FILE_SCHEMA(('IFC4'))`.** Se eligió este esquema porque IfcOpenShell 0.9.0.post1 permite leerlo, generar su geometría y validar atributos, referencias, cardinalidades y reglas EXPRESS, y web-ifc 0.0.81 permite una lectura y revisión visual independiente. No se declara cumplimiento de una MVD de Reference View/Design Transfer ni certificación buildingSMART. Referencias: [IFC4 ADD2 TC1](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/), [huecos y relaciones de sustracción](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcproductextension/lexical/ifcopeningelement.htm), [relaciones de relleno](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcproductextension/lexical/ifcrelfillselement.htm), [validación IfcOpenShell](https://docs.ifcopenshell.org/autoapi/ifcopenshell/validate/index.html).

Desde **Exportar → Arquitectura IFC**, elige todos los niveles o el activo y revisa el informe antes de descargar. Cada objeto tiene ID de origen, nivel, entidad IFC, geometría, propiedades con sus valores, estado completo/parcial/omitido y motivos. Incluye todas las capas de esos niveles, aunque estén ocultas: la visibilidad de dibujo no elimina arquitectura del intercambio. El análisis y archivo se calculan en un trabajador separado; se puede cancelar, y el modelo no se modifica. Cambiar el alcance o modelo invalida la revisión anterior. La descarga y el informe JSON no agregan operaciones al historial. El último informe queda separado del plano en almacenamiento local.

El archivo contiene `IfcProject`, `IfcBuilding` y `IfcBuildingStorey`, agregaciones espaciales, ubicaciones relativas por nivel y unidades SI **metros, m², m³ y radianes**. Las preferencias DXF de mm/pulgadas no cambian estas unidades. La elevación del nivel se aplica una sola vez. Las coordenadas son locales del proyecto, sin georreferenciación o sitio inventado. Los GlobalId son deterministas para el mismo proyecto y objeto; importar JSON como una nueva copia crea otra identidad de proyecto, como en entregas anteriores.

| Origen Trazo | Entidad y representación IFC | Materiales y límites |
| --- | --- | --- |
| Muros rectos de una o varias capas | `IfcWall`, perfiles nominales extruidos a la altura del muro, posición/giro por su eje | Estilos compuestos: capas ordenadas, nombre, material y espesor mediante `IfcMaterialLayerSetUsage`; inversión de capas respetada. Color por sólido. Muro antiguo sin material explícito: sin asociación inventada. |
| Puertas y ventanas con estilo | `IfcDoor` / `IfcWindow`, marcos y paneles tessellados en su **pose actual** | Materiales de marco/panel como constituyentes; colores y transparencia visual de vidrio. Dimensiones, antepecho, estilo, mano, lado y apertura conservados como datos de origen; no se adivina equivalencia con enums IFC de operación/partición. |
| Puertas/ventanas antiguas sin estilo | Entidad de producto con dimensiones y relación al hueco, **sin cuerpo 3D** | No se inventan espesores, marco, hojas o materiales a partir de los símbolos genéricos. El informe lo marca parcial. |
| Losa rectangular / poligonal | `IfcSlab`, perfil extruido con elevación y espesor reales | Los huecos interiores se conservan mediante `IfcArbitraryProfileDefWithVoids`; no se rellenan con triángulos. No hay material explícito en estos objetos: sin asociación supuesta. |
| Espacio rectangular / poligonal | `IfcSpace`, perfil y perforaciones, agregado al nivel | Volumen con altura **tomada del nivel**, declarado parcial y registrado en propiedades. No es detección automática de recintos ni superficie de suelo construida. Sin `IfcRelSpaceBoundary`. |
| Escalera recta | `IfcStair`, sólido de perfil escalonado de todo el tramo | Conserva dimensiones, cantidad de peldaños, giro y elevación. Sin barandales, descansos adicionales ni despiece no modelado. |
| Rampa recta | `IfcRamp`, extrusión de su perfil inclinado | Conserva geometría y espesor vertical del modelo. No certifica pendientes ni accesibilidad. |
| Cubierta de una/dos aguas | `IfcRoof`, uno/dos perfiles inclinados extruidos | Conserva pendiente geométrica y espesor vertical. Sin estructura, encuentros o detalles no modelados. |

Cada puerta/ventana crea un `IfcOpeningElement` con espesor que atraviesa **todas las capas** de su muro, vinculado mediante `IfcRelVoidsElement`, y un relleno mediante `IfcRelFillsElement`. El hueco se ubica relativo al anfitrión, el producto relativo al hueco. Los huecos no se contienen directamente en el nivel. Los lectores deben aplicar la sustracción implícita de la relación; los cuerpos de muro no llevan un segundo recorte duplicado. Las perforaciones de losas se resuelven como anillos del perfil, sin inventar productos de abertura adicionales.

**Límite importante en encuentros:** los muros se exportan individualmente con cuerpos nominales y sus capas, **sin los recortes de uniones L/T/cruz del editor**. Pueden solaparse en encuentros; todos los muros se marcan parciales con este motivo antes de descargar. No se deben usar sus volúmenes IFC como equivalentes a las cantidades netas unidas de Trazo. No se exportan cantidades certificadas ni presupuesto.

Fuera del alcance: columnas, vigas, zapatas y mobiliario; dibujo CAD, bloques, textos, cotas, sombreados y demás anotaciones; hojas y ventanas LAYOUT; bibliotecas paramétricas editables; patrones de material, prestaciones térmicas/acústicas, armados, relaciones analíticas, fases o georreferenciación. Cada objeto fuera del alcance se omite con motivo; **no se sustituye por otra entidad BIM para hacerlo visible**. `Trazo_Export` es un conjunto de propiedades propio con IDs/dimensiones y datos de origen, no un juego de propiedades reglamentarias ni una biblioteca de tipos IFC completa.

**Respaldo editable completo: `.trazo.json`.** Esta entrega no importa IFC ni abre DWG. Los proyectos anteriores conservan su formato y funciones. Exportar no modifica JSON, MySQL, selección ni historial. No es un plano ejecutivo, cálculo estructural o verificación de reglamentos certificados.

### Validación y reproducción local

Las comprobaciones internas de números, referencias, esquema de proyecto y límites se realizan antes de ofrecer el archivo. La interfaz distingue esas comprobaciones de una validación externa de esquema: **el archivo concreto del usuario no se anuncia como validado externamente o conforme**. Que el corpus sintético pase no certifica cualquier archivo, una MVD o todas las herramientas BIM. Si una validación externa falla, ese archivo no debe considerarse conforme; el comando de validación falla y guarda sus mensajes.

- `npm test`: **180 pruebas**, incluidas 10 nuevas de IFC: jerarquía, tipos correctos, metros, IDs, huecos y rellenos, capas/materiales, perfiles perforados, inclinaciones, omisiones y documentos anteriores; cambios de dimensiones, inversión de estilo, preferencias DXF y capas ocultas; límites de objetos, registros y tamaño, caracteres STEP y referencias inválidas. Un modelo de 300 muros tiene una comprobación de tamaño/tiempo razonable, sin usar proyectos reales.
- `npm run build:hostinger`: comprueba TypeScript y compila cliente/servidor. El visor/lector web-ifc se utiliza **sólo como herramienta de prueba**, no añade importación IFC a la aplicación.
- `python -m pip install -r scripts/requirements-ifc.txt`, después `npm run test:ifc:validate`: genera cuatro archivos sintéticos (completo, editado, un nivel y vacío). IfcOpenShell 0.9.0.post1 los lee y valida esquema y reglas EXPRESS: **0 errores**. Se genera geometría de cada producto representado y se comparan volúmenes contra dimensiones de origen, vacíos de muros, área neta de losa, niveles, giro y colocación. Tolerancia lineal de revisión **1e-5 m**, tolerancia de volumen `1e-5 × max(1, volumen esperado)` m³; precisión geométrica declarada en IFC **1e-6 m**. Se verifica también que no haya caras horizontales tapando el patio de la losa. Los mensajes se guardan en `tmp/ifc/*.validation.json`.
- `npm run test:ifc:viewer`: abre el IFC sintético con **web-ifc 0.0.81**, distinto del escritor y de IfcOpenShell, y lo representa en un visor Three.js servido exclusivamente por loopback. Capturas isométrica, vanos, losa perforada y escalera/rampa/cubiertas en `tmp/ifc/`; se inspeccionaron visualmente. El visor no sube archivos a servicios externos. Las capturas por software no son una prueba de rendimiento de GPU.
- Con `npm run dev` activo: `npm run test:ifc` prueba el informe previo, cancelación, revisión obligatoria al cambiar nivel, descarga IFC/JSON, ausencia de afirmaciones de certificación, historial sin modificaciones y recuperación del proyecto nativo tras recargar. Sólo usa el modelo sintético generado por `test:ifc:files`. Los IFC descargados del navegador se pueden validar con `python scripts/verify-ifc.py tmp/ifc/browser-export.ifc tmp/ifc/browser-ground.ifc`.

Límites del exportador: **5000 objetos** de origen de los niveles elegidos, incluidos los omitidos, **200000 registros** y **16 MB** de IFC; 25 s por análisis cancelable en interfaz, más los límites geométricos vigentes del proyecto. Se rechaza la exportación completa que exceda esos límites; no se entrega un archivo truncado. No se ofrece traslado al origen para un proyecto con coordenadas extremas: conserva coordenadas y requiere revisión en el programa receptor.

Para ampliar este primer intercambio faltan recortes fieles de encuentros entre muros, más tipos constructivos, límites de espacio, bibliotecas de tipos/productos IFC, propiedades normalizadas fiables, georreferenciación, cantidades BIM netas, corpus de interoperabilidad más amplio y validación automatizada de cada archivo entregado. El soporte de importación IFC y DWG sigue fuera de esta entrega.
