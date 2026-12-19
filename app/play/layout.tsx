import type {Viewport} from 'next';
import HtmlShell from '@/components/site/HtmlShell';
/** MOBILE-FIX-1 C (audit 5: the page pinch-zoomed from the HUD and stayed zoomed): the GAME route only caps the zoom (the reading pages keep
 *  app/layout.tsx's zoomable viewport: readers must be able to zoom articles). Town also installs the game guard (touch-action, gestures). */
export const viewport:Viewport={width:'device-width',initialScale:1,maximumScale:1,userScalable:false,viewportFit:'cover'};
/** The English document shell (<html lang="en">, components/site/HtmlShell.tsx; app/layout.tsx is a pass-through since Nov 15 2026). */
export default function Layout({children}:{children:React.ReactNode}){return <HtmlShell lang="en">{children}</HtmlShell>;}
