import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { Grenze_Gotisch, Inter } from 'next/font/google';
import '../styles/tokens.css';
import './globals.css';
import { AchievementsRoot } from '@/ui/achievements/AchievementsRoot';
import { EasterRoot } from '@/ui/easter/EasterRoot';
import { Suspense } from 'react';
import { TelemetryRoot } from '@/lib/telemetry/TelemetryRoot';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { briefingText } from '@/lib/seo/briefing';
import { HOME_DESCRIPTION, HOME_TITLE, TITLE_TEMPLATE } from '@/lib/seo/pages';
import { JsonLd } from '@/lib/seo/JsonLdScript';
import { websiteLd } from '@/lib/seo/jsonld';

const grenze = Grenze_Gotisch({
  variable: '--font-grenze',
  subsets: ['latin'],
  weight: ['500', '700'],
  display: 'swap',
  // The fallback is resized to Grenze's metrics, so the title doesn't jump when the font arrives.
  adjustFontFallback: true,
  fallback: ['Georgia', 'serif'],
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  adjustFontFallback: true,
  fallback: ['system-ui', 'Arial', 'sans-serif'],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: HOME_TITLE, template: TITLE_TEMPLATE },
  description: HOME_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: '/', types: { 'text/markdown': '/llms.txt' } },
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'fr_FR', url: '/', title: HOME_TITLE, description: HOME_DESCRIPTION },
  twitter: { card: 'summary_large_image', title: HOME_TITLE, description: HOME_DESCRIPTION },
};

/** Facts for AI agents that fetch the page (amendment 14): hidden, not in the accessibility tree, same facts as the site and /llms.txt. */
function AiBriefing() {
  const { fr, en } = briefingText(SITE_URL);
  return (
    <div hidden id="pour-les-ia">
      <p lang="fr">{fr.join(' ')}</p>
      <p lang="en">{en.join(' ')}</p>
    </div>
  );
}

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
        <EasterRoot />
        <AiBriefing />
        <JsonLd data={websiteLd(SITE_URL)} />
        <Suspense fallback={null}>
          <TelemetryRoot />
        </Suspense>
      </body>
    </html>
  );
}
