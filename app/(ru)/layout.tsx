import type { Metadata, Viewport } from 'next';
import { SiteShell, shellMetadata } from '@/components/SiteShell';
import '../globals.css';

export const metadata: Metadata = shellMetadata('ru');
export const viewport: Viewport = { themeColor: '#0D9488' };

export default function RussianLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell locale="ru">{children}</SiteShell>;
}
