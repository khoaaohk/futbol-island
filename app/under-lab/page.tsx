import {guardLabRoute} from '@/lib/dev/labRoutes';
import UnderLab from './UnderLab';
/** The new sea floor round Ball Crate Reef, full screen (lib/under/page.ts). A lab page like the others: dev server only, 404 in production builds. */
export const metadata={title:'Under the sea · Futbol Island',robots:{index:false,follow:false}};
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#1aa9c9'};
export default function UnderLabPage(){guardLabRoute();return <UnderLab/>;}
