import type { Point3, SceneObject } from "./venueData";
export type Camera = { angle: number; pitch: number; scale: number; x: number; z: number };
export function project(camera: Camera, [x, y, z]: Point3) {
  const cos = Math.cos(camera.angle), sin = Math.sin(camera.angle);
  const ahead = -(x - camera.x) * sin + (z - camera.z) * cos;
  return {
    x: ((x-camera.x) * cos + (z-camera.z) * sin) * camera.scale,
    y: (ahead * Math.sin(camera.pitch) - y * Math.cos(camera.pitch)) * camera.scale,
    depth: ahead * Math.cos(camera.pitch) + y * Math.sin(camera.pitch),
  };
}
export function metricFootprint(object: SceneObject, elevation: number): Point3[] {
  const { center, width, depth, radius, yaw } = object;
  const vertices = radius
    ? Array.from({ length: 16 }, (_, i) => [radius * Math.cos(i * Math.PI / 8), radius * Math.sin(i * Math.PI / 8)])
    : [[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]];
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return vertices.map(([x,z]) => [center[0] + x*cos + z*sin, elevation, center[2] - x*sin + z*cos]);
}
