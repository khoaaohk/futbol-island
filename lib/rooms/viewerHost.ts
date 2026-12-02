import type {WebGLRenderer} from 'three';
/** Rooms R5: which renderer an in-room 3D viewer (the gashapon toy viewer) draws on while an in-page room is the view
 *  (lib/rooms/hostedViewerRenderer.ts). Dependency-free so the viewer's caller does not pull three / the look statically.
 *  Set by the hosted room UI while it is mounted (ArcadeHosted); null = viewers make their own renderer, as before. */
let host:WebGLRenderer|null=null;
export function setViewerHost(r:WebGLRenderer|null){host=r;}
export function viewerHost():WebGLRenderer|null{return host;}
