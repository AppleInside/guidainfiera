import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import '@/index.css';

export const metadata: Metadata = {
  title: 'Guida ai Vignaioli in Fiera',
  description: 'Trova rapidamente i banchi FIVI 2026 cercando per vino, vignaiolo o regione. Consulta padiglione, corsia, stand e vini censiti.',
  robots: { index: true, follow: true },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/favicon-guidainfiera.png?v=2', sizes: '32x32', type: 'image/png' }],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, statusBarStyle: 'black', title: 'Guida ai Vignaioli' },
  openGraph: {
    title: 'Guida ai Vignaioli in Fiera',
    description: 'Trova rapidamente i banchi FIVI 2026 cercando per vino, vignaiolo o regione.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Guida ai Vignaioli in Fiera',
    description: 'Trova rapidamente i banchi FIVI 2026 cercando per vino, vignaiolo o regione.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#181719',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
