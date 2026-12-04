/**
 * Arcade games in-page, the per-visit memory (Dec 4 2026, _recovery-nov20/ARCADE-INPAGE2-DEC4.md): the OFFSCREEN canvases a 2D game's view
 * makes (sprite atlases, sprite tiles) belong to that game alone. On a closed in-page game WebKit kept them (with the dead game tree) until
 * a later full GC, up to ~12 dead games measured. A view makes them with gameCanvas(); while an in-page game is up (GameLayer opens a
 * scope) they are recorded and, when it closes, shrunk to 1x1 so their pixel buffers go at once. On the /arcade page no scope is open:
 * gameCanvas() is plain document.createElement('canvas').
 */
let scope:Set<HTMLCanvasElement>|null=null;
export function gameCanvas():HTMLCanvasElement{const c=document.createElement('canvas');scope?.add(c);return c;}
/** Open the scope for the game being mounted; the returned function closes it and frees the detached canvases it recorded (count). */
export function openGameCanvasScope():()=>number{
 const s=new Set<HTMLCanvasElement>();scope=s;
 return ()=>{if(scope===s)scope=null;let n=0;for(const c of s){if(!c.isConnected&&(c.width>1||c.height>1)){c.width=1;c.height=1;n++;}}s.clear();return n;};
}
