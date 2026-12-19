/** Pure renderer adapter: a persisted 2D polyline is the only source for these visual segments. */
export function splitRoutedWalkway(path) {
  if (path.type !== "path" || path.kind !== "aisle" || !Array.isArray(path.points) || path.points.length < 2 ||
      !path.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))) return [path];
  return path.points.slice(1).flatMap((end,index) => {
    const start=path.points[index],dx=end.x-start.x,dz=end.y-start.y,length=Math.hypot(dx,dz);
    if (length < .000001) return [];
    return [{...path, kind:undefined, points:undefined, x:(start.x+end.x)/2, y:(start.y+end.y)/2,
      rotation:-Math.atan2(dx,dz)*180/Math.PI, w:path.w??1.5, d:length}];
  });
}
