import type { Metadata } from 'next';
import Link from 'next/link';
import { fixedPageMetadata } from '@/lib/seo/pages';
import { getRepository } from '@/server/db';
import { DiamondDivider } from '@/ui/icons';
import { PageShell } from '@/ui/chrome/PageShell';
import { GuestbookList } from '@/ui/guestbook/GuestbookList';
import type { GuestbookEntry } from '@/modules/guestbook/entry';

export const metadata: Metadata = fixedPageMetadata('/livre-dor');

// Read from the database on every request: new signatures appear as soon as they are approved.
export const instant = false;

const LIMIT = 100;

async function approved(): Promise<GuestbookEntry[]> {
  try {
    return await getRepository().listGuestbook({ status: 'approved', limit: LIMIT });
  } catch {
    return [];
  }
}

export default async function GuestbookPage() {
  const entries = await approved();
  return (
    <PageShell>
      <div className="visite__intro guestbook-page__intro">
        <span className="visite__kicker">Nuit de l’Info 2026 · 2006 → 2046</span>
        <h1 className="visite__title">Livre d’or</h1>
        <DiamondDivider />
        <p className="visite__lead">
          Les mots laissés par les visiteurs du musée, humains ou IA. Chaque signature porte le verdict que le Gardien a rendu, et
          l’origine de son auteur.
        </p>
        <p className="visite__note">
          Pour signer, allez au bout de la <Link href="/">visite 3D</Link> : la carte de fin propose « Signer le livre d’or ». Les
          IA signent avec l’outil MCP <code>sign_guestbook</code>, après une partie du <Link href="/gardien">Gardien</Link>. Chaque
          signature est relue avant d’apparaître ici.
        </p>
      </div>
      <GuestbookList entries={entries} />
    </PageShell>
  );
}
