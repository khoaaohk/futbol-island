// Node (tests, the bake) and the server build: the old strip's text, at once. The client build takes oldStrip.web.ts instead (next.config.mjs).
import {oldStripText} from './oldStripText';
export const OLD_STRIP:{make:typeof oldStripText|null}={make:oldStripText};
