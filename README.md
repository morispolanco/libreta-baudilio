# La libreta de Baudilio (Edición Completa para Vercel + Neon)

Aplicación web editorial completa en **Next.js 14 (App Router) + Tailwind CSS + Recharts + Neon PostgreSQL**, alineada al 100 % con la especificación completa de **La libreta de Baudilio**:

- **Lector editorial mobile-first (`/` y `/entrega/[num]`):** Temas Papel/Sepia/Noche, tipografía Lora + Inter, barra de progreso superior, ajuste `A- / A+`, vista «La Serie (9 libros)» y metadatos Open Graph dinámicos para WhatsApp.
- **Las 14 entregas completas del Libro 1 (*Baudilio*) precargadas:** Entrega 1 publicada por defecto; Entregas 2 a 14 en estado *Próximamente*, listas para abrir cada martes a las 8:00 a.m. en un clic.
- **«La libreta abierta» interactiva:** Reacciones reales persistidas en PostgreSQL (*Me llegó*, *Buen consejo*, *Esperando el martes*), caja de comentarios en la web y botón directo para responder al autor por WhatsApp.
- **Tarjeta de suscripción / recordatorio semanal:** Permite a los lectores dejar su correo o WhatsApp (guardados en PostgreSQL) o unirse a tu grupo/canal de avisos.
- **Panel administrativo y de analítica real (`/admin`):**
  1. **Analítica con Recharts:** 8 tarjetas KPI, gráfica diaria (resaltando los martes), procedencia/grupos UTM, gráfica circular de dispositivos, ciudades/países automáticos de Vercel, rendimiento por entrega, últimas 50 sesiones, exportación CSV, exclusión de visitas propias y botones **Cargar / Limpiar datos de prueba**.
  2. **Entregas y Comunidad:** CMS completo para publicar/editar/crear entregas del Libro 2+, moderación de comentarios (aprobar/ocultar/borrar) y lista/CSV de suscriptores.
  3. **Generador de Enlaces y Mensajes WhatsApp UTM:** Enlaces rastreados por grupo (`primos`, `familia`, `amigos`, `estado`, etc.).
  4. **Negocio, GA4 y Respaldo JSON:** Pasarela externa (Payhip / KDP), aviso promocional temporal, ID opcional de Google Analytics 4 (`G-...`) para doble medición, cambio de PIN y exportar/importar respaldo JSON.

---

## Despliegue rápido (GitHub → Vercel → Neon)

1. Crea un repositorio vacío en [github.com/new](https://github.com/new) y sube el contenido de este ZIP (puedes ejecutar `.\subir-a-github.ps1 -RepoUrl "https://github.com/TU_USUARIO/la-libreta-de-baudilio.git"` en PowerShell o arrastrar los archivos a GitHub).
2. Importa el repositorio en [vercel.com/new](https://vercel.com/new) y haz clic en **Deploy**.
3. En tu proyecto de Vercel entra a **Storage → Create Database → Neon (Serverless Postgres)** (gratis) para vincular `DATABASE_URL` y luego pulsa **Deployments → Redeploy**.
4. Entra a `https://tu-sitio.vercel.app/admin` con el PIN inicial **`1962`** (o toca 5 veces el título *La libreta de Baudilio* / pulsa `Ctrl + Shift + A`).
