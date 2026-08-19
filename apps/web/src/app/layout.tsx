import type { Metadata, Viewport } from 'next';
import { Big_Shoulders, JetBrains_Mono, Sora } from 'next/font/google';
import './globals.css';

const bigShoulders = Big_Shoulders({
  variable: '--font-big-shoulders',
  subsets: ['latin'],
  weight: ['500', '700', '900'],
});

const sora = Sora({
  variable: '--font-sora',
  subsets: ['latin'],
  weight: ['400', '600'],
});

const jetbrains = JetBrains_Mono({
  variable: '--font-jetbrains',
  subsets: ['latin'],
  weight: ['400', '700'],
});

export const metadata: Metadata = {
  title: 'Fodinha',
  description: 'Jogo de cartas em tempo real. Chute suas vazas e não erre.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Fodinha', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#0e1512',
  // A mesa ocupa a tela toda; zoom acidental atrapalha no meio da vaza.
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body
        className={`${bigShoulders.variable} ${sora.variable} ${jetbrains.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
