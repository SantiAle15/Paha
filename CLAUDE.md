# Paha — archivo de reseñas (antes "Archivo·Sag0")

App web en Next.js 16 (App Router, TypeScript) + Motion. Reseñas de películas, series, libros, juegos, manga y música.
Habla con el usuario en español llano. El diseño base es `Paha.html` (en la raíz).

## Documentos
- `docs/aparatos.md`: la especificación completa de los seis "aparatos" (léela antes de tocar uno).
- Este archivo: estado actual y cómo está organizado el código.

## Cómo correrlo
- `npm run dev` → http://localhost:3000
- `/?seccion=vinyl|movie|serie|book|manga|game|all` abre directo en un estante.
- La computadora tiene poca RAM (~8 GB, a veces < 1 GB libre). No dejes servidores corriendo de más.

## Código
- `app/page.tsx`: carga `data/resenas.json` (datos de ejemplo; todavía sin base de datos ni APIs, salvo iTunes para el tocadiscos).
- `components/Estante.tsx`: página principal (paneles izquierdo/derecho, estante de lomos abajo, teclado ↑↓, formulario Agregar). `CON_APARATO` dice qué secciones ya tienen aparato.
- `components/aparatos/`: un componente por aparato. Todos reciben `PropsAparato` (`tipos.ts`): `items`, `index`, `onChange`, `onOpen`, `onSeccion`, `activo`.
- `lib/useCarrusel.ts`: lógica común de giro (spring + imán, flecha mantenida acelera, scroll-snap táctil, clics de sonido). En el cel deslizar en vertical mueve la página (`touchAction: 'pan-x pan-y'`); la sección se cambia con la barra de pestañas `.pestanas-movil`, pegada arriba.
- `lib/items.ts` (preparar reseñas, ordenar estantes, colores), `lib/catalogo.ts` (tipos, consolas, estados), `lib/sonido.ts`, `lib/preview.ts` (iTunes).
- Cada aparato es una escena de 600×480 que se escala al ancho disponible.

## Estado (29 nov 2026)
Hechos y probados en Chrome (escritorio y cel emulado):
1. Tocadiscos (Música)
2. Proyector (Películas)
3. Tele con perilla (Series)
4. Fichero de biblioteca (Libros)
5. Exhibidor de cómics (Manga). En el cel (< 520 px) recorta los lados vacíos y deja ver la fila de abajo completa.
6. Vitrina giratoria (Juegos). Cajas en 3D con grosor (`Caja3D`) que hacen morph con springs al cambiar la consola en el panel; teléfono con ícono; disco, cartucho (3DS más chico) o teléfono que se desbloquea al hacer clic. Consolas `n3ds` y `tel` en `lib/catalogo.ts` (con `led` y `medio`).

Los seis aparatos están hechos. Siguiente paso sugerido: revisar todo en un cel real.

### APIs (29 nov 2026)
- `lib/busqueda/fuentes.ts` (solo servidor): Música = Deezer (iTunes no tiene varios álbumes; iTunes queda solo para el preview), Libros = Open Library, Manga = MangaDex + AniList (AniList cubre lo que MangaDex quitó, como Berserk), Películas/Series = TMDB (`TMDB_TOKEN`), Juegos = IGDB (`IGDB_CLIENT_ID`/`IGDB_CLIENT_SECRET`). Las claves van en `.env.local`.
- Rutas: `/api/buscar?tipo=&q=`, `/api/detalle?fuente=&id=` (año de Deezer; director, plataformas en México y temporadas de TMDB), `/api/portada?url=` (proxy de imágenes con lista de servidores permitidos: así el canvas puede sacar el color).
- `FormularioAgregar`: busca mientras escribes, al elegir llena portada/autor/año/consola y saca el color de la portada; si no aparece, "SUBIR MI FOTO" (se reduce a 900 px).
- `components/aparatos/Arte.tsx`: la portada real en todos los aparatos; sin portada se queda el bloque de color.
- Decidido con el usuario: el progreso se lleva a mano (no se conecta a Goodreads/MangaDex/etc.). País: México.

### Base de datos y publicación (30 nov 2026)
- Página: https://paha-three.vercel.app (Vercel, proyecto `paha`, se publica sola con cada push a `main` de github.com/SantiAle15/Paha). Las claves de las APIs y las públicas de Supabase ya están en Vercel.
- **Supabase** (proyecto `gitlsgjeiapcozhhcjoi`): `perfiles` (id = auth.users, `usuario` único sin importar mayúsculas), `resenas` (con `user_id`; lectura pública, cada quien escribe las suyas), `duenos` = moderadores (pueden borrar lo de cualquiera; hoy solo Sag0), bucket público `portadas` con una carpeta por `user_id`. SQL en `supabase/esquema.sql` y luego `supabase/02-perfiles.sql` (se pueden volver a correr). `supabase/cargar.mjs` sube `data/resenas.json` a nombre de @Sag0.
- Rutas: `/` = portada vacía (entrar o buscar); si la cookie `paha-usuario` existe, redirige a `/@usuario` (y si hay sesión sin cookie, `Estante` redirige en el navegador). `/@usuario` (reescrito a `app/u/[usuario]`, ver `next.config.ts`), `/archivos` (lista de todos). `components/PaginaArchivo.tsx` arma cada archivo; solo sin base de datos (desarrollo) usa `data/resenas.json`.
- `lib/sesion.ts`: sesión, perfil, enlace mágico, `crearPerfil`, guardar reseña + foto. `components/Entrar.tsx`: correo → enlace, y la primera vez elegir @usuario. Botón principal: ENTRAR / CREAR MI ARCHIVO / AGREGAR (en el tuyo) / MI ARCHIVO (en el de otro).
- Probado con cuentas temporales (se borran al final): nadie puede escribir, cambiar ni subir fotos a nombre de otro.
- Reseñas privadas (`privada`, `supabase/03-privadas.sql`): la política de lectura solo deja verlas a su dueño; el servidor lee como anónimo y el navegador del dueño las agrega con `leerMisPrivadas`. Editar (el mismo `FormularioAgregar` con `inicial`) y borrar (con confirmación; borra también la foto subida) desde el panel izquierdo. El formulario tiene progreso a mano (deslizador) y casilla PRIVADA.
- App instalable (30 nov 2026): `app/manifest.ts`, íconos en `public/` (se generan con un SVG de un estante), `public/sw.js` (páginas: red y si no, copia; estáticos: copia), `components/RegistrarApp.tsx` (solo en producción).

