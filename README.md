# La libreta de Baudilio

Aplicación web editorial en **Next.js 14 (App Router) + Tailwind CSS + Neon PostgreSQL**, diseñada para publicar la serie por entregas semanales ***La libreta de Baudilio*** de **Moris Polanco** (difundida por WhatsApp) con una página administrativa dedicada (`/admin`) para llevar el control real de visitantes y gestionar las entregas.

---

## Cómo subir este ZIP a GitHub y desplegar en Vercel

### Opción A — Desde PowerShell en Windows (recomendada)

1. Crea un repositorio vacío en [github.com/new](https://github.com/new) (por ejemplo: `la-libreta-de-baudilio`, puedes dejarlo **Privado**). **No** marques «Add a README» ni «Add .gitignore».
2. Descomprime `la-libreta-de-baudilio-github.zip` en una carpeta (por ejemplo `C:\proyectos\la-libreta-de-baudilio`).
3. Abre PowerShell dentro de esa carpeta y ejecuta:

```powershell
.\subir-a-github.ps1 -RepoUrl "https://github.com/TU_USUARIO/la-libreta-de-baudilio.git"
```

*(O de forma manual con Git):*

```powershell
git init
git add .
git commit -m "Lanzamiento La libreta de Baudilio"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/la-libreta-de-baudilio.git
git push -u origin main
```

### Opción B — Sin usar terminal (directo en la web de GitHub)

1. Crea un repositorio vacío en [github.com/new](https://github.com/new).
2. En la pantalla inicial del repositorio, haz clic en **«uploading an existing file»**.
3. Descomprime el ZIP en tu computadora, selecciona **todos los archivos y carpetas que están adentro** (`src`, `package.json`, `README.md`, `next.config.mjs`, etc.) y arrástralos a GitHub.
4. Escribe `Lanzamiento inicial` en el mensaje y pulsa **Commit changes**.

---

## Despliegue en Vercel y activación de la analítica real (Neon)

1. Entra a [vercel.com/new](https://vercel.com/new) e importa tu repositorio `la-libreta-de-baudilio`.
2. Pulsa **Deploy**. Vercel detectará Next.js automáticamente (`vercel.json` ya viene incluido).
3. Para activar la base de datos de analítica real y el gestor de entregas:
   - Dentro del proyecto en Vercel, entra a **Storage → Create Database → Neon (Serverless Postgres)** (plan gratuito) y conéctala al proyecto. Vercel agregará `DATABASE_URL` automáticamente.
   - En **Settings → Environment Variables**, añade opcionalmente:
     - `ADMIN_PIN` = `1962` *(o la clave que prefieras)*
     - `ADMIN_SECRET` = una frase secreta larga
     - `NEXT_PUBLIC_SITE_URL` = la URL final asignada por Vercel
   - Entra a **Deployments** y pulsa **Redeploy**.

En la primera carga, la aplicación crea automáticamente las tablas `chapters`, `visits` y `settings` y carga las **14 entregas completas del Libro 1 (*Baudilio*)** —con la Entrega 1 publicada y las Entregas 2 a 14 en estado *Próximamente*.

---

## Acceso al Panel Administrativo y Analítica

- **URL directa:** `https://tu-sitio.vercel.app/admin`
- **Accesos discretos desde la lectura:** 5 toques rápidos en el título *La libreta de Baudilio*, atajo `Ctrl + Shift + A`, o enlace *Acceso editorial* en el pie de página.
- **PIN inicial:** `1962` (cambiable dentro de la pestaña *Negocio y Ajustes*).

### Qué mide `/admin`
- Visitantes totales y lectores únicos.
- Procedencia exacta y grupos de WhatsApp mediante parámetros UTM (`primos`, `familia`, `amigos`, `estado`, etc.).
- Ciudad y país (detección nativa en Vercel).
- Dispositivo, sistema operativo y navegador.
- Tiempo real de lectura activa, porcentaje de scroll y tasa de lectura completada (≥ 85 %).
- Clics en compartir por WhatsApp, responder al autor y Editorial Arjé.
- Exportación a CSV y botón **«Excluir mis visitas»** para no contar tus propias pruebas.
