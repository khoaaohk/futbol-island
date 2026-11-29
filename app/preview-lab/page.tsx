import {guardLabRoute} from '@/lib/dev/labRoutes';
import PreviewLab from './PreviewLab';
export const metadata={title:'3D previews · Preview lab',robots:{index:false,follow:false}};
/** Dev lab for the small 3D preview views (character preview hosts, shop / backpack / costume pictures): app/preview-lab/PreviewLab.tsx. */
export default function Page(){guardLabRoute();return <PreviewLab/>;}
