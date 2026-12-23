/** Sound hooks of the surf ride: names and moments only, no files, no audio yet. rideSim's onEvent calls them with a strength 0..1. */
import type {RideEvent} from './rideSim';
export const RIDE_SOUNDS:Record<RideEvent,string>={
 wavePass:'a small wave rolls under the board: soft slosh',paddle:'first stroke: splash; repeat softly while state.paddling > 0.5',
 early:'let go or paddled too soon: small questioning note',missed:'the wave went by: falling slosh, no buzzer',
 catch:'the wave takes the board: whoosh, the roar swells',stand:'on your feet: bright note, higher for a perfect one',
 carve:'hard turn: one slicing "shhh", loudness = strength',snap:'off the top: crisp slap and falling drops',pump:'a push of speed: short rising whoosh',
 lipNear:'the lip is over your head: low rush from the wave side',tunnelIn:'hush: roar down and low-pass to 500 Hz in 0.3 s, drips, one held note',
 foamNear:'the foam is at your back: growl from behind',tunnelOut:'everything opens in 0.15 s, friends cheer; strength = how long you were in',
 fall:'big soft splash, then under-water gurgle',cover:'full gurgle, all else muted',surface:'pop and a snort',sit:'calm sea, music bed returns',kickout:'over the back: light slosh, one happy note',
};
/** Continuous values to read every frame: speed (state.v), state.tube, state.carve, state.foamNear, state.stage. */
export const RIDE_SOUND_LEVELS=['v','tube','carve','foamNear','stage'] as const;
