# La libreta de Baudilio (Edición Completa v3 · Con Landing Page Ilustrada)

Aplicación web editorial completa en **Next.js 14 (App Router) + Tailwind CSS + Recharts + Neon PostgreSQL**, lista para subir a GitHub y desplegar en **Vercel**.

## Qué incluye este repositorio

1. **Portada editorial ilustrada (`/`):**
   - **4 ilustraciones originales en acuarela y tinta** ya optimizadas e incluidas en `public/images/` (`hero-corredor.jpg`, `escena-salida.jpg`, `escena-carreta.jpg` y `escena-libreta.jpg`).
   - Metadatos **Open Graph y Twitter Card** configurados con la ilustración principal para que al compartir el enlace por WhatsApp muestre la portada en acuarela.
   - Hero, tríptico narrativo, fragmento del Prólogo, índice vivo de las 14 entregas de *Baudilio*, hoja de ruta de los 9 libros, suscripción para avisos de martes y tarjeta de Editorial Arjé.
   - Rastreo automático de visitas en portada (`Portada ilustrada (Landing)`), conservando etiquetas UTM al pasar a leer.
2. **Lector editorial móvil (`/entrega/1` a `/entrega/14`):**
   - Las **14 entregas completas del Libro 1 (*Baudilio*)** precargadas (Entrega 1 abierta; Entregas 2 a 14 en *Próximamente*).
   - Temas Papel / Sepia / Noche, ajuste `A- / A+`, barra de progreso y botón rápido de regreso a la portada.
   - **«La libreta abierta»:** reacciones en vivo (*Me llegó*, *Buen consejo*, *Esperando el martes*), comentarios en PostgreSQL y respuesta directa al autor por WhatsApp.
3. **Panel administrativo y analítica en vivo (`/admin`):**
   - PIN inicial: **`1962`** (o 5 toques rápidos en el título / `Ctrl + Shift + A` / enlace *Acceso editorial*).
   - Gráficas interactivas con **Recharts**, filtro por portada o entrega, datos de prueba con un clic, exclusión de visitas propias, exportación CSV, CMS de capítulos, moderación de comentarios, lista CSV de suscriptores, generador de enlaces/mensajes WhatsApp UTM (para Portada o cualquier entrega), ID opcional de GA4 y respaldo JSON.

---

## Cómo subir a GitHub y desplegar en Vercel

### 1. Subir a GitHub
Descomprime este ZIP en una carpeta local (verifica que `package.json` quede en la raíz) y ejecuta en PowerShell:

```powershell
.\subir-a-github.ps1 -RepoUrl "https://github.com/TU_USUARIO/la-libreta-de-baudilio.git"
```

### 2. Desplegar en Vercel y conectar Neon PostgreSQL
1. Importa tu repositorio en [vercel.com/new](https://vercel.com/new) y haz clic en **Deploy**.
2. Dentro del proyecto en Vercel ve a **Storage → Create Database → Neon (Serverless Postgres)** (plan gratuito) y vincúlala al proyecto (`DATABASE_URL` se agrega sola).
3. Entra a **Deployments → Redeploy**.
4. Abre `https://tu-sitio.vercel.app/admin` con el PIN **`1962`**, activa **Excluir mis visitas** y genera tus enlaces UTM para WhatsApp en la Pestaña 3.
