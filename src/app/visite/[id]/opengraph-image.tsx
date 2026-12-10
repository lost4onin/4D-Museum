import { ImageResponse } from 'next/og';
import { EXHIBITS } from '@/content/exhibits';
import { yearText } from '@/lib/seo/catalogue';

export const alt = 'Une œuvre du Musée 2046';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function generateStaticParams() {
  return EXHIBITS.map((e) => ({ id: e.id }));
}

const NAVY = '#0B1433';
const GOLD = '#C9A24B';
const ICE = '#9ED8EE';

/** One work's social card: royal navy, gold frame, the year, the title and the museum's name. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = EXHIBITS.find((x) => x.id === id);
  const title = e?.title ?? 'Musée 2046';
  const year = e ? yearText(e) : '2006 → 2046';
  let kicker = 'MUSÉE';
  if (e) kicker = e.future ? 'SOUVENIR DU FUTUR' : (e.domain ?? 'ŒUVRE').toUpperCase();
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: NAVY, padding: 36 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '100%',
            height: '100%',
            border: `3px solid ${GOLD}`,
            padding: '48px 64px',
          }}
        >
          <div style={{ display: 'flex', color: ICE, fontSize: 30, letterSpacing: 4 }}>{kicker}</div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', color: GOLD, fontSize: 120, fontWeight: 700, lineHeight: 1 }}>{year}</div>
            <div style={{ display: 'flex', color: '#F4F2EE', fontSize: title.length > 40 ? 56 : 68, lineHeight: 1.1, marginTop: 24 }}>{title}</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: ICE, fontSize: 28 }}>
            <span>Musée 2046</span>
            <span>Nuit de l’Info 2026</span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
