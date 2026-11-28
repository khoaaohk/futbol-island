import FormLab from '@/components/FormLab';
import {guardLabRoute} from '@/lib/dev/labRoutes';
export const metadata={title:'Bean form review · Futbol Island',robots:{index:false,follow:false}};
export default function FormLabPage(){guardLabRoute();return <FormLab/>;}
