# La libreta de Baudilio (v4 · Narración con Voz Masculina Latinoamericana)

Aplicación web editorial completa en **Next.js 14 (App Router) + Tailwind CSS + Recharts + Neon PostgreSQL** para publicar *La libreta de Baudilio* de **Moris Polanco**, ahora con **narración de voz masculina latinoamericana** integrada en cada entrega publicada.

## Novedades de la versión v4
- **Reproductor de voz masculina latinoamericana (`src/components/AudioNarrator.tsx`):**
  - Selecciona automáticamente voces en español latinoamericano (`es-419`, `es-GT`, `es-MX`, `es-CO`, `es-AR`, `es-US`, etc.) priorizando perfiles masculinos y permite cambiar de voz, pausar/continuar, detener, reiniciar y ajustar la velocidad (`0.9x`, `1.0x`, `1.1x`).
  - Soporta también una URL de audio de estudio opcional por entrega (`audio_url`) en el Gestor de Entregas (`/admin`), reproduciéndola en un reproductor de audio nativo si la configuras.
  - Configura el estilo de voz y velocidad base desde **Negocio, GA4 y Respaldo** en `/admin`.
