# Archivo·Sag0 — Los aparatos de cada sección

Este documento describe la experiencia principal de la app. Léelo completo antes de escribir código.
El diseño base del estante está en `Paha.html` (en la raíz del proyecto).

## La idea general

Es un archivo personal de reseñas: películas, series, libros, juegos, manga y música.
Abajo hay un **estante** que funciona como índice general, con todo de lomo, ordenado por año y con marcadores de año.
Arriba, cada sección tiene su propio **aparato**: un objeto físico, casi de juguete, que gira para recorrer lo que hay en esa sección.
El aparato es la forma bonita de explorar. El estante es la forma rápida de encontrar algo.

Los seis aparatos comparten el mismo lenguaje, para que la app se sienta como una sola:

- **Gesto:**
  - **En la compu,** todo es con las flechas del teclado: ← → giran el aparato un elemento hacia atrás o hacia adelante, y ↑ ↓ cambian de sección (el aparato actual sale y entra el de la nueva sección). No hay arrastre con mouse.
  - **En el cel,** todo es con scroll: deslizar de lado gira el aparato y deslizar hacia arriba o abajo cambia de sección.
- **Elemento activo:** siempre hay uno al frente. Es el que llena los paneles de los lados: a la izquierda mi calificación y opinión, a la derecha Estado, Cap., Dónde, Fecha, Nota, la barra de progreso y "También disponible en".
- **Inercia con imán:** en el cel, si deslizo rápido el aparato sigue girando, frena solo y siempre se acomoda exactamente en un elemento. En la compu, si dejo presionada una flecha el giro se acelera, y al soltarla frena y se acomoda igual. Nunca queda a la mitad. Usa un spring, sin easing lineal.
- **Clic en el elemento activo:** hace la acción especial de ese aparato (poner el disco, proyectar, prender la tele…).
- **Color de ambiente:** el fondo es un desenfoque grande y suave de los colores de la portada activa, y cambia con una transición lenta (unos 800 ms) cada vez que cambia el elemento. La iluminación del aparato toma el color dominante de la portada.
- **Memoria por sección:** cada sección recuerda el último elemento que vi. Al volver, el aparato aparece girado en ese elemento.
- **Sonido opcional:** clics mecánicos muy sutiles al girar (uno por elemento que pasa), con un botón de silencio que recuerda mi preferencia. Apagado por defecto.

---

## 🎵 Música — El tocadiscos

**Cómo se ve:** un tocadiscos visto en perspectiva desde arriba y un poco de lado, sobre una base de madera oscura con una placa de aluminio cepillado. El plato es grande y ocupa casi todo el ancho del área central. Alrededor del borde del plato hay una tira de puntos estroboscópicos (los puntitos que tienen los platos reales para calibrar la velocidad).
Las **portadas de los álbumes están paradas alrededor del borde del plato, como un carrusel**: cada funda cuadrada mira hacia afuera. Al girar el plato, la portada que queda al frente se ve completa y recta. Las de los lados se van inclinando y oscureciendo conforme se alejan.
A la derecha está el **brazo** del tocadiscos: metálico, con contrapeso atrás y la cápsula en la punta.

**Al girar:** el plato gira con inercia. La tira estroboscópica se desenfoca un poco con la velocidad (motion blur suave) y vuelve a verse nítida al frenar.

**Al hacer clic en el álbum activo:** la funda se levanta del plato y el **vinilo sale deslizándose de la funda**. El vinilo es negro con surcos (gradiente radial repetido con un brillo que gira encima), con la etiqueta central del color de la portada. El disco baja al centro del plato, el brazo se mueve con una curva suave, la aguja baja y **empieza a sonar el preview de 30 segundos** (iTunes Search API). El vinilo gira a 33⅓ RPM, es decir 1.8 segundos por vuelta.

**Las lucesitas atrás:** detrás del tocadiscos hay una fila de **barras de luz verticales**, como un ecualizador hecho de tubos de neón o leds difusos, con un glow grande. Se mueven al ritmo de la música:
- Mientras suena el preview, usa Web Audio API (`AnalyserNode`) para leer las frecuencias en tiempo real. Cada barra es una banda: graves a la izquierda, agudos a la derecha. La altura y el brillo siguen la energía de su banda, suavizados para que no tiemblen.
- El color de las luces sale de la portada (el color dominante y uno complementario).
- Cuando no suena nada, las luces "respiran" despacio, como un pulso tranquilo.
- En los golpes fuertes (picos de graves), todo el fondo hace un flash muy sutil.

**Detalles:** el brazo proyecta sombra sobre el plato. El vinilo tiene un reflejo de luz fijo que no gira con el disco, como en la vida real. Al pausar, el plato frena con desaceleración real en lugar de pararse en seco.

---

## 🎬 Películas — El proyector

