import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import type { Locale } from '@/lib/i18n';

/** The picture a link gets in Telegram, Viber and Facebook: 1200×630, our teal, the page's
 *  own title and, for services, the real «від N ₴». */
export const OG_SIZE = { width: 1200, height: 630 };
// Satori has no bold Cyrillic of its own; a server font gives the headline its weight.
const BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';

const COPY = {
  uk: { title: 'Курсові, дипломні та інші роботи від перевірених експертів', foot: 'Ціну пропонують експерти · гроші під захистом до приймання роботи' },
  ru: { title: 'Курсовые, дипломные и другие работы от проверенных экспертов', foot: 'Цену предлагают эксперты · деньги под защитой до приёмки работы' },
};

export async function ogImage({ locale, title, price, kicker }: { locale: Locale; title?: string; price?: string; kicker?: string }) {
  const bold = await readFile(BOLD).catch(() => null);
  const text = title || COPY[locale].title;
  return new ImageResponse(
    (
      <div style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        width: '100%', height: '100%', padding: '68px 76px', fontFamily: 'Brand',
        background: 'linear-gradient(135deg, #134E4A 0%, #0F172A 100%)', color: 'white',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <svg width="64" height="64" viewBox="0 0 48 48">
              <path d="M12 2h21l13 13v21a10 10 0 0 1-10 10H12A10 10 0 0 1 2 36V12A10 10 0 0 1 12 2z" fill="#14B8A6" />
              <path d="M33 2v7a6 6 0 0 0 6 6h7z" fill="#CCFBF1" />
              <path d="M14 15v16.5a2.5 2.5 0 0 0 2.5 2.5h15a2.5 2.5 0 0 0 2.5-2.5V21M24 15v18" stroke="#fff" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
            <span style={{ marginLeft: '18px', fontSize: '34px', fontWeight: 800 }}>Шпаргалочка</span>
          </div>
          {kicker ? <span style={{ fontSize: '24px', color: '#99F6E4' }}>{kicker}</span> : <span />}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: text.length > 60 ? '52px' : '62px', fontWeight: 800, lineHeight: 1.15, maxWidth: '1040px' }}>{text}</div>
          {price ? (
            <div style={{ display: 'flex', marginTop: '30px' }}>
              <span style={{ display: 'flex', fontSize: '40px', fontWeight: 800, color: '#134E4A', background: '#FBBF24', borderRadius: '18px', padding: '10px 26px' }}>{price}</span>
            </div>
          ) : null}
          <div style={{ display: 'flex', marginTop: '28px', fontSize: '24px', color: '#99F6E4' }}>{COPY[locale].foot}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, ...(bold ? { fonts: [{ name: 'Brand', data: bold, weight: 800 as const, style: 'normal' as const }] } : {}) },
  );
}
