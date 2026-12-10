import { ImageResponse } from 'next/og';

import { readFile } from 'node:fs/promises';

export const runtime = 'nodejs';
// Satori has no bold Cyrillic of its own; a server font gives the headline its weight.
const BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
export const alt = 'Шпаргалочка — курсові, дипломні та інші роботи від перевірених експертів';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OgImage() {
  const bold = await readFile(BOLD).catch(() => null);
  return new ImageResponse(
    (
      <div style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        width: '100%', height: '100%', padding: '72px 80px', fontFamily: 'Brand',
        background: 'linear-gradient(135deg, #134E4A 0%, #0F172A 100%)', color: 'white',
      }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <svg width="64" height="64" viewBox="0 0 48 48">
            <path d="M12 2h21l13 13v21a10 10 0 0 1-10 10H12A10 10 0 0 1 2 36V12A10 10 0 0 1 12 2z" fill="#14B8A6" />
            <path d="M33 2v7a6 6 0 0 0 6 6h7z" fill="#CCFBF1" />
            <path d="M14 15v16.5a2.5 2.5 0 0 0 2.5 2.5h15a2.5 2.5 0 0 0 2.5-2.5V21M24 15v18" stroke="#fff" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
          <span style={{ marginLeft: '18px', fontSize: '34px', fontWeight: 800 }}>Шпаргалочка</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '62px', fontWeight: 800, lineHeight: 1.1, maxWidth: '980px' }}>
            Курсові, дипломні та інші роботи від перевірених експертів
          </div>
          <div style={{ marginTop: '22px', fontSize: '24px', color: '#99F6E4' }}>
            Оплата після приймання роботи · 10 днів гарантії · повернення коштів
          </div>
        </div>
      </div>
    ),
    { ...size, ...(bold ? { fonts: [{ name: 'Brand', data: bold, weight: 800 as const, style: 'normal' as const }] } : {}) }
  );
}
