"use client";

import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useEventStore } from "../../store/useEventStore";
import { explainPlacementFromTemplate } from "../../lib/explain-templates";
import { describeTable } from "./venueData";
import { isApprovedCameraLayout, mandapPreview, mandapPreviews, mandapWalk, primaryMandap } from "./mandapPreviews";
import { Scene_Scene, type Appearance } from "./native/scene69db.mjs";

const themes: Record<Appearance,string> = {
  marigold:"Royal Marigold", floral:"Floral Decor", ivory:"Ivory Garden", sangeet:"Winter Sangeet",
};
type Setting="hall"|"lawn"|"open";
type Mode="orbit"|"top"|"walk"|"chair";
type Surface="wood"|"grass"|"stone"|"carpet";
type Study="study-rose"|"study-tulip"|"study-marigold";
type Reference="gilded-ceremony"|"evening-lawn"|"manual";
type ScenePreset="gilded-ceremony"|"floral-garden-day"|"evening-lawn"|"open-ground-day"|"manual";
const button="rounded-md border border-ink/20 px-3 py-1 text-xs focus-visible:outline-2 focus-visible:outline-peacock";
const label="grid gap-1 text-xs font-semibold";
const select="rounded-md border border-ink/20 bg-card px-2 py-1";
const stages=[
  { label:"Reception Stage", entries:[
    ["saffron-reception-v4","Saffron reception & couple settee"],["rose-atelier","Floral crescent & settee"],
    ["heritage-salon","Heritage gateway & settee"],["satin-gallery","Pleated gallery & settee"],
  ]},
  { label:"Ceremony Mandap", entries:[
    ["temple-pavilion","Stepped temple pavilion"],["gold-dome","Open brass dome"],["garden-canopy","Draped garden canopy"],
  ]},
];
function StageOptions({object=false}:{object?:boolean}){
  return <>
    <option value="theme">{object?"Use scene default":"Match scene theme"}</option>
    {stages.map(({label,entries})=><optgroup key={label} label={label}>
      {entries.map(([id,text])=><option key={id} value={id}>{text}</option>)}
    </optgroup>)}
  </>;
}

