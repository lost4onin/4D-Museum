import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { Grenze_Gotisch, Inter } from 'next/font/google';
import '../styles/tokens.css';
import './globals.css';
import { SITE_URL } from '@/lib/site';
import { AchievementsRoot } from '@/ui/achievements/AchievementsRoot';

const grenze = Grenze_Gotisch({
  variable: '--font-grenze',
  subsets: ['latin'],
  weight: ['500', '700'],
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Musée 2046, Nuit de l'Info 2026",
  description: "Le musée des réussites de l'Humanité, de 2006 à 2046.",
};

const fontVars = {
  '--font-display': "'Highcrest', var(--font-grenze), serif",
  '--font-body': 'var(--font-inter), system-ui, sans-serif',
  '--font-mono': 'var(--font-inter), system-ui, sans-serif',
} as CSSProperties;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr" className={`${grenze.variable} ${inter.variable}`} style={fontVars}>
      <body>
        {children}
        <AchievementsRoot />
      </body>
    </html>
  );
}
