// Studio lighting generated in-scene (no downloaded HDRs): a dark room with a
// soft top box, two tall strip lights for the glass edges, a warm foil fill and a
// neutral back wall; the room itself is the navy field.
import {
    BackSide,
    BoxGeometry,
    Mesh,
    MeshBasicMaterial,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
} from 'three';
import type { Texture, WebGLRenderer } from 'three';
import { tokenColor } from './materials';

/** `generator`: a caller's PMREM generator whose programs are already compiled (P08: the night
 *  scene shares one; it is not disposed here) */
export function createStudioEnvironment(
    renderer: WebGLRenderer,
    generator: PMREMGenerator | null = null,
): Texture {
    const scene = new Scene();
    const room = new Mesh(
        new BoxGeometry(20, 20, 20),
        new MeshBasicMaterial({
            color: tokenColor('--navy-950').multiplyScalar(0.6),
            side: BackSide,
        }),
    );
    scene.add(room);

    const light = (
        token: string,
        intensity: number,
        w: number,
        h: number,
        position: [number, number, number],
        lookAt: [number, number, number] = [0, 0, 0],
    ) => {
        const mesh = new Mesh(
            new PlaneGeometry(w, h),
            new MeshBasicMaterial({
                color: tokenColor(token).multiplyScalar(intensity),
            }),
        );
        mesh.position.set(...position);
        mesh.lookAt(...lookAt);
        scene.add(mesh);
    };

    light('--ivory-50', 3.2, 9, 4, [0, 9, 1]); // top soft box
    // tall strips slightly behind the bottle: the rounded edges catch them, a face turned
    // ¾ to the camera does not (in front they washed the whole face grey)
    light('--ivory-50', 4.5, 0.9, 12, [-6, 1, -2]); // left glass edge
    light('--ivory-50', 3.2, 0.7, 12, [6, 1, -2.5]); // right glass edge
    light('--foil-300', 2.2, 6, 3, [3, -3, 6]); // warm fill for the gold
    // a narrow, hot warm strip above and in front: polished gold needs something bright to mirror
    light('--foil-300', 9, 4, 0.5, [0, 5, 6]);
    light('--ivory-50', 7, 0.35, 3, [-2.5, 3.5, 5]);
    light('--ivory-100', 1.6, 3, 2, [2.5, 1.5, 9]); // small front kick: a highlight on the collar, not a wash on the glass
    light('--sand-300', 0.8, 8, 8, [0, 0, -8]); // neutral back wall (no gender colour: it would tint the wrong bottle)

    const pmrem = generator ?? new PMREMGenerator(renderer);
    const env = pmrem.fromScene(scene, 0.035).texture;
    if (!generator) {
        pmrem.dispose();
    }
    scene.traverse((o) => {
        if (o instanceof Mesh) {
            o.geometry.dispose();
            (o.material as MeshBasicMaterial).dispose();
        }
    });

    return env;
}
