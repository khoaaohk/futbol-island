import {createRoot} from 'react-dom/client';
import SurfRide from '@/components/surf/SurfRide';
createRoot(document.getElementById('app')!).render(<SurfRide onDone={()=>undefined}/>);
