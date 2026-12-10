import type { ReactNode } from 'react';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

/** Header, main landmark and footer around a standalone page. */
export function PageShell({
  tone = 'light',
  mainClassName = 'visite__main',
  children,
}: Readonly<{ tone?: 'light' | 'dark'; mainClassName?: string; children: ReactNode }>) {
  return (
    <div className={tone === 'dark' ? 'site site--dark' : 'site visite'}>
      <SiteHeader tone={tone} />
      <main id="contenu" className={mainClassName}>
        {children}
      </main>
      <SiteFooter tone={tone} />
    </div>
  );
}
