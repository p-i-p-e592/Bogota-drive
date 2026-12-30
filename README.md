# Bogotá Drive

**Versión:** 0.1.0 · **Idioma:** español · **Tipo:** videojuego web / PWA

Bogotá Drive es un prototipo jugable de mundo abierto inspirado en los juegos de conducción y exploración urbana. La primera ruta está ambientada en el sector de Usaquén, Bogotá D.C.

## Qué incluye esta versión

- Mapa esquemático integrado para jugar sin configurar servicios externos.
- Conexión opcional con Google Maps JavaScript API para mostrar el mapa real.
- Vehículo controlable con teclado y controles táctiles.
- Cámara centrada en el vehículo cuando Google Maps está conectado.
- Cuatro misiones de exploración y entrega, recompensas en efectivo y experiencia.
- Niveles, barra de energía, pausa, efectos de sonido sencillos y guardado local.
- Interfaz adaptable a computador y celular.
- Preparación como PWA para instalar desde un navegador compatible.
- GitHub Actions para revisar el código y publicar el juego con GitHub Pages.

## Controles

| Acción | Teclado | Celular |
|---|---|---|
| Avanzar | W o ↑ | ▲ |
| Retroceder | S o ↓ | ▼ |
| Girar | A / D o ← / → | ◀ / ▶ |
| Impulso | Shift | Botón IMPULSO |
| Pausar | Esc | Botón Ⅱ |

## Jugar sin instalar herramientas

Abre `index.html` en un navegador moderno. El modo local de mapa esquemático está disponible sin clave externa. Para la conexión real de Google Maps, sirve el proyecto mediante HTTP/HTTPS (por ejemplo, GitHub Pages) y configura la clave en **Configurar Google Maps**.

Algunos navegadores limitan funciones web al abrir archivos directamente con `file://`. Para una prueba local desde computador, abre una terminal en la carpeta y ejecuta:

```bash
python -m http.server 8000
```

Después visita `http://localhost:8000`.

## Conectar Google Maps

1. Entra en la documentación oficial: https://developers.google.com/maps/documentation/javascript/demo-key
2. Sigue las instrucciones de Google para solicitar una clave de demostración, que sirve para pruebas y tiene límites diarios.
3. Abre Bogotá Drive y pulsa **Configurar Google Maps**.
4. Pega la clave y pulsa **Conectar mapa**.

La clave se guarda en el almacenamiento local del navegador y no se incluye en estos archivos. No la subas al repositorio. Para un despliegue público, restringe la clave por sitios web autorizados y limita las API habilitadas. Una clave normal de producción puede requerir habilitar facturación; revisa los precios y límites antes de utilizarla.

Documentación oficial:
- Claves y configuración: https://developers.google.com/maps/documentation/javascript/get-api-key
- Uso y facturación: https://developers.google.com/maps/documentation/javascript/usage-and-billing
- Restricciones de contenido: https://developers.google.com/maps/faq

## Publicar en GitHub Pages

### 1. Crear el repositorio

1. Entra en https://github.com y accede a tu cuenta.
2. Pulsa **New repository**.
3. Escribe `bogota-drive` como nombre.
4. Selecciona **Public** o **Private** y pulsa **Create repository**.

### 2. Subir el proyecto

Puedes subir los archivos desde la web de GitHub:

1. En el repositorio vacío, pulsa **Add file** → **Upload files**.
2. Descomprime el ZIP de Bogotá Drive en tu computador.
3. Arrastra el contenido de la carpeta (incluida la carpeta `.github`) a GitHub.
4. Escribe `Primera versión de Bogotá Drive` en el mensaje de confirmación y pulsa **Commit changes**.

### 3. Activar GitHub Actions

1. Abre la pestaña **Actions** del repositorio.
2. Si GitHub pregunta si deseas permitir workflows, acepta.
3. El flujo `Revisar y publicar Bogotá Drive` se ejecutará al subir cambios a `main`.
4. Espera a que el trabajo termine con una marca verde.

### 4. Activar GitHub Pages

1. Entra en **Settings** → **Pages**.
2. En **Build and deployment**, elige **GitHub Actions** como fuente.
3. Vuelve a **Actions** y ejecuta el flujo si no se publicó automáticamente.
4. Cuando termine, abre el enlace que aparece en el despliegue `github-pages`.

## Comandos opcionales para GitHub Codespaces

Si prefieres Codespaces, abre el repositorio, pulsa **Code** → **Codespaces** → **Create codespace on main**. En la terminal puedes comprobar los archivos y levantar una vista previa:

```bash
node --check src/game.js
python -m http.server 8000
```

En Codespaces, abre la pestaña **Ports**, busca el puerto `8000` y pulsa el enlace de vista previa.

## Instalar en Android

1. Publica el proyecto con GitHub Pages y abre el enlace desde Chrome en Android.
2. Abre el menú de Chrome (⋮).
3. Elige **Instalar aplicación** o **Añadir a pantalla de inicio**, según aparezca.
4. Confirma la instalación.

Esta entrega es una aplicación web instalable (PWA), no un APK nativo. La generación de APK requeriría una etapa posterior de empaquetado y pruebas en Android.

## Estructura

```text
bogota-drive/
├── .github/
│   └── workflows/
│       └── deploy.yml
├── assets/
│   └── favicon.svg
├── src/
│   ├── game.js
│   └── styles.css
├── index.html
├── manifest.webmanifest
├── sw.js
└── README.md
```

## Alcance y límites de la versión 0.1.0

Esta versión es un prototipo 2D jugable, no un juego 3D de escala comercial. El mapa local es esquemático y no representa con precisión todas las calles. Con Google Maps conectado, el fondo muestra el mapa de Google y el vehículo y los objetivos se dibujan como elementos personalizados. Esta entrega no usa rutas automáticas, tráfico en vivo, multijugador, cuentas en la nube ni física avanzada.

El juego no descarga ni almacena mosaicos de Google Maps. Respeta la atribución y las condiciones de uso del servicio.

## Solución de problemas

- **El mapa de Google no aparece:** verifica que la clave esté activa, que la API Maps JavaScript esté permitida y que el dominio esté autorizado.
- **Aparece un aviso de facturación o clave inválida:** consulta la configuración y los límites de Google Maps Platform; puedes seguir jugando con el mapa local.
- **El juego no guarda:** revisa que el navegador permita almacenamiento local y no esté en modo privado con restricciones.
- **No funcionan los controles táctiles:** actualiza el navegador y prueba en orientación horizontal.
- **La página no carga desde GitHub:** confirma que GitHub Pages use la fuente **GitHub Actions** y que el último flujo haya finalizado correctamente.

## Licencia

El código de este prototipo se distribuye bajo MIT. El uso de Google Maps está sujeto a las condiciones de Google Maps Platform.
