import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/geist'; import '@fontsource-variable/jetbrains-mono'; import './globals.css'; import './views.css';
import { DataProvider } from '@/components/data';
import { Shell } from '@/components/shell';
import { APP, TAGLINE } from '@/lib/config';
export const metadata: Metadata = { title: { default: `${APP}: crypto exchange intelligence`, template: `%s, ${APP}` }, description: `${TAGLINE} Public-source monitoring of exchange security incidents, outages, reserves and regulation.`, alternates: { types: { 'application/rss+xml': '/feed.xml' } } };
export const viewport: Viewport = { themeColor: '#060708' };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth"><head><script dangerouslySetInnerHTML={{ __html: "try{if(JSON.parse(localStorage.getItem('ut-settings')||'{}').theme==='light')document.documentElement.dataset.theme='light'}catch(e){}" }} /></head><body><DataProvider><Shell>{children}</Shell></DataProvider></body></html>; }
