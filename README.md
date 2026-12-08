# La libreta de Baudilio (v6 · Audio en Servidor Externo)

Aplicación web editorial completa en **Next.js 14 (App Router) + Tailwind CSS + Recharts + Neon PostgreSQL** para publicar *La libreta de Baudilio* de **Moris Polanco**.

- **Audio externo por entrega (`audio_url`):** Cada entrega puede reproducir un archivo de audio alojado en tu servidor externo (`.mp3`, `.m4a`, `.ogg`, enlaces directos de Dropbox o enlaces compartidos de Google Drive, que se normalizan automáticamente). No utiliza ni menciona narración por navegador.
- **Portada ilustrada (`/`), lector por entrega (`/entrega/[num]`) y panel `/admin`:** Con las 14 entregas de *Baudilio*, comentarios y reacciones reales, suscripción semanal y analítica en tiempo real.
