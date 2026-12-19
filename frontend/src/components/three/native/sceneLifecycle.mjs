import { PerspectiveCamera, Vector3 } from "three";

// These objects are owned by the WebGL renderer, not React state.
// Call only after commit, in a Three frame, or from an input event.
export function finishInstanceMatrices(mesh) {
    if (!mesh) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
}
export function setPanelVisibility(group, visible) {
    group.visible = visible;
}
export function frameOverview(controls, camera, target, top, width, depth, height, fov, aspect, overviewFit) {
    const direction = new Vector3(...(top ? [0, 1, .0001] : [.61, .74, .70])).normalize();
    const fit = overviewFit(width, depth, height, fov, aspect, [direction.x, direction.y, direction.z]);
    controls.target.set(...target);
    camera.position.copy(controls.target).addScaledVector(direction, fit);
    const overview = controls.object;
    if (overview instanceof PerspectiveCamera && overview.far < fit + Math.max(width, depth)) {
        overview.far = fit + Math.max(width, depth) * 2;
        overview.updateProjectionMatrix();
    }
    controls.maxDistance = fit;
    controls.update();
}
export function clampOverview(controls, camera, offset, width, depth, height, fov, aspect, overviewFit) {
    const v = offset.subVectors(camera.position, controls.target);
    const fit = overviewFit(width, depth, height, fov, aspect, [v.x, v.y, v.z]);
    controls.maxDistance = fit;
    if (v.length() > fit) {
        camera.position.copy(controls.target).add(v.setLength(fit));
        camera.lookAt(controls.target);
    }
}
