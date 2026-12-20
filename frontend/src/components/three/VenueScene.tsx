"use client";

import { Children, isValidElement, useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Maximize2, Minimize2, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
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
const cameraButton="h-11 px-3 text-xs aria-pressed:bg-peacock aria-pressed:text-white";
const fieldLabel="text-xs font-semibold text-foreground";
const panelSection="space-y-3 border-b border-border pb-5 last:border-b-0";
const panelHeading="text-sm font-semibold text-foreground";

function StyleSelect({label,value,onChange,disabled,placeholder,children}:{
  label:string; value:string|number; onChange:(value:string)=>void;
  disabled?:boolean; placeholder?:string; children:ReactNode;
}){
  const id=useId();
  const items:{value:string;label:ReactNode}[]=[];
  function collect(nodes:ReactNode){
    Children.forEach(nodes,child=>{
      if(!isValidElement<{value?:string;children?:ReactNode}>(child))return;
      if(child.type===StyleOption&&child.props.value!==undefined){
        items.push({value:child.props.value,label:child.props.children});
      }else collect(child.props.children);
    });
  }
  collect(children);
  return <div className="grid min-w-0 gap-1.5">
    <span id={id} className={fieldLabel}>{label}</span>
    <Select<string> items={items} value={String(value)} disabled={disabled} onValueChange={next=>{if(next!==null)onChange(next);}}>
      <SelectTrigger aria-labelledby={id} className="h-11 w-full min-w-0 data-[size=default]:h-11">
        <SelectValue placeholder={placeholder??"Choose an option"} />
      </SelectTrigger>
      <SelectContent className="max-w-[min(25rem,calc(100vw-2rem))]">
        {children}
      </SelectContent>
    </Select>
  </div>;
}
function StyleOption(props:ComponentProps<typeof SelectItem>){
  return <SelectItem {...props} className="min-h-11 [&>span:first-child]:min-w-0 [&>span:first-child]:shrink [&>span:first-child]:whitespace-normal" />;
}

const stages=[
  { label:"Reception Stage", entries:[
    ["saffron-reception-v4","Saffron reception & couple settee"],["rose-atelier","Floral crescent & settee"],
    ["heritage-salon","Heritage gateway & settee"],["satin-gallery","Pleated gallery & settee"],
  ]},
  { label:"Ceremony Mandap", entries:[
    ["temple-pavilion","Stepped temple pavilion"],["gold-dome","Open brass dome"],["garden-canopy","Draped garden canopy"],
  ]},
];
function stageOptions(object=false){
  return <>
    <StyleOption value="theme">{object?"Use scene default":"Match scene theme"}</StyleOption>
    {stages.map(({label,entries})=><SelectGroup key={label}><SelectLabel>{label}</SelectLabel>
      {entries.map(([id,text])=><StyleOption key={id} value={id}>{text}</StyleOption>)}
    </SelectGroup>)}
  </>;
}

export default function VenueScene(){
  const walkHelpId=useId();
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
  const nearestSeat = useMemo(() => {
    if (mode !== "walk") return null;
    let best: { id: string; label: string; dist: number } | null = null;
    for (const o of venue.objects) {
      if (o.type !== "table") continue;
      const dist = Math.hypot(o.x - walk.x, o.y - walk.z);
      const reach = (o.r ?? Math.max(o.w ?? 1, o.d ?? 1) / 2) + 1.8;
      if (dist <= reach && (!best || dist < best.dist)) {
        best = { id: o.id, label: o.label?.trim() || o.id, dist };
      }
    }
    return best;
  }, [mode, venue.objects, walk.x, walk.z]);

  const nearestSeatRef = useRef(nearestSeat);
  nearestSeatRef.current = nearestSeat;

  const keysRef = useRef<Set<string>>(new Set());
  const yawRef = useRef(walk.yaw);
  const spawnRef = useRef(spawn);
  const clampWalkRef = useRef(clampWalk);
  yawRef.current = walk.yaw;
  spawnRef.current = spawn;
  clampWalkRef.current = clampWalk;

  function moveWalk(forward:number,right:number){
    const sin=Math.sin(yawRef.current), cos=Math.cos(yawRef.current);
    setWalkLocation(prev => {
      const currX = prev?.x ?? spawnRef.current.x;
      const currZ = prev?.z ?? spawnRef.current.z;
      return clampWalkRef.current(currX+.62*(forward*sin-right*cos),currZ+.62*(forward*cos+right*sin));
    });
  }
  useEffect(()=>{
    if(mode==="chair"){
      keysRef.current.clear();
      function handleStand(event:globalThis.KeyboardEvent){
        const target=event.target as HTMLElement|null;
        if(target&&(target.tagName==="INPUT"||target.tagName==="TEXTAREA"||target.tagName==="SELECT"||target.isContentEditable))return;
        if(event.key.toLowerCase()==="e"){
          event.preventDefault();
          setMode("walk");
        }
      }
      window.addEventListener("keydown",handleStand);
      return ()=>window.removeEventListener("keydown",handleStand);
    }
    if(mode!=="walk"){
      keysRef.current.clear();
      return;
    }
    const keys = keysRef.current;
    const isNav = (k:string) =>
      k==="w"||k==="a"||k==="s"||k==="d"||k==="q"||k==="e"||
      k==="arrowup"||k==="arrowdown"||k==="arrowleft"||k==="arrowright";

    function handleKeyDown(event:globalThis.KeyboardEvent){
      const target=event.target as HTMLElement|null;
      if(target&&(target.tagName==="INPUT"||target.tagName==="TEXTAREA"||target.tagName==="SELECT"||target.isContentEditable))return;
      const key=event.key.toLowerCase();
      if(key==="e"){
        const targetSeat = nearestSeatRef.current;
        if(targetSeat){
          event.preventDefault();
          pickSeat({ tableId: targetSeat.id, index: 0 });
        }
        return;
      }
      if(isNav(key)){
        event.preventDefault();
        keys.add(key);
      }
    }
    function handleKeyUp(event:globalThis.KeyboardEvent){
      keys.delete(event.key.toLowerCase());
    }
    function handleBlur(){
      keys.clear();
    }

    let rafId = 0;
    let last = performance.now();
    const SPEED = 4.5;
    const TURN = 1.8;

    function tick(now:number){
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if(keys.size > 0){
        const fwd = (keys.has("w")||keys.has("arrowup")?1:0) - (keys.has("s")||keys.has("arrowdown")?1:0);
        const right = (keys.has("d")||keys.has("arrowright")?1:0) - (keys.has("a")||keys.has("arrowleft")?1:0);
        const turn = keys.has("q") ? 1 : 0;
        if(turn !== 0){
          setLookOffset(old => old + turn * TURN * dt);
        }
        if(fwd !== 0 || right !== 0){
          const len = Math.hypot(fwd, right);
          const nf = fwd / len;
          const nr = right / len;
          const sin = Math.sin(yawRef.current);
          const cos = Math.cos(yawRef.current);
          const dist = SPEED * dt;
          setWalkLocation(prev => {
            const currX = prev?.x ?? spawnRef.current.x;
            const currZ = prev?.z ?? spawnRef.current.z;
            return clampWalkRef.current(
              currX + dist * (nf * sin - nr * cos),
              currZ + dist * (nf * cos + nr * sin)
            );
          });
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener("keydown",handleKeyDown);
    window.addEventListener("keyup",handleKeyUp);
    window.addEventListener("blur",handleBlur);
    rafId = requestAnimationFrame(tick);
    return ()=>{
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown",handleKeyDown);
      window.removeEventListener("keyup",handleKeyUp);
      window.removeEventListener("blur",handleBlur);
      keys.clear();
    };
  },[mode]);
  function onWalkKey(event:KeyboardEvent<HTMLDivElement>){
    void event;
  }
  const sectionRef = useRef<HTMLElement|null>(null);
  const viewportRef = useRef<HTMLDivElement|null>(null);
  const [isFullscreen,setIsFullscreen]=useState(false);

  function enterFullscreen(){
    setMode("walk");
    setIsFullscreen(true);
    sectionRef.current?.requestFullscreen?.().catch(()=>{});
  }
  function exitFullscreen(){
    if(document.pointerLockElement)document.exitPointerLock?.();
    if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
    setIsFullscreen(false);
  }
  useEffect(()=>{
    function onFsChange(){
      const active = document.fullscreenElement === sectionRef.current;
      if(!active){
        setIsFullscreen(false);
        if(document.pointerLockElement)document.exitPointerLock?.();
      }
    }
    function onEsc(e:globalThis.KeyboardEvent){
      if(e.key==="Escape" && isFullscreen){
        exitFullscreen();
      }
    }
    function onMouseLook(e:MouseEvent){
      if(!isFullscreen && document.pointerLockElement!==viewportRef.current)return;
      if(document.pointerLockElement===viewportRef.current){
        setLookOffset(y=>y-e.movementX*.004);
        setPitch(y=>Math.max(-.8,Math.min(.8,y-e.movementY*.004)));
      }
    }
    document.addEventListener("fullscreenchange",onFsChange);
    window.addEventListener("keydown",onEsc);
    document.addEventListener("mousemove",onMouseLook);
    return ()=>{
      document.removeEventListener("fullscreenchange",onFsChange);
      window.removeEventListener("keydown",onEsc);
      document.removeEventListener("mousemove",onMouseLook);
    };
  },[isFullscreen]);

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
  return <section ref={sectionRef} className={isFullscreen ? "fixed inset-0 z-50 isolate overflow-hidden bg-ink text-foreground" : "relative isolate h-full min-h-[340px] overflow-hidden rounded-xl border border-border bg-ink text-foreground"} aria-label="Read-only 3D venue">
    <p id={walkHelpId} className="sr-only">In Entrance mode, focus the viewport to walk with the arrow keys.</p>
    <div ref={viewportRef} className={isFullscreen ? "absolute inset-0 overflow-hidden bg-ink cursor-crosshair" : "absolute inset-0 overflow-hidden rounded-xl bg-ink"} aria-label="Native WebGL venue canvas" role="group" tabIndex={mode==="walk"?0:undefined} onKeyDown={onWalkKey} aria-describedby={mode==="walk"?walkHelpId:undefined}
      onPointerDown={event=>{
        if(isFullscreen && document.pointerLockElement!==viewportRef.current){
          try{
            const req = viewportRef.current?.requestPointerLock?.() as unknown as Promise<void>|undefined;
            req?.catch?.(()=>{});
          }catch{}
          return;
        }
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
    <Sheet>
      <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2 sm:inset-x-3 sm:top-3">
        <div className="pointer-events-auto inline-flex max-w-full flex-wrap gap-0.5 rounded-xl border border-border bg-card/95 p-0.5 shadow-sm" role="group" aria-label="Camera">
          <Button type="button" variant="ghost" className={cameraButton} aria-pressed={mode==="orbit"} onClick={()=>setMode("orbit")}>Orbit</Button>
          <Button type="button" variant="ghost" className={cameraButton} aria-pressed={mode==="top"} onClick={()=>setMode("top")}>Top</Button>
          <Button type="button" variant="ghost" className={cameraButton} aria-pressed={mode==="walk"} onClick={resetWalk}>Entrance</Button>
        </div>
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="secondary"
            className="h-11 bg-card/95 hover:bg-card text-foreground shadow-sm border border-border"
            onClick={()=>isFullscreen ? exitFullscreen() : enterFullscreen()}
          >
            {isFullscreen ? <Minimize2 className="size-4" aria-hidden="true" /> : <Maximize2 className="size-4" aria-hidden="true" />}
            {isFullscreen ? "Exit" : "Full Screen"}
          </Button>
          <SheetTrigger render={<Button type="button" variant="default" className="h-11 shrink-0 shadow-sm" />}>
            <SlidersHorizontal aria-hidden="true" />
            Customize<span className="sr-only"> 3D</span>
          </SheetTrigger>
        </div>
      </div>
      {mode==="chair" && (
        <button
          type="button"
          onClick={()=>setMode("walk")}
          className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 rounded-full border border-white/25 bg-ink/85 px-4 py-2 text-xs font-medium text-ivory shadow-lg backdrop-blur-sm hover:bg-ink cursor-pointer"
        >
          Press <kbd className="mx-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px]">E</kbd> to stand up
        </button>
      )}
      {mode==="walk" && nearestSeat && (
        <button
          type="button"
          onClick={()=>pickSeat({ tableId: nearestSeat.id, index: 0 })}
          className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 rounded-full border border-white/25 bg-ink/85 px-4 py-2 text-xs font-medium text-ivory shadow-lg backdrop-blur-sm hover:bg-ink cursor-pointer"
        >
          Press <kbd className="mx-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px]">E</kbd> to sit at {nearestSeat.label}
        </button>
      )}
      {isFullscreen && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-50 rounded-lg border border-white/20 bg-ink/80 px-3 py-1.5 text-xs text-ivory/90 backdrop-blur-sm">
          Move mouse to look · WASD to walk · Press <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px]">ESC</kbd> to exit
        </div>
      )}
      <SheetContent side="right" showCloseButton={false} className="bg-card data-[side=right]:w-[min(27rem,calc(100vw-1rem))] data-[side=right]:sm:max-w-none">
        <SheetHeader className="relative shrink-0 border-b border-border py-4 pr-16">
          <SheetTitle>Customize 3D venue</SheetTitle>
          <SheetDescription>Change the look without editing the 2D plan.</SheetDescription>
          <SheetClose render={<Button type="button" variant="ghost" size="icon" className="absolute right-3 top-3 size-11" />}>
            <X aria-hidden="true" /><span className="sr-only">Close customization</span>
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
    <section className={panelSection} aria-label="Mandap presets">
      <h3 className={panelHeading}>Mandap presets</h3>
      <StyleSelect label="Mandap previews" value={previewId} onChange={next=>applyMandap(next)} disabled={!mandap}>
        <StyleOption value="" disabled>Choose an approved view</StyleOption>
        {mandapPreviews.map(([group,items])=><SelectGroup key={group}><SelectLabel>{group}</SelectLabel>
          {items.map(item=><StyleOption value={item.id} key={item.id}>{item.label}</StyleOption>)}
        </SelectGroup>)}
      </StyleSelect>
      {preview&&mandap&&<>
        {preview.views.length>1&&<StyleSelect label="View angle" value={viewAngle} onChange={next=>reframeMandap(preview.id,next)}>
          {preview.views.map(([id,text])=><StyleOption key={id} value={id}>{text}</StyleOption>)}
        </StyleSelect>}
        <Button type="button" variant="outline" className="h-11" onClick={()=>reframeMandap(preview.id,viewAngle)}>Reset framing</Button>
        <Button type="button" variant="outline" className="h-11" onClick={()=>applyMandap(preview.id,viewAngle)}>Reload approved setup</Button>
        <span className="text-xs text-muted-foreground">{isApprovedCameraLayout(venue)?"Reference camera framing":"Framing adapted to your stage"}</span>
      </>}
      {!mandap&&<span className="text-xs text-muted-foreground">Requires the S1 stage in your 2D plan.</span>}
    </section>
    <section className={panelSection} aria-label="Venue styling">
      <h3 className={panelHeading}>Venue styling</h3>
      <StyleSelect label="Reference look" value={preset??reference??""} onChange={next=>applyReference((next||undefined) as ScenePreset|undefined)}>
        <StyleOption value="">Match venue setting</StyleOption><StyleOption value="gilded-ceremony">Gilded Ceremony</StyleOption>
        <StyleOption value="floral-garden-day">Floral Garden · Day</StyleOption>
        <StyleOption value="open-ground-day">Open Ground · Day</StyleOption><StyleOption value="evening-lawn">Garden by day / lawn reception at night</StyleOption><StyleOption value="manual">Own settings</StyleOption>
      </StyleSelect>
      <StyleSelect label="Venue" value={setting} onChange={next=>changeSetting(next as Setting)}>
        <StyleOption value="hall">Banquet hall</StyleOption><StyleOption value="lawn">Garden lawn</StyleOption><StyleOption value="open">Open ground</StyleOption>
      </StyleSelect>
      <StyleSelect label="Theme" value={theme} onChange={next=>setTheme(next as Appearance)}>
        {Object.entries(themes).map(([id,name])=><StyleOption key={id} value={id}>{name}</StyleOption>)}
      </StyleSelect>
      <StyleSelect label="Lighting" value={lighting} onChange={next=>setLighting(next as "day"|"night")}>
        <StyleOption value="day">Day</StyleOption><StyleOption value="night">Night</StyleOption>
      </StyleSelect>
      <StyleSelect label="Ground surface" value={ground??(setting==="hall"?"carpet":"grass")} onChange={next=>setGround(next as Surface)}>
        <StyleOption value="wood">Wood</StyleOption><StyleOption value="grass">Grass</StyleOption><StyleOption value="stone">Stone</StyleOption><StyleOption value="carpet">Carpet</StyleOption>
      </StyleSelect>
      <StyleSelect label="Buffet" value={buffet} onChange={next=>setBuffet(next as "classic"|"minimal")}>
        <StyleOption value="classic">Draped</StyleOption><StyleOption value="minimal">Modern</StyleOption>
      </StyleSelect>
      <StyleSelect label="Stage look" value={stageLook} onChange={next=>setStageLook(next)}>
        {stageOptions()}
      </StyleSelect>
      {mandap&&<StyleSelect label="S1 stage setup" value={stageLooks[mandap.id]??"theme"} onChange={next=>changeObjectStage(mandap.id,next)}>
        {stageOptions(true)}
      </StyleSelect>}
      {setting!=="hall"&&(reference??"evening-lawn")==="evening-lawn"&&<StyleSelect label="Stage use" value={stageRole} disabled={!!(mandap&&stageLooks[mandap.id])} onChange={next=>setStageRole(next as "ceremony"|"reception")}>
        <StyleOption value="ceremony">Ceremony Mandap</StyleOption><StyleOption value="reception">Reception Stage</StyleOption>
      </StyleSelect>}
      {setting!=="hall"&&(reference??"evening-lawn")==="evening-lawn"&&
        <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" checked={showArches} onChange={e=>setShowArches(e.target.checked)}/> Pathway arches</label>}
    </section>
    <section className={panelSection} aria-label="Seats and dining">
      <h3 className={panelHeading}>Seats and dining</h3>
      <StyleSelect label="Inspect table" value={table?.id??""} onChange={next=>{setSelected(next);setSeat(undefined);setSeatIndex(0);}}>
        <StyleOption value="">Choose a table</StyleOption>{tables.map(o=><StyleOption key={o.id} value={o.id}>{o.label??o.id}</StyleOption>)}
      </StyleSelect>
      {table&&<>
        <StyleSelect label="Seat viewpoint" value={seatIndex} onChange={next=>{
          const index=Number(next);
          setSeatIndex(index);
          if(mode==="chair")setSeat({tableId:table.id,index});
        }}>
          {Array.from({length:seatCount},(_,i)=><StyleOption key={i} value={String(i)}>
            {table.shape!=="seat"&&i<(table.wheelchairSpots??0)?"Wheelchair spot ":"Seat "}{i+1}
          </StyleOption>)}
        </StyleSelect>
      </>}
      {tables.length>0&&<StyleSelect label="Table to style" value={diningTarget} onChange={next=>setDiningTarget(next)}>
        <StyleOption value="">Match inspection</StyleOption>{tables.filter(o=>o.shape!=="seat").map(o=><StyleOption key={o.id} value={o.id}>{o.label??o.id}</StyleOption>)}
      </StyleSelect>}
      {diningTable&&diningTable.shape!=="seat"&&<>
        <StyleSelect label="Table theme" value={dining[diningTable.id]?.table??""} onChange={next=>changeFinish("table",next)}>
          <StyleOption value="">Match venue</StyleOption>{Object.entries(themes).map(([id,name])=><StyleOption key={id} value={id}>{name}</StyleOption>)}
        </StyleSelect>
        {Math.max(0,(diningTable.seats??4)-(diningTable.wheelchairSpots??0))>0&&
        <StyleSelect label="Chairs theme" value={dining[diningTable.id]?.chair??""} onChange={next=>changeFinish("chair",next)}>
          <StyleOption value="">Match table</StyleOption>{Object.entries(themes).map(([id,name])=><StyleOption key={id} value={id}>{name}</StyleOption>)}
        </StyleSelect>}
        <StyleSelect label="Tabletop" value={centres[diningTable.id]??"flowers"} onChange={next=>setCentres(s=>({...s,[diningTable.id]:next==="water"?"water":"flowers"}))}>
          <StyleOption value="flowers">Flowers</StyleOption><StyleOption value="water">Water bottles</StyleOption>
        </StyleSelect>
        {centres[diningTable.id]!=="water"&&<StyleSelect label="Fresh flower study"
          value={tableStudy??""} onChange={next=>{
            const value=next as Study|"";
            setStudies(old=>({...old,[diningTable.id]:value||undefined}));
          }}>
          <StyleOption value="">Off · existing flowers</StyleOption><StyleOption value="study-rose">Layered rose</StyleOption>
          <StyleOption value="study-tulip">Tall tulip</StyleOption><StyleOption value="study-marigold">Ruffled marigold (genda)</StyleOption>
        </StyleSelect>}
      </>}
    </section>
    <section className={panelSection} aria-label="Object styling">
      <h3 className={panelHeading}>Style an individual object</h3>
        <StyleSelect label="Object" value={styledObject?.id??""} onChange={next=>setInspected(next)}>
          <StyleOption value="">Choose an object</StyleOption>
          {venue.objects.map(o=><StyleOption value={o.id} key={o.id}>{o.label??o.id}</StyleOption>)}
        </StyleSelect>
        {styledObject&&<StyleSelect label="Object theme"
          value={objectThemes[styledObject.id]??""} onChange={next=>changeObjectTheme(styledObject.id,next)}>
          <StyleOption value="">Match the venue</StyleOption>{Object.entries(themes).map(([id,name])=><StyleOption key={id} value={id}>{name}</StyleOption>)}
        </StyleSelect>}
        {canStyleStage&&<StyleSelect label="This stage setup"
          value={stageLooks[styledObject.id]??"theme"} onChange={next=>changeObjectStage(styledObject.id,next)}>
          {stageOptions(true)}
        </StyleSelect>}
    </section>
          <section className={panelSection} aria-label="Plan overlays">
            <h3 className={panelHeading}>Plan overlays</h3>
      <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" disabled={!plan} checked={heatmap} onChange={e=>setHeatmap(e.target.checked)}/> Warmth overlay</label>
      <label className="flex items-center gap-2 pb-1 text-xs"><input type="checkbox" disabled={!plan} checked={accessResult} onChange={e=>setAccessResult(e.target.checked)}/> Wheelchair access result</label>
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
      Oak Tree by <a href="https://vinish.dev/free-3d-models/trees#oak-tree">vinish.dev</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Adapted for Samaroh.
    </details>}
          </section>
        </div>
      </SheetContent>
    </Sheet>
    {(table||sangeet&&hasDance||mode==="walk")&&
      <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-wrap items-end justify-between gap-2 sm:inset-x-3 sm:bottom-3">
        <div className="pointer-events-auto flex flex-wrap gap-1" role="group" aria-label="Additional camera views">
          {table&&<Button type="button" variant="outline" className="h-11 bg-card" aria-pressed={mode==="chair"}
            onClick={()=>pickSeat({tableId:table.id,index:seatIndex})}>Seat view</Button>}
          {sangeet&&hasDance&&<Button type="button" variant="outline" className="h-11 bg-card" onClick={viewSangeet}>Sangeet Zone</Button>}
        </div>
        {mode==="walk"&&<div className="pointer-events-auto inline-flex gap-0.5 rounded-xl border border-border bg-card/95 p-0.5 shadow-sm" role="group" aria-label="Walk controls">
          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Look left" title="Look left" onClick={()=>setLookOffset(s=>s+Math.PI/12)}><ChevronLeft aria-hidden="true" /></Button>
          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Step forward" title="Step forward" onClick={()=>moveWalk(1,0)}><ChevronUp aria-hidden="true" /></Button>
          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Step back" title="Step back" onClick={()=>moveWalk(-1,0)}><ChevronDown aria-hidden="true" /></Button>
          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Look right" title="Look right" onClick={()=>setLookOffset(s=>s-Math.PI/12)}><ChevronRight aria-hidden="true" /></Button>
        </div>}
      </div>}
  </section>;
}
