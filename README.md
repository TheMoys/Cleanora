# Cleanora

PWA móvil-first (iOS y Android) para gestionar turnos rotativos de limpieza del piso, lista compartida de artículos faltantes y verificación fotográfica **exclusivamente con cámara en vivo** (galería bloqueada).

## Características principales

- **Rotación semanal automática**: reparte los espacios comunes entre los compañeros activos cada semana según el día de rotación configurado, mostrando la semana actual y la siguiente.
- **Cámara en vivo obligatoria (sin galería)**:
  - Sin `<input type="file">` en toda la aplicación.
  - Captura directa desde `navigator.mediaDevices.getUserMedia` en un visor en tiempo real (`<video playsInline muted autoPlay>` + `<canvas>`).
  - Token efímero de servidor (`POST /api/camera-challenge`, válido 90 s, de un solo uso) y sello de fecha/hora en servidor al confirmar la limpieza.
- **Artículos de limpieza faltantes**: añadir productos con categoría y urgencia, chips rápidos de 1 toque, marcar como comprado y volver a pedir.
- **Historial de pruebas**: galería cronológica filtrable por espacio con fecha, autor y nota opcional.
- **Acceso rápido del piso**: selector de compañero + PIN compartido del piso (PIN inicial por defecto: `1234`).

---

## Ejecutar en local (modo demo inmediato)

No necesitas configurar base de datos externa para probarla en tu equipo: si no hay credenciales de Supabase, usa almacenamiento local automático en `.data/`.

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) y entra con cualquier compañero usando el PIN inicial **`1234`** (puedes cambiarlo desde la pestaña **Piso**).

> **Nota sobre iOS y Android**: los navegadores móviles solo permiten abrir la cámara (`getUserMedia`) desde **HTTPS** o `localhost`. Para usarla desde los móviles del piso, despliégala en Vercel (o similar con HTTPS gratuito).

---

## Conectar Supabase (producción)

1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. Abre el **SQL Editor** de Supabase y ejecuta el contenido de [`supabase/schema.sql`](./supabase/schema.sql). Esto crea las tablas y el bucket público `cleaning-proofs`.
3. Copia `.env.example` a `.env.local` (o configura las variables en Vercel):

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
SESSION_SECRET=una-cadena-larga-y-aleatoria
```

Al arrancar por primera vez contra Supabase, la app crea el piso inicial de ejemplo con PIN `1234`, que puedes personalizar directamente desde la pestaña **Piso**.

---

## Desplegar e instalar en iPhone y Android

1. Sube el proyecto a GitHub y despliégalo en **Vercel** añadiendo las variables de entorno anteriores.
2. Abre la URL HTTPS resultante en el móvil:
   - **iOS (Safari)**: pulsa **Compartir** → **Añadir a pantalla de inicio**.
   - **Android (Chrome)**: pulsa el menú **(⋮)** → **Instalar aplicación**.

---

## Scripts disponibles

- `npm run dev` — Servidor de desarrollo
- `npm run build` — Compilación de producción
- `npm run start` — Servidor de producción
- `node --experimental-strip-types --test src/lib/rotation.test.ts` — Pruebas unitarias de rotación semanal
