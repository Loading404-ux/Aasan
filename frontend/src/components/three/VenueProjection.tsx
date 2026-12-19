"use client";

import { useMemo, useState } from "react";
import { useEventStore } from "../../store/useEventStore";
import { buildVenueView, describeTable, type Point3 } from "./venueData";
import { metricFootprint, project, type Camera } from "./projection";

const ink = "#1E1B2E", ivory = "#FBF7EF", amber = "#E8A317", peacock = "#0F6E73";
const paint = {
  table: "#f7ebd1", stage: amber, dance_floor: "#B0185A", bar: "#9b6552", buffet: "#d3a05c",
  gate: "#e2be86", open_side: "#7BA7C7", washroom: "#9d94a8", speaker: "#61586c",
  heater: "#e48a37", parking: "#898692", path: "#8faea6",
};

export default function VenueScene() {
  const venue = useEventStore(s => s.venue);
  const plan = useEventStore(s => s.latestPlan);
  const verify = useEventStore(s => s.latestVerify);
  const model = useMemo(() => buildVenueView(venue), [venue]);
  const [angle, setAngle] = useState(-.61);
  const [top, setTop] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [tableId, setTableId] = useState("");
  const selected = model.objects.find(o => o.type === "table" && o.id === tableId);
  const table = selected ? describeTable(plan, selected.id) : null;
  const camera: Camera = {
    angle: top ? 0 : angle, pitch: top ? Math.PI/2 : .60, scale: 610 / Math.hypot(model.width, model.depth) * zoom,
    x: model.width/2, z: model.depth/2,
  };
  const pts = (set: readonly Point3[]) => set.map(p => {
    const q = project(camera,p);
    return q.x + "," + q.y;
  }).join(" ");
  const floor: Point3[] = [[0,0,0],[model.width,0,0],[model.width,0,model.depth],[0,0,model.depth]];
  const rotate = (step: number) => { setTop(false); setAngle(x => (x + step) % (2*Math.PI)); };
  const shapes = model.objects.filter(o => !o.route).map(o => ({
    o, low: metricFootprint(o,0), high: metricFootprint(o,o.height),
  }));
  const faces = shapes.flatMap(({o,low,high}) => [
    ...high.map((p,i) => {
      const j = (i+1)%high.length;
      return {o,key:o.id+"-side-"+i,points:[low[i],low[j],high[j],p],opacity:.51};
    }),
    {o,key:o.id+"-cap",points:high,opacity:1},
  ]).map(face => ({
    ...face, depth:face.points.reduce((n,p)=>n+project(camera,p).depth,0)/face.points.length,
  })).sort((a,b)=>a.depth-b.depth);
  return (
    <section aria-label="Read-only venue preview" style={{background:ivory,color:ink,padding:16,borderRadius:12}}>
      <h2>Venue preview</h2>
      <div role="group" aria-label="Camera">
        <button type="button" onClick={() => rotate(-Math.PI/12)}>Orbit left</button>{" "}
        <button type="button" onClick={() => rotate(Math.PI/12)}>Orbit right</button>{" "}
        <button type="button" aria-pressed={top} onClick={() => setTop(!top)}>Top view</button>{" "}
        <button type="button" disabled={zoom <= .65} onClick={() => setZoom(x => Math.max(.65,x-.15))}>Zoom out</button>{" "}
        <button type="button" disabled={zoom >= 2.2} onClick={() => setZoom(x => Math.min(2.2,x+.15))}>Zoom in</button>{" "}
        <button type="button" onClick={() => {setAngle(-.61);setTop(false);setZoom(1);}}>Reset view</button>
      </div>
      <svg role="img" aria-label="Metric three-dimensional venue projection" viewBox="-355 -325 710 650" style={{width:"100%",maxHeight:520,background:"#eee6d5",borderRadius:10}}>
        <polygon points={pts(floor)} fill="#f5ecd8" stroke="#9b8766"/>
        {model.objects.filter(o => o.route).map(o => {
          const path = o.route!;
          return path.points.slice(1).map((end,i) => {
            const start=path.points[i],dx=end[0]-start[0],dz=end[2]-start[2],length=Math.hypot(dx,dz);
            if (length === 0) return null;
            const a=-dz/length*path.width/2,b=dx/length*path.width/2;
            const band: Point3[]=[[start[0]+a,.01,start[2]+b],[end[0]+a,.01,end[2]+b],[end[0]-a,.01,end[2]-b],[start[0]-a,.01,start[2]-b]];
            return <polygon key={o.id+"-"+i} points={pts(band)} fill="#c1d3c7"/>;
          });
        })}
        {faces.map(({o,key,points,opacity}) => (
          <polygon key={key} points={pts(points)} fill={o.id === selected?.id ? peacock : paint[o.type]} fillOpacity={opacity}
            stroke={ink} strokeWidth=".45" onClick={o.type==="table" ? () => setTableId(o.id) : undefined}/>
        ))}
      </svg>
      <label>Inspect table{" "}
        <select value={selected?.id ?? ""} onChange={e => setTableId(e.target.value)}>
          <option value="">Choose a table</option>
          {model.objects.filter(o=>o.type==="table").map(o=><option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      {selected && table && <div aria-live="polite">
        <h3>{selected.label}</h3>
        <p>{selected.capacity} seats · {selected.wheelchairSpots} wheelchair spots</p>
        {plan ? <>
          <p>{table.count} assigned guests{typeof table.warmth === "number" ? " · Warmth "+Math.round(table.warmth*100)+"%" : ""}</p>
          {table.groups.length > 0 && <ul>{table.groups.map(g => <li key={g.groupId}>
            {g.size} {g.size === 1 ? "guest" : "guests"}{g.labels.length ? " · "+g.labels.join(", ") : ""}
            {g.reasons.length ? " · "+g.reasons.join(", ") : ""}
          </li>)}</ul>}
        </> : <p>No seating plan yet.</p>}
      </div>}
      {verify && <p>{verify.valid ? "Hard rules verified" : verify.violationCount + " hard-rule violations"}</p>}
    </section>
  );
}
