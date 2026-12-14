import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { SwRegister } from '@/components/SwRegister';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Cleanora · Limpieza del piso',
  description:
    'Turnos semanales de limpieza, artículos faltantes y verificación con cámara en vivo para iOS y Android.',
  applicationName: 'Cleanora',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Cleanora',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0F766E',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans selection:bg-[var(--brand-soft)] selection:text-[var(--brand-primary-hover)]">
        <SwRegister />
        {children}
      </body>
    </html>
  );
}
