import type { Object3D, Vector3 } from 'three';

// Board-local metres. Use the same swept tips for the mesh, the duck dive and
// the camera looking through the barrel. The two rail fins are shorter.
export const FINS = [[0, -.84, .23], [-.16, -.64, .17], [.16, -.64, .17]] as const;
export const FIN_ROOT = -.025, FIN_SWEEP = .13;

/** The rider mount is local to the ride. duckWorld applies the dive origin once. */
export function finTip(out: Vector3, mount: Object3D, i: number) {
  const fin = FINS[i];
  return out.set(fin[0], FIN_ROOT - fin[2], fin[1] - FIN_SWEEP)
    .applyQuaternion(mount.quaternion).add(mount.position);
}
