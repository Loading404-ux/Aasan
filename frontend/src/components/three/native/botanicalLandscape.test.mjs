import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { performance } from "node:perf_hooks";
import { botanicalProtection } from "./NativeBotanicalLandscape.mjs";
import { buildBotanicalLandscape, clearOfBotanicalProtectedZone } from "./botanicalLandscape.mjs";
import { createBotanicalAtlas, paintLowTurf } from "./botanicalMaterials.mjs";

const event=JSON.parse(readFileSync(new URL("../../../../../reports/artifacts/event-392.json",import.meta.url),"utf8"));
const seed=event.venue;
const fixture={...seed,objects:seed.objects.map(p=>({...p}))};
const stage=fixture.objects.find(o=>o.type==="stage");
const original=JSON.stringify(fixture);
const count=(g)=>g.p.length/9;
const plan=(venue,setting,night,oak=false)=>buildBotanicalLandscape(venue.width,venue.depth,setting,night,stage?.x,botanicalProtection(venue),oak);

function verify(g,venue,zones){
    assert(g.trees.every(t=>Number.isFinite(t.x+t.h+t.z)&&t.h>0));
    assert(g.trees.every(t=>zones.every(q=>clearOfBotanicalProtectedZone(t.x,t.z,t.clearance,q))));
    assert(g.shrubs.every(t=>zones.every(q=>clearOfBotanicalProtectedZone(t.x,t.z,t.clearance,q))));
    assert(g.trees.length+g.shrubs.length<160);
    assert(g.trees.length>=10,"fixture needs useful layered vegetation");
    for(const key of ["leaf","bark","terrain"]){
        const p=g[key];
        assert.equal(p.p.length%9,0);
        assert.equal(p.p.length,p.c.length);
        assert(p.p.every(Number.isFinite));
        assert(p.c.every(v=>v>=0&&v<=1));
        assert.equal(p.uv.length,key==="leaf"?p.p.length/3*2:0);
        assert(p.uv.every(v=>v>0&&v<1));
        for(let i=0;i<p.p.length;i+=3){
            const [x,y,z]=p.p.slice(i,i+3);
            assert(x<0||x>venue.width||z<0||z>venue.depth,"no foliage in the plan or Hall enclosure");
            assert(y>-.1);
            assert(zones.every(q=>clearOfBotanicalProtectedZone(x,z,0,q)),"no vertices in gate/parking/path");
        }
    }
    assert(g.bark.p.some((v,i)=>i%3===1&&v<-.02));
    assert(count(g.leaf)+count(g.bark)+count(g.terrain)<17500);
    return Object.fromEntries(["leaf","bark","terrain"].map(k=>[k,count(g[k])]));
}

test("deterministic six Day/Night variants preserve the same venue, tables, and footprints",()=>{
    const zones=botanicalProtection(fixture);
    for(const setting of ["open","lawn","hall"]){
        const day=plan(fixture,setting,false),night=plan(fixture,setting,true,setting==="open");
        const modes=[verify(day,fixture,zones),verify(night,fixture,zones)];
        assert.deepEqual(day,plan(fixture,setting,false));
        assert.notDeepEqual(day.terrain.c,night.terrain.c,"night pigment remains scenario-specific");
        assert.deepEqual(day.terrain.p,night.terrain.p,"day/night should not change hill footprint");
        console.log(JSON.stringify({setting,dayTrees:day.trees.length,nightTrees:night.trees.length,triangles:modes}));
    }
    assert.equal(original,JSON.stringify(fixture));
});

test("reserves exterior gates, routed path turns and rotated parking",()=>{
    const custom={width:40,depth:34,objects:[
        {type:"gate",x:0,y:11,w:.4,d:5,rotation:0},
        {type:"path",kind:"aisle",x:0,y:11,w:2,d:6,rotation:0,points:[{x:0,y:11},{x:-6,y:11},{x:-6,y:16}]},
        {type:"parking",x:43,y:19,w:3,d:6,rotation:35},
        {type:"stage",x:20,y:2,w:8,d:4,rotation:0},
    ]};
    const zones=botanicalProtection(custom);
    assert.equal(zones.length,4);
    assert(!clearOfBotanicalProtectedZone(-5.7,13,0,zones[2]));
    assert(!clearOfBotanicalProtectedZone(43,19,0,zones[3]));
    for(const setting of ["open","lawn","hall"])verify(plan(custom,setting,false),custom,zones);
});

test("atlas and grass use curved physical silhouettes and no external download",()=>{
    let operations={};
    const handler={get(_,k){
        if(k==="createLinearGradient")return ()=>({addColorStop(){}});
        return ()=>{operations[k]=(operations[k]??0)+1;};
    },set(){return true}};
    const ctx=new Proxy({},handler);
    const actualDocument=globalThis.document;
    globalThis.document={createElement(name){assert.equal(name,"canvas");return {getContext(){return ctx;}};}};
    try{
        const atlas=createBotanicalAtlas();
        assert.equal(atlas.image.width,512);assert.equal(atlas.image.height,512);
        assert(operations.bezierCurveTo>700,"separate leaf profiles, not rectangles");
        assert.equal(operations.fillRect??0,0,"no opaque-flood rectangles");
        assert.equal(operations.clip,4);
        assert(atlas.generateMipmaps);
        atlas.dispose();
        operations={};paintLowTurf(ctx,512);
        assert(operations.quadraticCurveTo>=2100);
        assert.equal(operations.fillRect??0,0);
    }finally{globalThis.document=actualDocument;}
});

test("fixed fixture local geometry assembly has bounded CPU cost (not FPS)",()=>{
    const records=[],zones=botanicalProtection(fixture);
    for(let i=0;i<3;i++)for(const setting of ["open","lawn","hall"]){
        const start=performance.now();
        buildBotanicalLandscape(fixture.width,fixture.depth,setting,false,stage?.x,zones);
        if(i>0)records.push({setting,milliseconds:+(performance.now()-start).toFixed(1)});
    }
    assert(records.every(x=>Number.isFinite(x.milliseconds)&&x.milliseconds<1000));
    console.log(JSON.stringify({cpuBuildOnly:records}));
});
