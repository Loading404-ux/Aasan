"use client";

import { useCallback, useMemo, useState } from "react";
import { useEventStore } from "../../store/useEventStore";
import { explainPlacementFromTemplate } from "../../lib/explain-templates";
import { describeTable } from "./venueData";
import { Scene_Scene, type Appearance } from "./native/scene69db.mjs";

const themes: Record<Appearance,string> = {
  marigold:"Royal Marigold", floral:"Floral Decor", ivory:"Ivory Garden", sangeet:"Winter Sangeet",
};
type Setting="hall"|"lawn"|"open";
type Mode="orbit"|"top"|"walk"|"chair";
type Surface="wood"|"grass"|"stone"|"carpet";
type Reference="gilded-ceremony"|"evening-lawn"|"manual";
const button="rounded-md border border-ink/20 px-3 py-1 text-xs focus-visible:outline-2 focus-visible:outline-peacock";
const label="grid gap-1 text-xs font-semibold";
const select="rounded-md border border-ink/20 bg-card px-2 py-1";
const empty={};

export default function VenueScene(){
  const venue=useEventStore(s=>s.venue);
  const plan=useEventStore(s=>s.latestPlan);
  const verify=useEventStore(s=>s.latestVerify);
  const [setting,setSetting]=useState<Setting>("hall");
  const [theme,setTheme]=useState<Appearance>("marigold");
  const [lighting,setLighting]=useState<"day"|"night">("day");
  const [stageRole,setStageRole]=useState<"ceremony"|"reception">("ceremony");
  const [stageLook,setStageLook]=useState("theme");
  const [reference,setReference]=useState<Reference>();
  const [ground,setGround]=useState<Surface>();
  const [buffet,setBuffet]=useState<"classic"|"minimal">("classic");
  const [showArches,setShowArches]=useState(true);
  const [mode,setMode]=useState<Mode>("orbit");
  const [heatmap,setHeatmap]=useState(false);
  const [selected,setSelected]=useState("");
  const [seat,setSeat]=useState<{tableId:string;index:number}>();
  const [inspected,setInspected]=useState("");
  const [lookOffset,setLookOffset]=useState(0);
  const [dining,setDining]=useState<Record<string,{table?:Appearance;chair?:Appearance}>>({});
  const [centres,setCentres]=useState<Record<string,"flowers"|"water">>({});
  const tables=useMemo(()=>venue.objects.filter(o=>o.type==="table"),[venue]);
  const heatColors=useMemo(()=>Object.fromEntries(heatmap?Object.entries(plan?.tableFeatures??{}).flatMap(([id,feature])=>{
    if(!Number.isFinite(feature.warmth))return [];
    const w=Math.max(0,Math.min(1,feature.warmth));
    const rgb=[123+Math.round(109*w),167-Math.round(4*w),199-Math.round(176*w)];
    return [[id,"#"+rgb.map(channel=>channel.toString(16).padStart(2,"0")).join("")]];
  }):[]),[heatmap,plan]);
  const table=tables.find(o=>o.id===selected);
  const stage=venue.objects.find(o=>o.id===inspected);
  const details=table?describeTable(plan,table.id):null;
  const gate=venue.objects.find(o=>o.type==="gate");
  const x=gate?.x??venue.width/2,z=gate?.y??venue.depth*.88;
  const yaw=Math.atan2(venue.width/2-x,venue.depth/2-z);
  const walk={x:x+Math.sin(yaw)*.6,z:z+Math.cos(yaw)*.6,yaw:yaw+lookOffset,pitch:0};
  const pickSeat=useCallback(({tableId,index}:{tableId:string;index:number})=>{
    setSelected(tableId);setSeat({tableId,index});setMode("chair");
  },[]);
  function applyReference(next:Reference|undefined){
    setReference(next);
    if(!next||next==="manual")return;
    const evening=next==="evening-lawn";
    setTheme(evening?"floral":"marigold");
    setSetting(evening?"open":"hall");
    setGround(evening?"grass":"carpet");
    setLighting(evening?"night":"day");
    if(evening)setStageRole("reception");
    setStageLook("theme");
  }
  function changeFinish(role:"table"|"chair",t:string){
    if(!table)return;
    const id=table.id, theme=t in themes?t as Appearance:undefined;
    setDining(prev=>({...prev,[id]:{...prev[id],[role]:theme}}));
  }
  return <section className="rounded-xl border border-ink/10 bg-ivory p-4 text-ink" aria-label="Read-only 3D venue">
    <div className="mb-3 flex flex-wrap items-end gap-3">
      <label className={label}>Reference look<select aria-label="Reference look" className={select} value={reference??""} onChange={e=>applyReference((e.target.value||undefined) as Reference|undefined)}>
        <option value="">Match venue setting</option><option value="gilded-ceremony">Gilded Ceremony</option>
        <option value="evening-lawn">Garden by day / lawn reception at night</option><option value="manual">Own settings</option>
      </select></label>
      <label className={label}>Venue<select aria-label="Venue" className={select} value={setting} onChange={e=>{setSetting(e.target.value as Setting);setGround(undefined);}}>
        <option value="hall">Hall</option><option value="lawn">Garden</option><option value="open">Open Ground</option>
      </select></label>
      <label className={label}>Theme<select className={select} value={theme} onChange={e=>setTheme(e.target.value as Appearance)}>
        {Object.entries(themes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>
      <label className={label}>Lighting<select aria-label="Lighting" className={select} value={lighting} onChange={e=>setLighting(e.target.value as "day"|"night")}>
        <option value="day">Day</option><option value="night">Night</option>
      </select></label>
      <label className={label}>Ground surface<select aria-label="Ground surface" className={select} value={ground??(setting==="hall"?"carpet":"grass")} onChange={e=>setGround(e.target.value as Surface)}>
        <option value="wood">Wood</option><option value="grass">Grass</option><option value="stone">Stone</option><option value="carpet">Carpet</option>
      </select></label>
      <label className={label}>Buffet<select aria-label="Buffet" className={select} value={buffet} onChange={e=>setBuffet(e.target.value as "classic"|"minimal")}>
        <option value="classic">Classic</option><option value="minimal">Minimal</option>
      </select></label>
      <label className={label}>Stage look<select className={select} value={stageLook} onChange={e=>setStageLook(e.target.value)}>
        <option value="theme">Match theme</option><option value="heritage-salon">Heritage gateway &amp; settee</option>
        <option value="saffron-reception-v4">Saffron reception</option><option value="rose-atelier">Rose Atelier</option><option value="satin-gallery">Satin Gallery</option><option value="temple-pavilion">Temple pavilion</option>
        <option value="gold-dome">Gold dome</option><option value="garden-canopy">Garden canopy</option>
      </select></label>
      {setting!=="hall"&&<label className={label}>Stage use<select className={select} value={stageRole} onChange={e=>setStageRole(e.target.value as "ceremony"|"reception")}>
        <option value="ceremony">Ceremony</option><option value="reception">Reception</option>
      </select></label>}
      <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" checked={showArches} onChange={e=>setShowArches(e.target.checked)}/> Pathway arches</label>
      <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" disabled={!plan} checked={heatmap} onChange={e=>setHeatmap(e.target.checked)}/> Warmth heatmap</label>
    </div>
    <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Camera">
      <button className={button} aria-pressed={mode==="orbit"} onClick={()=>setMode("orbit")}>Orbit</button>
      <button className={button} aria-pressed={mode==="top"} onClick={()=>setMode("top")}>Top</button>
      <button className={button} aria-pressed={mode==="walk"} onClick={()=>{setLookOffset(0);setMode("walk");}}>Entrance</button>
      <button className={button} disabled={!table} aria-pressed={mode==="chair"} onClick={()=>setMode("chair")}>Seat view</button>
      {mode==="walk"&&<><button className={button} onClick={()=>setLookOffset(s=>s-Math.PI/12)}>Look left</button><button className={button} onClick={()=>setLookOffset(s=>s+Math.PI/12)}>Look right</button></>}
    </div>
    <div className="overflow-hidden rounded-lg bg-ink" style={{height:"clamp(340px, 60vh, 740px)",minWidth:0}} aria-label="Native WebGL venue canvas">
      <Scene_Scene venue={venue} themeId={theme} stageLook={stageLook} stageLooks={empty} buffet={buffet}
        mode={mode} walk={walk} selected={table?.id} chair={table} seat={seat} heatColors={heatColors}
        overrides={empty} diningStyleByTable={dining} centerpieces={centres} pick={setSelected} pickSeat={pickSeat}
        inspect={setInspected} setting={setting} surface={ground??(setting==="hall"?"carpet":"grass")}
        reference={reference??(setting==="hall"?"gilded-ceremony":"evening-lawn")} lighting={lighting}
        showPathwayArches={showArches} eveningStageRole={setting==="hall"?null:stageRole}/>
    </div>
    <div className="mt-3 flex flex-wrap gap-3">
      <label className={label}>Inspect table<select className={select} value={table?.id??""} onChange={e=>{setSelected(e.target.value);setSeat(undefined);}}>
        <option value="">Choose a table</option>{tables.map(o=><option key={o.id} value={o.id}>{o.label??o.id}</option>)}
      </select></label>
      {table&&<>
        <label className={label}>Table theme<select className={select} value={dining[table.id]?.table??""} onChange={e=>changeFinish("table",e.target.value)}>
          <option value="">Match venue</option>{Object.entries(themes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        <label className={label}>Chairs theme<select className={select} value={dining[table.id]?.chair??""} onChange={e=>changeFinish("chair",e.target.value)}>
          <option value="">Match table</option>{Object.entries(themes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        <label className={label}>Tabletop<select className={select} value={centres[table.id]??"flowers"} onChange={e=>setCentres(s=>({...s,[table.id]:e.target.value==="water"?"water":"flowers"}))}>
          <option value="flowers">Flowers</option><option value="water">Water</option>
        </select></label>
      </>}
    </div>
    {stage&&<p className="mt-2 text-xs">Selected object: {stage.label??stage.id}</p>}
    {table&&details&&<div className="mt-2 text-xs" aria-live="polite">
      <p>{table.label??table.id} · {table.seats??0} seats · {table.wheelchairSpots??0} wheelchair spots</p>
      {typeof details.wheelchairRouteClear==="boolean"&&<p>Wheelchair route: {details.wheelchairRouteClear?"Clear in the seating plan":"Not clear in the seating plan"}</p>}
      {plan?<><p>{details.count} assigned guests{typeof details.warmth === "number" ? " · Warmth "+Math.round(details.warmth*100)+"%" : ""}</p><ul>{details.groups.map(g=><li key={g.groupId}>
        {g.size} {g.size===1?"guest":"guests"}{g.labels.length?" · "+g.labels.join(", "):""}<br/>{explainPlacementFromTemplate(g.householdId,g.reasons)}
      </li>)}</ul></>:<p>No seating plan yet.</p>}
    </div>}
    {verify&&<p className="mt-2 text-xs">{verify.valid?"Hard rules verified":verify.violationCount+" hard-rule violations"}</p>}
    {setting==="open"&&<details className="mt-2 text-xs">
      <summary>3D asset credit</summary>
      Oak Tree by <a href="https://vinish.dev/free-3d-models/trees#oak-tree">vinish.dev</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Adapted for Aasan.
    </details>}
  </section>;
}
