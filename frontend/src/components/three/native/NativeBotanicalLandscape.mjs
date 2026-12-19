import { useLayoutEffect, useMemo } from "react";
import { jsx, jsxs, Fragment } from "react/jsx-runtime";
import { BufferGeometry, Float32BufferAttribute, DoubleSide } from "three";
import { buildBotanicalLandscape } from "./botanicalLandscape.mjs";
import { createBotanicalAtlas } from "./botanicalMaterials.mjs";
import { splitRoutedWalkway } from "./venueRoutes.mjs";

export function botanicalProtection(venue){
    const w=venue.width,d=venue.depth, zones=[];
    for(const obj of venue.objects){
        // Outside placements can be imported even if uncommon in the editor.
        // Gates/open sides protect their approach on both sides of the perimeter.
        if(obj.type==="gate"||obj.type==="open_side"){
            const x=obj.x,z=obj.y, r=Math.hypot(obj.w??2,obj.d??.7)/2+2.05;
            if(Number.isFinite(x+z+r))zones.push({x,z,radius:r});
        }
        if(obj.type==="parking"||obj.type==="path")for(const p of splitRoutedWalkway(obj)){
            const x=p.x,z=p.y, a=(p.rotation??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
            const hw=Math.max(.025,(p.w??2)*.5)+.4,hd=Math.max(.025,(p.d??2)*.5)+.4;
            const rx=Math.abs(c)*hw+Math.abs(s)*hd,rz=Math.abs(s)*hw+Math.abs(c)*hd;
            if(Number.isFinite(x+z+rx+rz)&&(x-rx<0||x+rx>w||z-rz<0||z+rz>d))zones.push({x,z,hw,hd,c,s});
        }
    }
    return zones;
}
const geometry = (out) => {
    if(!out.p.length)return null;
    const g=new BufferGeometry();
    g.setAttribute("position",new Float32BufferAttribute(out.p,3));
    g.setAttribute("color",new Float32BufferAttribute(out.c,3));
    if(out.uv.length)g.setAttribute("uv",new Float32BufferAttribute(out.uv,2));
    g.computeVertexNormals();g.computeBoundingSphere();return g;
};
export function NativeBotanicalLandscape({venue,setting,night,axis,heroOak=false,leafLighting,branchLighting,showRidges=true}){
    const {width,depth}=venue, protectedKey=JSON.stringify(botanicalProtection(venue));
    const atlas=useMemo(() => createBotanicalAtlas(), []);
    const land=useMemo(()=>{
        const data=buildBotanicalLandscape(width,depth,setting,night,axis,JSON.parse(protectedKey),heroOak);
        return [geometry(data.leaf),geometry(data.bark),geometry(data.terrain)];
    },[width,depth,setting,night,axis,heroOak,protectedKey]);
    useLayoutEffect(()=>()=>land.forEach(r=>r?.dispose()),[land]);
    useLayoutEffect(()=>()=>atlas.dispose(),[atlas]);
    const [leaf,bark,ridge]=land;
    // One alpha-cut draw, one grounded bark draw, and one soft far-ridge draw.
    // No transparent sorting, no per-leaf meshes, no new light or shadow pass.
    return jsxs(Fragment,{children:[
        showRidges&&ridge&&jsx("mesh",{name:"AasanBotanicalHills",geometry:ridge,children:jsx("meshStandardMaterial",{vertexColors:true,side:DoubleSide,roughness:1})}),
        bark&&jsx("mesh",{name:"AasanBotanicalTrunks",geometry:bark,receiveShadow:false,children:jsx("meshStandardMaterial",{
            vertexColors:true,roughness:.98,color:night?"#999590":"#ded6c9",...(branchLighting??{})
        },branchLighting?"bark-moon":"bark")}),
        leaf&&jsx("mesh",{name:"AasanBotanicalLeaves",geometry:leaf,receiveShadow:false,children:jsx("meshStandardMaterial",{
            map:atlas,alphaTest:.33,alphaToCoverage:true,side:DoubleSide,vertexColors:true,roughness:.92,
            color:night?"#a7b2ba":"#e6eadc",...(leafLighting??{})
        },leafLighting?"leaf-moon":"leaf")}),
    ]});
}