**Cómo se ve:** a la izquierda, un proyector de cine antiguo de metal oscuro con dos bobinas grandes arriba. Las bobinas tienen agujeros redondos y giran cuando la película avanza. Del lente sale un **haz de luz cónico** con partículas de polvo flotando muy despacio, que llega a una **pantalla** a la derecha.
Abajo cruza horizontalmente una **tira de película** de 35 mm: fondo negro, perforaciones cuadradas arriba y abajo, y en cada cuadro la portada de una película.

**Al girar:** la tira corre de lado. Las bobinas giran (una suelta cinta, la otra la enrolla) a una velocidad que coincide con la de la tira. El cuadro que pasa frente al lente se ilumina.

**Al detenerse en una película:** su portada se **proyecta en la pantalla** en grande. Lleva un parpadeo de proyector muy leve (la opacidad oscila poquito), un viñeteado en las orillas y algo de grano de película encima. El haz de luz toma los colores de la portada.

**Al hacer clic:** la sala "se apaga": todo lo demás se oscurece, aparece una cuenta regresiva de cine vieja (3, 2, 1 dentro de un círculo que gira como manecilla) y la portada queda proyectada a pantalla casi completa, con mi reseña encima.

**Detalles:** el proyector hace un traqueteo visual mínimo, como una vibración de 1 px mientras la cinta corre. Las partículas de polvo solo se ven dentro del haz.

---

## 📺 Series — La tele con perilla

**Cómo se ve:** un televisor CRT de los 80 con mueble de madera, pantalla curva de esquinas redondeadas con reflejo de vidrio, y a la derecha dos **perillas** grandes: una de canales con números del 2 al 13 y una de volumen. Arriba, una antena de conejo.

**Cada canal es una serie.** La serie activa se ve en la pantalla: su portada con las líneas de escaneo encima, una curvatura ligera y un brillo que se escapa de la pantalla hacia el mueble.

**Al girar:** girar la perilla (con ← → en la compu o deslizando de lado en el cel) hace que haga **"clac" en cada canal**: la perilla rota con un pequeño rebote en cada posición. Entre canal y canal hay **unos 250 ms de estática**: ruido blanco animado, una barra horizontal que rueda y el color que se separa en rojo, verde y azul. Luego aparece la siguiente serie.

**En pantalla, encima de la portada:** en la esquina superior, el número de canal en verde estilo OSD de tele vieja ("CH 04"). Abajo, una barra tipo guía de programación con "T2 · E5" y el estado.

**Al hacer clic:** la tele se "apaga" con el efecto clásico (la imagen se encoge a una línea horizontal y luego a un punto blanco que desaparece) y vuelve a prenderse en modo guía: una pantalla de guía de programación con las temporadas y episodios de esa serie y mi progreso marcado.

**Detalles:** la antena se mueve un poquito con la estática. La pantalla tiene un parpadeo de 60 Hz casi imperceptible.

---

## 📚 Libros — El fichero de biblioteca

**Cómo se ve:** un **tarjetero giratorio** (tipo Rolodex) de metal verde oscuro con una perilla lateral, encima de un escritorio de madera con una lámpara de banquero de vidrio verde que ilumina con luz cálida.
Cada libro es una **ficha de préstamo de biblioteca**: papel crema con textura, renglones azules, una franja de color con el color de la portada, y la portada del libro pegada como foto en la esquina, ligeramente torcida con un clip.

**En la ficha, escrito como a máquina:** título, autor, año y, en la tabla de préstamo, mis fechas y el Estado. Mi nota va escrita como a mano en tinta azul.

**Al girar:** las fichas pasan con la física de un Rolodex real. Giran alrededor del eje, la que pasa se dobla un poquito por la inercia y hacen un "flap" visual. Si giro rápido pasan varias seguidas con desenfoque de movimiento.

**Al hacer clic:** la ficha sale del tarjetero, se acerca a la cámara y se voltea. Atrás está mi opinión completa y un sello de "LEÍDO" con la fecha, con tinta roja ligeramente desalineada, si ya lo terminé.

**Detalles:** la luz de la lámpara crea un círculo cálido sobre el tarjetero y las fichas de atrás quedan en penumbra. Las fichas tienen orillas un poco gastadas.

---

## 📖 Manga — El exhibidor de cómics

**Cómo se ve:** el **exhibidor giratorio de alambre** de las tiendas de cómics: una columna central de metal con aros, y en cada nivel casillas de alambre donde cuelgan los tomos de frente. Arriba lleva un letrero de lámina con "MANGA" en letras de tienda de los 90. Iluminación cenital de tienda, ligeramente fría.

**Al girar:** el exhibidor rota sobre su eje en 3D real (perspectiva: los tomos de atrás se ven más pequeños y oscuros). Rechina visualmente: pequeñas vibraciones al arrancar y al frenar. Los tomos colgados se mecen un poco por la inercia, como péndulos, y luego se calman.

**El tomo al frente:** se ilumina más y su número de volumen o capítulo aparece en una etiqueta de precio de tienda pegada en la esquina (por ejemplo "CAP. 97" en lugar del precio).

