// Studio-video-inspired finish. No real lights, meshes, or shadow maps added:
// wash belongs to the existing 4.50 m square wall fitting, not the ceiling lamps.
export function hallVideoFinishActive(reference, night, eye, top, search = '') {
    return reference === 'gilded-ceremony' && night && eye && !top &&
        new URLSearchParams(search).get('hall-video-receivers') !== '0';
}

function pillarReceiver(horizontal, side) {
    const face = horizontal ? 'z' : 'x';
    const cross = horizontal ? 'x' : 'z';
    const polarity = side > 0 ? '1.0' : '-1.0';
    const key = 'aasan-hall-pillar-receiver-v1-' + face + side;
    return Object.freeze({
        customProgramCacheKey: () => key,
        onBeforeCompile(shader) {
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vHallReceiverLocal;\nvarying float vHallReceiverY;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHallReceiverLocal=transformed;\nvHallReceiverY=(modelMatrix*vec4(transformed,1.0)).y;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vHallReceiverLocal;\nvarying float vHallReceiverY;')
                .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                    float hallBelowShade=4.50-vHallReceiverY;
                    float hallCone=smoothstep(.12,.44,hallBelowShade)*(1.0-smoothstep(.51,2.75,hallBelowShade));
                    float hallSpread=.048+.090*clamp(hallBelowShade,0.0,2.0);
                    float hallFade=1.0-smoothstep(hallSpread*.31,hallSpread,abs(vHallReceiverLocal.${cross}));
                    float hallFacing=smoothstep(.025,.071,${polarity}*vHallReceiverLocal.${face});
                    totalEmissiveRadiance+=vec3(.185,.104,.044)*hallCone*hallFade*hallFacing;`);
        },
    });
}

const mountedReceivers = Object.freeze([
    pillarReceiver(true, -1), pillarReceiver(true, 1),
    pillarReceiver(false, -1), pillarReceiver(false, 1),
]);
export const hallWallPracticalFinish = (horizontal, inward) =>
    mountedReceivers[(horizontal ? 0 : 2) + (inward > 0 ? 1 : 0)];

export const hallCarpetFinishKey = () => 'aasan-hall-carpet-perimeter-inlay-v1';

export function hallCarpetFinish(width, depth) {
    // Stable world-space border in the existing carpet, not an added plane
    // or a simulated light spot stuck to planning objects.
    return shader => {
        shader.uniforms.aasanHallCarpetSize = { value: [width, depth] };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vHallCarpetWorld;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHallCarpetWorld=(modelMatrix*vec4(transformed,1.0)).xz;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec2 aasanHallCarpetSize;\nvarying vec2 vHallCarpetWorld;')
            .replace('#include <map_fragment>', `#include <map_fragment>
                vec2 hallCarpetInset=min(vHallCarpetWorld,aasanHallCarpetSize-vHallCarpetWorld);
                float hallCarpetEdge=min(hallCarpetInset.x,hallCarpetInset.y);
                float hallCarpetAA=max(.012,fwidth(hallCarpetEdge)*.66);
                float hallBand=1.0-smoothstep(.112,.112+hallCarpetAA,abs(hallCarpetEdge-.68));
                float hallFillet=1.0-smoothstep(.015,.015+hallCarpetAA,abs(abs(hallCarpetEdge-.68)-.080));
                diffuseColor.rgb*=1.0-.23*hallBand;
                diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.106,.064),.54*hallFillet);`);
    };
}
