import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cleanora · Turnos del Piso',
    short_name: 'Cleanora',
    description:
      'Rotación semanal de limpieza, lista de artículos faltantes y pruebas fotográficas con cámara en vivo.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F5FBF9',
    theme_color: '#0F766E',
    lang: 'es',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