**Al hacer clic:** una mano invisible saca el tomo del exhibidor (sube y sale de la casilla), viene al frente y se **abre como libro**: la portada gira sobre el lomo y adentro está mi reseña, con un marcador de tela en la página donde me quedé.

**Detalles:** los alambres proyectan sombras finas sobre los tomos. Los tomos que voy al día tienen una estrellita de "¡NUEVO!" estilo tienda.

---

## 🎮 Juegos — La vitrina giratoria

**Cómo se ve:** una **vitrina cilíndrica de vidrio** de tienda de videojuegos, con base negra, una tira de luz led en la base y otra arriba. Adentro hay un carrusel con las **cajas de los juegos paradas**, cada una con la forma de su consola, usando los mismos modelos del estante:
- **PS2:** negra, alta (formato DVD).
- **PS3:** negra, más baja (Blu-ray).
- **PS4:** azul, Blu-ray.
- **PS5:** azul con la franja superior blanca.
- **Xbox:** negra, alta, con franja verde.
- **Xbox 360:** verde, alta, con franja plateada y verde.
- **Xbox One:** verde, más baja (Blu-ray).
- **Xbox Series X|S:** verde, baja, con franja negra.
- **GameCube:** negra, casi cuadrada.
- **Wii:** blanca, alta.
- **Wii U:** azul, alta, con esquinas redondeadas.
- **Switch y Switch 2:** rojas, angostas y pequeñas.
- **Nintendo 3DS:** blanca, la más pequeña de todas, casi cuadrada, con la franja superior roja.
- **Teléfono:** los juegos de celular no tienen caja, así que aquí va un teléfono parado con la pantalla encendida, que muestra el ícono del juego en grande con esquinas redondeadas, como en la pantalla de inicio. Tiene marco negro delgado y un brillo de vidrio que cruza la pantalla.
- **PC:** caja genérica oscura.

Cada caja tiene grosor real: se ven el lomo, el frente y el plástico de las orillas.

**Al girar:** el carrusel gira detrás del vidrio. El vidrio tiene reflejos que se mueven en sentido contrario al giro (parallax), lo que hace que se sienta vidrio de verdad. La luz led de la base toma el color de la consola del juego activo: azul PlayStation, verde Xbox, rojo Nintendo, o el color del ícono si es de teléfono.

**Al hacer clic:** la vitrina se abre (el vidrio se desliza de lado), la caja sale al frente y **se abre como estuche**. Lo que hay adentro depende de la consola: un **disco** con brillo iridiscente para PlayStation, Xbox, GameCube, Wii y PC, o un **cartucho** pequeño en su hueco para Switch y 3DS (el de 3DS es todavía más chico). Si es de **teléfono**, no hay estuche: el teléfono sale al frente, la pantalla se desbloquea con un deslizamiento y el ícono del juego se abre en grande como si iniciara la app. El disco o cartucho flota un poco hacia la cámara y aparecen mi progreso ("Ciudad de Lágrimas · 55%") y mi nota.

**Detalles:** si cambio la consola de un juego en el panel derecho, su caja se transforma en vivo (color, tamaño y franja) con una animación suave de morph, dentro de la vitrina y en el estante.

---

## Reglas de movimiento y calidad

- Anima solo `transform` y `opacity` (y `filter` cuando sea indispensable). Nada de animar `width`, `top` o `left`. Tiene que ir a 60 fps en una laptop normal.
- Usa springs (Motion) para todo lo físico: giros, inercias, rebotes de perilla y tomos que se mecen. Usa easings con curva solo para fades y cambios de color.
- Nada aparece desde `scale(0)`. Los elementos entran desde una escala cercana (0.9 a 0.95) con opacidad.
- Respeta `prefers-reduced-motion`: sin inercia, sin estática, sin parpadeos. Los cambios pasan con un fade simple.
- Accesibilidad: cada aparato se puede controlar solo con teclado, el elemento activo se anuncia a lectores de pantalla ("Manga: Chainsaw Man, en progreso, capítulo 97") y los controles tienen `aria-label`.
- Responsivo: en el cel el aparato ocupa el ancho completo y los paneles bajan debajo del aparato. Usa scroll nativo con snap (scroll-snap) para que deslizar se sienta natural.
- Lo pesado (partículas de polvo, analizador de audio, estática) solo corre mientras su aparato está visible.

## Cómo construirlo

1. Empieza **solo con el tocadiscos** y déjalo perfecto antes de seguir. Es la referencia de calidad para los demás.
2. Haz los aparatos como componentes independientes (`<Tocadiscos />`, `<Proyector />`, `<Tele />`, `<Fichero />`, `<Exhibidor />`, `<Vitrina />`) que reciben la misma lista de elementos, el índice activo y los mismos callbacks (`onChange`, `onOpen`). Así el estante, los paneles y el teclado funcionan igual con todos.
3. Saca la lógica común de girar, inercia, imán, teclado y scroll a un hook compartido, por ejemplo `useCarrusel`.
4. Usa CSS 3D + Motion. Pasa a React Three Fiber solo si un aparato de verdad lo necesita, y pregúntame antes.
