// Lab only (?debug=1): brackets each rendered canvas frame (first and last useFrame) for the
// phone HUD. Rendered inside the night canvas through configureNight({ lab: { Probe } }).
import { useFrame, useThree } from '@react-three/fiber';
import { monitor } from './monitor';

export function PerfProbe() {
    const gl = useThree((s) => s.gl);
    useFrame(() => monitor.frameStart(), -1000);
    useFrame(() => {
        monitor.dpr = gl.getPixelRatio();
        monitor.frameEnd();
    }, 1000);

    return null;
}
