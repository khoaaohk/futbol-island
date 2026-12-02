import type {WebGLRenderer,WebGLRendererParameters} from 'three';
/** Arcade games in-page (lib/arcade/gameHost.ts): which renderer a 3D arcade game's stage uses. Dependency-free (no three at runtime)
 *  so lib/arcade/arcadeStage.ts can ask it before making its own renderer. Set by the in-page game layer (components/arcade/
 *  GameLayer.tsx) only while a hosted 3D game mounts; null (always on the /arcade page) = the stage makes its own WebGLRenderer. */
export type GameRendererFactory=(params:WebGLRendererParameters)=>WebGLRenderer;
let host:GameRendererFactory|null=null;
export function setGameRendererHost(f:GameRendererFactory|null){host=f;}
export function gameRendererHost():GameRendererFactory|null{return host;}
