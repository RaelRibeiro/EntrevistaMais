import type { Metadata, Viewport } from 'next';
import { AuthProvider } from '@/context/AuthContext';
import { RegistroPwa } from '@/components/RegistroPwa';
import './globals.css';

export const metadata: Metadata = {
  title: "EntrevistaMais — Interview scheduling for recruiters",
  description:
    "Automatically schedule interviews and keep candidates, jobs, résumés, interview guides, and decisions together on Android and the web.",
  applicationName: 'EntrevistaMais',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icone-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icone-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: 'EntrevistaMais',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1f6feb',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <RegistroPwa />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
