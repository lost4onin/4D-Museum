import { ImageResponse } from 'next/og';
import { BRAND } from '@/content/brand';

export const alt = 'Musée des Réussites de l’Humanité, 2006 → 2046, Nuit de l’Info 2026';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const NAVY = '#0B1433';
const GOLD = '#FFA51F';
const ICE = '#9ED8EE';
const QUARTZ = '#F4F2EE';

/** The link preview: the landing's double gold frame on navy, the title, and the span of years. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: `linear-gradient(180deg, ${NAVY} 0%, #14224F 70%, #1E3366 100%)`,
          padding: 28,
        }}
      >
        <div style={{ flex: 1, display: 'flex', border: `2px solid ${GOLD}`, padding: 8 }}>
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              border: `1px solid rgba(255,165,31,.55)`,
              padding: '48px 64px',
              color: QUARTZ,
            }}
          >
            <div style={{ display: 'flex', fontSize: 24, letterSpacing: 4, color: ICE }}>
              NUIT DE L’INFO 2026 / {BRAND.teamName.toUpperCase()}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>Musée des Réussites</div>
              <div style={{ display: 'flex', fontSize: 76, fontWeight: 700, lineHeight: 1.05, paddingLeft: 80 }}>
                de l’Humanité
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', fontSize: 30, color: QUARTZ, opacity: 0.85 }}>
                « Nous revenons de 2046. Nos souvenirs s’effacent : visitez vite. »
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 24 }}>
              <span style={{ fontSize: 96, fontWeight: 700, color: GOLD }}>2006</span>
              <span style={{ fontSize: 64, color: ICE }}>→ 2046</span>
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
