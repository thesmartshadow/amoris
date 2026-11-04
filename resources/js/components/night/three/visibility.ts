// Round 4: hiding a group that holds lights changes the scene's light count, and three.js
// then rebuilds EVERY lit program (measured: 7 programs, a 200 ms frame on the desktop GPU
// at the pour, 370 ms mid-scroll on a 4× CPU phone profile when the plinths appeared).
// Lights stay visible (at intensity 0 when their group is "hidden"); everything else hides.
import type { Light, Object3D } from 'three';

function holdsLight(o: Object3D): boolean {
    let found = false;
    o.traverse((c) => {
        found ||= (c as Light).isLight === true;
    });

    return found;
}

/** `root.visible = visible`, except that lights (and the groups holding them) stay in */
export function setVisibleKeepLights(root: Object3D, visible: boolean): void {
    root.visible = true;
    for (const child of root.children) {
        if ((child as Light).isLight) {
            continue;
        }
        if (holdsLight(child)) {
            setVisibleKeepLights(child, visible);
        } else {
            child.visible = visible;
        }
    }
}