export default function VenueScene(){
  const venue=useEventStore(s=>s.venue);
  const plan=useEventStore(s=>s.latestPlan);
  const verify=useEventStore(s=>s.latestVerify);
  const [setting,setSetting]=useState<Setting>("hall");
  const [theme,setTheme]=useState<Appearance>("marigold");
  const [lighting,setLighting]=useState<"day"|"night">("day");
  const [stageRole,setStageRole]=useState<"ceremony"|"reception">("ceremony");
  const [stageLook,setStageLook]=useState("theme");
  const [stageLooks,setStageLooks]=useState<Record<string,string>>({});
  const [objectThemes,setObjectThemes]=useState<Record<string,Appearance>>({});
  const [reference,setReference]=useState<Reference>();
  const [preset,setPreset]=useState<ScenePreset>();
  const [previewId,setPreviewId]=useState("");
  const [viewAngle,setViewAngle]=useState("");
  const [ground,setGround]=useState<Surface>();
  const [buffet,setBuffet]=useState<"classic"|"minimal">("classic");
  const [showArches,setShowArches]=useState(true);
  const [mode,setMode]=useState<Mode>("walk");
  const [heatmap,setHeatmap]=useState(false);
  const [accessResult,setAccessResult]=useState(false);
  const [selected,setSelected]=useState("");
  const [seat,setSeat]=useState<{tableId:string;index:number}>();
  const [inspected,setInspected]=useState("");
  const [diningTarget,setDiningTarget]=useState("");
  const [studies,setStudies]=useState<Record<string,Study|undefined>>({});
  const drag=useRef<{x:number;y:number;id:number}|null>(null);
  const [lookOffset,setLookOffset]=useState(0);
  const [walkLocation,setWalkLocation]=useState<{x:number;z:number}>();
  const [seatIndex,setSeatIndex]=useState(0);
  const [pitch,setPitch]=useState(0);
  const [dining,setDining]=useState<Record<string,{table?:Appearance;chair?:Appearance}>>({});
  const [centres,setCentres]=useState<Record<string,"flowers"|"water">>({});
  const tables=useMemo(()=>venue.objects.filter(o=>o.type==="table"),[venue]);
  const heatColors=useMemo(()=>Object.fromEntries(heatmap?Object.entries(plan?.tableFeatures??{}).flatMap(([id,feature])=>{
    if(!Number.isFinite(feature.warmth))return [];
    const w=Math.max(0,Math.min(1,feature.warmth));
    const rgb=[123+Math.round(109*w),167-Math.round(4*w),199-Math.round(176*w)];
    return [[id,"#"+rgb.map(channel=>channel.toString(16).padStart(2,"0")).join("")]];
  }):[]),[heatmap,plan]);
  const preview=mandapPreview(previewId);
  const mandap=primaryMandap(venue);
  const table=tables.find(o=>o.id===selected);
  const diningTable=tables.find(o=>o.id===diningTarget)??table;
  const tableStudy=diningTable&&centres[diningTable.id]!=="water"?studies[diningTable.id]:undefined;
  const onTables=useMemo(()=>Object.fromEntries<"flowers"|"water"|Study>(tables.map(({id})=>[id,centres[id]==="water"?"water":studies[id]??"flowers"])),
    [tables,centres,studies]);
  const walkwayCount=venue.objects.filter(o=>o.type==="path").length;
  const sangeet=venue.objects.find(o=>o.type==="stage"&&/\b(?:DJ|VJ|sangeet)\b/i.test(o.label??""));
  const hasDance=venue.objects.some(o=>o.type==="dance_floor");
  const styledObject=venue.objects.find(o=>o.id===inspected);
  const canStyleStage=styledObject?.type==="stage"&&!/\b(?:DJ|VJ|sangeet)\b/i.test(styledObject.label??"");
  const seatCount=table?(table.shape==="seat"?1:Math.max(1,Math.floor(table.seats??4))):0;
  const details=table?describeTable(plan,table.id):null;
  const gate=venue.objects.find(o=>o.type==="gate");
  const x=gate?.x??venue.width/2,z=gate?.y??venue.depth*.88;
  const yaw=Math.atan2(venue.width/2-x,venue.depth/2-z);
  const clampWalk=(x:number,z:number)=>({
    x:Math.min(venue.width-.15,Math.max(.15,x)),
    z:Math.min(venue.depth-.15,Math.max(.15,z)),
  });
  const spawn={...clampWalk(x+Math.sin(yaw)*.6,z+Math.cos(yaw)*.6),yaw,pitch:0};
  const walk={...clampWalk(walkLocation?.x??spawn.x,walkLocation?.z??spawn.z),yaw:yaw+lookOffset,pitch};
  function resetWalk(){
    setLookOffset(0);
    setPitch(0);
    setWalkLocation(undefined);
    setMode("walk");
  }
  function moveWalk(forward:number,right:number){
    const sin=Math.sin(walk.yaw), cos=Math.cos(walk.yaw);
    setWalkLocation(clampWalk(walk.x+.62*(forward*sin-right*cos),walk.z+.62*(forward*cos+right*sin)));
  }
  function onWalkKey(event:KeyboardEvent<HTMLDivElement>){
    if(mode!=="walk"||event.target!==event.currentTarget)return;
    const key=event.key.toLowerCase();
    const step={
      w:[1,0],arrowup:[1,0],s:[-1,0],arrowdown:[-1,0],
      a:[0,-1],arrowleft:[0,-1],d:[0,1],arrowright:[0,1],
    }[key];
    if(step){
      event.preventDefault();
      moveWalk(step[0],step[1]);
    }else if(key==="q"||key==="e"){
      event.preventDefault();
      setLookOffset(old=>old+(key==="q"?.19:-.19));
    }
  }
  function dragLook(event:PointerEvent<HTMLDivElement>){
    const old=drag.current;
    if(mode!=="walk"||!old||old.id!==event.pointerId)return;
    const dx=event.clientX-old.x,dy=event.clientY-old.y;
    drag.current={x:event.clientX,y:event.clientY,id:event.pointerId};
    setLookOffset(y=>y-dx*.006);
    setPitch(y=>Math.max(-.8,Math.min(.8,y-dy*.006)));
  }
  function viewSangeet(){
    if(!sangeet||!hasDance)return;
    const point=clampWalk(sangeet.x,sangeet.y+Math.max(3.8,(sangeet.d??3)+1.4));
    setWalkLocation(point);
    setLookOffset(Math.atan2(sangeet.x-point.x,sangeet.y-point.z)-yaw);
    setPitch(0);
    setMode("walk");
  }
  const pickSeat=useCallback(({tableId,index}:{tableId:string;index:number})=>{
    setSelected(tableId);setSeatIndex(index);setSeat({tableId,index});setMode("chair");
  },[]);
  function applyReference(next:ScenePreset|undefined){
    setPreset(next);
    setPreviewId("");
    if(!next||next==="manual"){
      setReference(next);
      return;
    }
    const hall=next==="gilded-ceremony";
    const garden=next==="floral-garden-day";
    const evening=next==="evening-lawn";
    setReference(hall?"gilded-ceremony":"evening-lawn");
    setTheme(garden||evening?"floral":"marigold");
    setSetting(hall?"hall":garden?"lawn":"open");
    setGround(hall?"carpet":"grass");
    setLighting(evening?"night":"day");
    setStageRole(evening?"reception":"ceremony");
    setStageLook("theme");
    setStageLooks({});
    resetWalk();
  }
  function reframeMandap(id:string,angle?:string){
    const next=mandapPreview(id);
    const framing=next?.views.find(([key])=>key===angle)??next?.views[0];
    if(!framing||!mandap)return;
    const view=mandapWalk(venue,framing[0],spawn);
    setViewAngle(framing[0]);
    setWalkLocation(view);
    setLookOffset(view.yaw-yaw);
    setPitch(view.pitch);
    setMode("walk");
  }
  function applyMandap(id:string,angle?:string){
    const next=mandapPreview(id);
    if(!next||!mandap)return;
    setPreviewId(id);
    setPreset(undefined);
    setReference(next.reference);
    setSetting(next.setting);
    setGround(next.setting==="hall"?"carpet":"grass");
    setTheme(next.theme);
    setLighting(next.lighting);
    setStageRole("ceremony");
    setStageLook("theme");
    setShowArches(true);
    changeObjectStage(mandap.id,next.style);
    changeObjectTheme(mandap.id,"");
    reframeMandap(id,angle);
  }
  function changeSetting(next:Setting){
    setSetting(next);
    setGround(undefined);
    if(preset!=="manual"){
      setPreset(undefined);
      setReference(undefined);
    }
  }
  function changeObjectTheme(id:string,value:string){
    setObjectThemes(old=>{
      const next={...old};
      if(Object.hasOwn(themes,value))return {...next,[id]:value as Appearance};
      else delete next[id];
      return next;
    });
  }
  function changeObjectStage(id:string,value:string){
    setStageLooks(old=>{
      const next={...old};
      if(value==="theme")delete next[id];
      else return {...next,[id]:value};
      return next;
    });
  }
  function changeFinish(role:"table"|"chair",t:string){
    if(!diningTable)return;
    const id=diningTable.id, theme=Object.hasOwn(themes,t)?t as Appearance:undefined;
    setDining(prev=>({...prev,[id]:{...prev[id],[role]:theme}}));
  }
  return <section className="rounded-xl border border-ink/10 bg-ivory p-4 text-ink" aria-label="Read-only 3D venue">
    <div className="mb-3 flex flex-wrap items-end gap-3 rounded-md border border-ink/15 p-2">
      <label className={label}>Mandap previews<select aria-label="Mandap previews" className={select} value={previewId} onChange={e=>applyMandap(e.target.value)} disabled={!mandap}>
        <option value="" disabled>Choose an approved view</option>
        {mandapPreviews.map(([group,items])=><optgroup key={group} label={group}>
          {items.map(item=><option value={item.id} key={item.id}>{item.label}</option>)}
        </optgroup>)}
      </select></label>
      {preview&&mandap&&<>
        {preview.views.length>1&&<label className={label}>View angle<select aria-label="View angle" className={select} value={viewAngle} onChange={e=>reframeMandap(preview.id,e.target.value)}>
          {preview.views.map(([id,text])=><option key={id} value={id}>{text}</option>)}
        </select></label>}
        <button type="button" className={button} onClick={()=>reframeMandap(preview.id,viewAngle)}>Reset framing</button>
        <button type="button" className={button} onClick={()=>applyMandap(preview.id,viewAngle)}>Reload approved setup</button>
        <span className="text-xs text-muted-foreground">{isApprovedCameraLayout(venue)?"Reference camera framing":"Framing adapted to your stage"}</span>
      </>}
      {!mandap&&<span className="text-xs text-muted-foreground">Requires the S1 stage in your 2D plan.</span>}
    </div>
    <div className="mb-3 flex flex-wrap items-end gap-3">
      <label className={label}>Reference look<select aria-label="Reference look" className={select} value={preset??reference??""} onChange={e=>applyReference((e.target.value||undefined) as ScenePreset|undefined)}>
        <option value="">Match venue setting</option><option value="gilded-ceremony">Gilded Ceremony</option>
        <option value="floral-garden-day">Floral Garden · Day</option>
        <option value="open-ground-day">Open Ground · Day</option><option value="evening-lawn">Garden by day / lawn reception at night</option><option value="manual">Own settings</option>
      </select></label>
      <label className={label}>Venue<select aria-label="Venue" className={select} value={setting} onChange={e=>changeSetting(e.target.value as Setting)}>
        <option value="hall">Banquet hall</option><option value="lawn">Garden lawn</option><option value="open">Open ground</option>
      </select></label>
      <label className={label}>Theme<select aria-label="Theme" className={select} value={theme} onChange={e=>setTheme(e.target.value as Appearance)}>
        {Object.entries(themes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>
      <label className={label}>Lighting<select aria-label="Lighting" className={select} value={lighting} onChange={e=>setLighting(e.target.value as "day"|"night")}>
        <option value="day">Day</option><option value="night">Night</option>
      </select></label>
      <label className={label}>Ground surface<select aria-label="Ground surface" className={select} value={ground??(setting==="hall"?"carpet":"grass")} onChange={e=>setGround(e.target.value as Surface)}>
        <option value="wood">Wood</option><option value="grass">Grass</option><option value="stone">Stone</option><option value="carpet">Carpet</option>
      </select></label>
      <label className={label}>Buffet<select aria-label="Buffet" className={select} value={buffet} onChange={e=>setBuffet(e.target.value as "classic"|"minimal")}>
        <option value="classic">Draped</option><option value="minimal">Modern</option>
      </select></label>
      <label className={label}>Stage look<select aria-label="Stage look" className={select} value={stageLook} onChange={e=>setStageLook(e.target.value)}>
        <StageOptions />
      </select></label>
      {mandap&&<label className={label}>S1 stage setup<select aria-label="S1 stage setup" className={select} value={stageLooks[mandap.id]??"theme"} onChange={e=>changeObjectStage(mandap.id,e.target.value)}>
        <StageOptions object />
      </select></label>}
      {setting!=="hall"&&(reference??"evening-lawn")==="evening-lawn"&&<label className={label}>Stage use<select aria-label="Stage use" className={select} value={stageRole} disabled={!!(mandap&&stageLooks[mandap.id])} onChange={e=>setStageRole(e.target.value as "ceremony"|"reception")}>
        <option value="ceremony">Ceremony Mandap</option><option value="reception">Reception Stage</option>
      </select></label>}
      {setting!=="hall"&&(reference??"evening-lawn")==="evening-lawn"&&
        <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" checked={showArches} onChange={e=>setShowArches(e.target.checked)}/> Pathway arches</label>}
      <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" disabled={!plan} checked={heatmap} onChange={e=>setHeatmap(e.target.checked)}/> Warmth overlay</label>
      <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" disabled={!plan} checked={accessResult} onChange={e=>setAccessResult(e.target.checked)}/> Wheelchair access result</label>
    </div>
    <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Camera">
      <button className={button} aria-pressed={mode==="orbit"} onClick={()=>setMode("orbit")}>Orbit</button>
      <button className={button} aria-pressed={mode==="top"} onClick={()=>setMode("top")}>Top</button>
      <button className={button} aria-pressed={mode==="walk"} onClick={resetWalk}>Entrance</button>
      <button className={button} disabled={!table} aria-pressed={mode==="chair"} onClick={()=>{if(table)pickSeat({tableId:table.id,index:seatIndex});}}>Seat view</button>
      {sangeet&&hasDance&&<button className={button} type="button" onClick={viewSangeet}>Sangeet Zone</button>}
      {mode==="walk"&&<>
        <button className={button} onClick={()=>setLookOffset(s=>s+Math.PI/12)}>Look left</button>
        <button className={button} onClick={()=>setLookOffset(s=>s-Math.PI/12)}>Look right</button>
        <button className={button} onClick={()=>moveWalk(1,0)}>Step forward</button>
        <button className={button} onClick={()=>moveWalk(-1,0)}>Step back</button>
      </>}
    </div>
    <p className="mb-2 text-xs text-muted-foreground">Entrance shows the venue surroundings. Use arrow keys inside the viewport to walk, or Top for the layout.</p>
    <div className="overflow-hidden rounded-lg bg-ink" style={{height:"clamp(340px, 60vh, 740px)",minWidth:0}} aria-label="Native WebGL venue canvas" role="group" tabIndex={mode==="walk"?0:undefined} onKeyDown={onWalkKey}
      onPointerDown={event=>{
        if(mode!=="walk"||event.button!==0)return;
        drag.current={x:event.clientX,y:event.clientY,id:event.pointerId};
      }}
      onPointerMove={dragLook} onPointerUp={()=>{drag.current=null;}}
      onPointerLeave={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
      <Scene_Scene venue={venue} themeId={theme} stageLook={stageLook} stageLooks={stageLooks} buffet={buffet}
        mode={mode} walk={walk} selected={table?.id} chair={table} seat={seat} heatColors={heatColors}
        overrides={objectThemes} diningStyleByTable={dining} centerpieces={onTables} flowerStudyFocus={mode==="chair"&&table?.id===diningTable?.id&&!!tableStudy} pick={setSelected} pickSeat={pickSeat}
        inspect={setInspected} setting={setting} surface={ground??(setting==="hall"?"carpet":"grass")}
        reference={reference??(setting==="hall"?"gilded-ceremony":"evening-lawn")} lighting={lighting}
        showPathwayArches={showArches} eveningStageRole={setting==="hall"?null:stageRole}/>
    </div>
    <div className="mt-3 flex flex-wrap gap-3">
      <label className={label}>Inspect table<select aria-label="Inspect table" className={select} value={table?.id??""} onChange={e=>{setSelected(e.target.value);setSeat(undefined);setSeatIndex(0);}}>
        <option value="">Choose a table</option>{tables.map(o=><option key={o.id} value={o.id}>{o.label??o.id}</option>)}
      </select></label>
      {table&&<>
        <label className={label}>Seat viewpoint<select aria-label="Seat viewpoint" className={select} value={seatIndex} onChange={e=>{
          const index=Number(e.target.value);
          setSeatIndex(index);
          if(mode==="chair")setSeat({tableId:table.id,index});
        }}>
          {Array.from({length:seatCount},(_,i)=><option key={i} value={i}>
            {table.shape!=="seat"&&i<(table.wheelchairSpots??0)?"Wheelchair spot ":"Seat "}{i+1}
          </option>)}
        </select></label>
      </>}
      {tables.length>0&&<label className={label}>Table to style<select aria-label="Table to style" className={select} value={diningTable?.id??""} onChange={e=>setDiningTarget(e.target.value)}>
        <option value="">Match inspection</option>{tables.filter(o=>o.shape!=="seat").map(o=><option key={o.id} value={o.id}>{o.label??o.id}</option>)}
      </select></label>}
      {diningTable&&diningTable.shape!=="seat"&&<>
        <label className={label}>Table theme<select aria-label="Table theme" className={select} value={dining[diningTable.id]?.table??""} onChange={e=>changeFinish("table",e.target.value)}>
          <option value="">Match venue</option>{Object.entries(themes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        {Math.max(0,(diningTable.seats??4)-(diningTable.wheelchairSpots??0))>0&&
        <label className={label}>Chairs theme<select aria-label="Chairs theme" className={select} value={dining[diningTable.id]?.chair??""} onChange={e=>changeFinish("chair",e.target.value)}>
          <option value="">Match table</option>{Object.entries(themes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>}
        <label className={label}>Tabletop<select aria-label="Tabletop" className={select} value={centres[diningTable.id]??"flowers"} onChange={e=>setCentres(s=>({...s,[diningTable.id]:e.target.value==="water"?"water":"flowers"}))}>
          <option value="flowers">Flowers</option><option value="water">Water bottles</option>
        </select></label>
        {centres[diningTable.id]!=="water"&&<label className={label}>Fresh flower study<select aria-label="Fresh flower study" className={select}
          value={tableStudy??""} onChange={e=>{
            const value=e.target.value as Study|"";
            setStudies(old=>({...old,[diningTable.id]:value||undefined}));
          }}>
          <option value="">Off · existing flowers</option><option value="study-rose">Layered rose</option>
          <option value="study-tulip">Tall tulip</option><option value="study-marigold">Ruffled marigold (genda)</option>
        </select></label>}
      </>}
    </div>
    <details className="mt-3 rounded-md border border-ink/15 px-3 py-2 text-xs" open={styledObject?true:undefined}>
      <summary className="cursor-pointer font-semibold">Style an individual object</summary>
      <div className="mt-2 flex flex-wrap gap-3">
        <label className={label}>Object<select aria-label="Object" className={select} value={styledObject?.id??""} onChange={e=>setInspected(e.target.value)}>
          <option value="">Choose an object</option>
          {venue.objects.map(o=><option value={o.id} key={o.id}>{o.label??o.id}</option>)}
        </select></label>
        {styledObject&&<label className={label}>Object theme<select aria-label="Object theme" className={select}
          value={objectThemes[styledObject.id]??""} onChange={e=>changeObjectTheme(styledObject.id,e.target.value)}>
          <option value="">Match the venue</option>{Object.entries(themes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>}
        {canStyleStage&&<label className={label}>This stage setup<select aria-label="This stage setup" className={select}
          value={stageLooks[styledObject.id]??"theme"} onChange={e=>changeObjectStage(styledObject.id,e.target.value)}>
          <StageOptions object />
        </select></label>}
      </div>
    </details>
    {table&&details&&<div className="mt-2 text-xs" aria-live="polite">
      <p>{table.label??table.id} · {table.seats??0} seats · {table.wheelchairSpots??0} wheelchair spots</p>
      {accessResult&&typeof details.wheelchairRouteClear==="boolean"&&<p>Wheelchair route: {details.wheelchairRouteClear?"Clear in the seating plan":"Not clear in the seating plan"} · Exact route not provided</p>}
      {plan?<><p>{details.count} assigned guests{typeof details.warmth === "number" ? " · Warmth "+Math.round(details.warmth*100)+"%" : ""}</p><ul>{details.groups.map(g=><li key={g.groupId}>
        {g.size} {g.size===1?"guest":"guests"}{g.labels.length?" · "+g.labels.join(", "):""}<br/>{explainPlacementFromTemplate(g.householdId,g.reasons)}
      </li>)}</ul></>:<p>No seating plan yet.</p>}
    </div>}
    {walkwayCount>0&&<p className="mt-2 text-xs">Walkway markings: {walkwayCount} paths from 2D · Not a wheelchair route certification</p>}
    {verify&&<p className="mt-2 text-xs">{verify.valid?"Hard rules verified":verify.violationCount+" hard-rule violations"}</p>}
    {setting==="open"&&<details className="mt-2 text-xs">
      <summary>3D asset credit</summary>
      Oak Tree by <a href="https://vinish.dev/free-3d-models/trees#oak-tree">vinish.dev</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Adapted for Aasan.
    </details>}
  </section>;
}