### Siguiente: red social (decidido con el usuario, 30 nov 2026)
- HECHO (parte 1): cuentas, `/@usuario`, `/archivos`. (La portada ya no es @Sag0 desde el 1 dic.)
- HECHO (parte 2): reseñas privadas, editar y borrar.
- HECHO (parte 3): seguir, me gusta y comentarios (`supabase/04-social.sql`: tablas `seguidores`, `me_gusta`, `comentarios`; todo pide perfil y respeta privadas vía `puedo_ver_resena`). `lib/social.ts` (`useSocial`, `useSeguir`, comentarios, `novedadesDeQuienesSigo`), `components/Comentarios.tsx`, `components/Novedades.tsx` ("De quienes sigues" en /archivos). Enlace directo a una reseña: `/@usuario?r=<id>`. Comentarios: los borra quien los escribió, el dueño de la reseña o un moderador; 1–500 letras.
- Antes de abrirlo a más gente: correo propio (p. ej. Resend) porque el de Supabase manda ~2 correos/hora, y que Sag0 pueda borrar reseñas/fotos de cualquiera (moderación).
- `data/resenas.respaldo.json`: copia de los datos antes de llenar portadas automáticamente.

Pendientes menores: los marcadores de año del estante se enciman cuando los lomos son delgados; la guía de la tele aproxima los episodios (sin API todavía).

## Cómo probar
Se ha probado con `puppeteer-core` usando el Chrome instalado (`C:/Program Files/Google/Chrome/Application/chrome.exe`), instalado en una carpeta temporal, no en el proyecto. Las capturas recortadas (`clip`) en headless a veces cierran la pestaña; usar capturas completas.

### Ajustes (1 dic 2026)
- Nombre: **Paha** (encabezado, título, manifiesto).
- Tocadiscos: con el disco puesto, tocar la funda la trae al frente para ver la portada; tocar el disco pausa/sigue. En el cel el audio va sin Web Audio (en iPhone lo silenciaba) y se desbloquea con un silencio dentro del toque (`SILENCIO`; su `ended` se ignora).
- Fichero: portada más grande en el frente y también en el reverso; la ficha sacada se voltea al tocarla y solo se guarda al tocar afuera.
- Proyector: sin cuenta regresiva.

### Cel y Notion (1 dic 2026)
- En el cel (≤ 760 px) hay barra de pestañas fija abajo (`components/BarraMovil.tsx`): Estante, Buscar (`/archivos`, con buscador por @usuario en `components/ListaArchivos.tsx`, sin sesión), + Agregar (en mi archivo abre el formulario; desde otra página va a `/@yo?agregar=1`) y Cuenta (`/cuenta`, `components/Cuenta.tsx` = `Entrar` con `pagina`). Los botones del encabezado con clase `solo-compu` se esconden en el cel; EDITAR/BORRAR quedan solo con ícono (`texto-boton`).
- iPhone: la app instalada no comparte sesión con Safari, así que el enlace mágico no sirve ahí. Solución: entrar con contraseña (`entrarConClave`, `crearConClave`, `ponerClave`, `recuperarClave` en `lib/sesion.ts`; pestañas CONTRASEÑA / ENLACE AL CORREO en `Entrar`; "Poner o cambiar mi contraseña" con sesión). Mínimo 8 (también en Supabase). Plantillas de correo no se pueden editar sin SMTP propio (Resend necesita dominio; `RESEND_API_KEY` solo de envío ya está en `.env.local`, sin usar).
- 38 reseñas importadas de la página pública de Notion "LIFE" (fotos de Notion subidas a `portadas/<id de Sag0>/notion-*.jpg`).

### Recordar la cuenta (1 dic 2026)
- `app/api/sesion/route.ts`: cookies httpOnly del servidor (`paha-llave` = refresh token, solo en `/api/sesion`; `paha-usuario` en `/`), 400 días. `useSesion` manda la llave cada vez que cambia (`recordar`) y, si el navegador perdió la sesión (Safari borra el almacenamiento tras días sin abrir), la recupera con `PUT /api/sesion` (`recuperar`). `salir()` las borra. Probado: sin localStorage se recupera dos veces seguidas.
- La app del iPhone y Safari no comparten sesión ni cookies: hay que entrar una vez en cada uno (en la app, con contraseña).

### Aros de tamaño fijo (1 dic 2026)
- La vitrina (juegos) y el exhibidor (manga) ponían un lugar por reseña, así que crecían con cada una. Ahora tienen tope (`MAX_LUGARES = 8` en `Vitrina.tsx`, `MAX_CARAS = 29` en `Exhibidor.tsx`, el tamaño que le gustó al usuario) y `useLugares` (`lib/useCarrusel.ts`) pinta solo los más cercanos a la posición; los de atrás se cambian al girar.
