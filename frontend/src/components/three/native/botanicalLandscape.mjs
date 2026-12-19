// Exterior visualization only. No planner objects or path geometry are created.
export const BOTANICAL_ATLAS_SIZE = 512;
const TAU = Math.PI * 2;
const LIFT = -0.039;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hash = (n) => {
    const f = Math.sin(n * 72.391 + 12.17) * 39765.2941;
    return f - Math.floor(f);
};
const vec = (x,y,z)=>[x,y,z];
const add = (a,b)=>a.map((n,i)=>n+b[i]);
const scale = (a,s)=>a.map(n=>n*s);
const distance2 = (a,b)=>((a[0]-b[0])**2+(a[2]-b[2])**2);
function length(v) {return Math.hypot(...v)||1;}
function unit(v){return scale(v,1/length(v));}
function cross([a,b,c],[x,y,z]) {return [b*z-c*y,c*x-a*z,a*y-b*x];}
const subtract=(a,b)=>a.map((n,i)=>n-b[i]);
const rgb=(hex)=>[1,3,5].map(i=>{
    const s=parseInt(hex.slice(i,i+2),16)/255;
    return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
const pigment = (hex,n)=>rgb(hex).map(v=>clamp(v*n,0,1));
const batch = () => ({p: [], c: [], uv: []});
function vertex(out,p,c,uv) {
    out.p.push(...p);out.c.push(...c);if(uv)out.uv.push(...uv);
}
function triangle(out,a,b,c,t0,t1=t0,t2=t0){
    vertex(out,a,t0);vertex(out,b,t1);vertex(out,c,t2);
}
function cutout(out,origin,axis,up,span,height,tile,tone){
    const u=(tile%2)*.5,v=Math.floor(tile/2)*.5,gutter=.013;
    const u0=u+gutter,u1=u+.5-gutter,v0=v+gutter,v1=v+.5-gutter;
    const left=scale(axis,-span*.5),right=scale(axis,span*.5),top=scale(up,height);
    const a=add(origin,left), b=add(origin,right), c=add(b,top), d=add(a,top);
    for(const [p,uv] of [[a,[u0,v0]],[b,[u1,v0]],[c,[u1,v1]],[a,[u0,v0]],[c,[u1,v1]],[d,[u0,v1]]])
        vertex(out,p,tone,uv);
}
function branch(out,a,b,r0,r1,seed,main=false){
    const axis=unit(subtract(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.87?[1,0,0]:[0,1,0])),v=cross(axis,u);
    const n=main?8:5;
    const color=(i,h)=>pigment(i%4===1?"#6d5439":"#5e4834",.68+.26*hash(seed+i*2.18)+.12*h);
    const at=(p,r,i)=>add(p,scale(add(scale(u,Math.cos(TAU*i/n)),scale(v,Math.sin(TAU*i/n))),r*(.88+.24*hash(seed+(i%n)*3.71))));
    for(let i=0;i<n;i++){
        const qa=at(a,r0,i),qb=at(a,r0,i+1),qc=at(b,r1,i),qd=at(b,r1,i+1);
        triangle(out,qa,qb,qc,color(i,0),color(i+1,0),color(i,1));
        triangle(out,qb,qd,qc,color(i+1,0),color(i+1,1),color(i,1));
    }
}
function spray(out,p,yaw,width,height,lean,tile,shade){
    const h=Math.sin(lean);
    const axis=[Math.cos(yaw),0,Math.sin(yaw)],up=[-Math.sin(yaw)*h,Math.cos(lean),Math.cos(yaw)*h];
    const tone=clamp(shade,0,1);
    cutout(out,p,axis,up,width,height,tile,[tone,tone,tone]);
}
function plantedShadeTree(leaf,bark,point,seed){
    const {x,z,h,wide,far}=point;
    const ground=vec(x,LIFT,z), swing=(hash(seed+6)-.5)*h*.16;
    const knee=vec(x+swing*.29,h*.36,z+(hash(seed+2)-.5)*.37), fork=vec(x+swing*.60,h*.65,z+.078);
    const crown=vec(x+swing,h*.84,z+.22);
    const thickness=clamp(h*.036,.083,.30);
    branch(bark,ground,knee,thickness*1.28,thickness*.70,seed,true);
    branch(bark,knee,fork,thickness*.70,thickness*.44,seed+1,true);
    branch(bark,fork,crown,thickness*.44,thickness*.12,seed+2);
    if(!far)for(let k=0;k<3;k++){
        const a=k*2.399+seed,reach=thickness*(1.4+.89*hash(seed+k));
        branch(bark,vec(x,h*.055,z),vec(x+Math.cos(a)*reach,LIFT-.02,z+Math.sin(a)*reach),thickness*.30,.012,seed+k);
    }
    const count=far?4:6;
    for(let k=0;k<count;k++){
        const a=k*2.399+(hash(seed)*TAU),f=k/count,entropy=hash(seed+k*41.7);
        const reach=wide*(.51+.38*entropy);
        const py=h*(.61+.23*f+.10*entropy), root=add(fork,[0,-h*(.14-.11*f),0]);
        const mid=[x+swing*.6+Math.cos(a)*reach*.53,py-h*.120,z+Math.sin(a)*reach*.51];
        const tip=[x+swing*.72+Math.cos(a)*reach,py,z+Math.sin(a)*reach];
        branch(bark,root,mid,thickness*.32,thickness*.17,seed+k*3);
        branch(bark,mid,tip,thickness*.17,thickness*.045,seed+k*7);
        const crownWidth=wide*(1.07+.29*entropy)*(far?1.05:1),crownHeight=h*.35;
        for(let j=0;j<(far?3:5);j++){
            const pin=j===0||j===4?mid:tip,c=seed+k*5.3+j*17.3;
            const mount=[pin[0]+(j?0:Math.cos(a)*reach*.24),pin[1]-crownHeight*(j%2?.32:.17),pin[2]];
            spray(leaf,mount,a+(j-1.35)*.95+.31*hash(c),crownWidth*(.84+.29*hash(c+2)),
                crownHeight*(.85+.28*hash(c+3)),(j%2?-.42:.57)+.23*(entropy-.5),j===2?1:0,.79+.25*hash(c+4));
        }
        if(!far&&k%2===1){
            const small=[tip[0]+Math.cos(a+.69)*.32,tip[1]+h*.10,tip[2]+Math.sin(a+.69)*.32];
            branch(bark,tip,small,thickness*.075,.008,seed+k+3);
            spray(leaf,small,a+1.17,crownWidth*.53,crownHeight*.68,.51,0,.91);
        }
    }
    for(let j=0;j<3;j++)spray(leaf,crown,seed+j*1.96,wide*(.76+.12*j),h*.235,.32+j*.12,0,.80+.10*j);
}
const TREE_FORMS=["shade","upright","tiered"];
function rootedAxis(bark,point,lean,width){
    const {x,z,h,seed,far}=point;
    const base=vec(x,LIFT,z), bendX=(hash(seed+29)-.5)*h*lean, bendZ=(hash(seed+47)-.5)*h*lean;
    const knee=vec(x+bendX*.24,h*.39,z+bendZ*.21), peak=vec(x+bendX,h*.97,z+bendZ);
    const girth=clamp(h*width,.063,.26);
    branch(bark,base,knee,girth*1.25,girth*.68,seed,true);
    branch(bark,knee,peak,girth*.68,girth*.10,seed+2,true);
    if(!far) for(let i=0;i<2;i++){
        const a=seed+i*2.49,r=girth*(1.9+.25*hash(seed+i));
        branch(bark,vec(x,h*.035,z),vec(x+Math.cos(a)*r,LIFT-.02,z+Math.sin(a)*r),girth*.33,.009,seed+i);
    }
    return {girth,at(t) {
        const f=t<=.39?t/.39:(t-.39)/.58,a=t<=.39?base:knee,b=t<=.39?knee:peak;
        return a.map((v,i)=>v+(b[i]-v)*f);
    }};
}
// Upright layered branches and long narrow groups, with the lowest third open.
function plantedUpright(leaf,bark,point){
    const {h,wide,seed,far}=point,{at,girth}=rootedAxis(bark,point,.105,.027);
    const n=far?5:8;
    for(let k=0;k<n;k++){
        const f=(k+.30)/n,key=seed+k*17.17,theta=k*2.399+seed;
        const stem=at(.37+.52*f);
        const reach=wide*(.64-.41*f)*(.86+.23*hash(key+7));
        const mid=add(stem,[Math.cos(theta)*reach*.53,h*.067,Math.sin(theta)*reach*.52]);
        const tip=add(stem,[Math.cos(theta)*reach,h*(.125+.043*hash(key+18)),Math.sin(theta)*reach*.86]);
        branch(bark,stem,mid,girth*(.31-.11*f),girth*.141,key);
        branch(bark,mid,tip,girth*.141,.007,key+4);
        for(let j=0;j<(far?2:4);j++){
            const mount=add(j<2?tip:mid,[0,-h*(.049+.018*j),0]);
            spray(leaf,mount,theta+j*1.09,wide*(.78-.41*f)*(.79+.25*hash(key+j)),
                h*(.19+.045*hash(key+j+21)),.18-.22*j,1,.80+.19*hash(key+j+31));
        }
    }
    for(let j=0;j<3;j++)spray(leaf,at(.936),seed+j*2.08,wide*.40,h*.15,.16+j*.09,1,.92);
}
// Umbrella-like tiers stand apart above visible forks instead of a solid crown.
function plantedTiered(leaf,bark,point){
    const {h,wide,seed,far}=point,{at,girth}=rootedAxis(bark,point,.156,.031);
    const count=far?3:4;
    for(let k=0;k<count;k++){
        const key=seed+k*11.21,theta=k*2.399+seed,level=.48+k*.112+.035*hash(key+28);
        const reach=wide*(1.16-.11*k)*(.88+.22*hash(key+4));
        const stem=at(level*.68), fork=add(stem,[Math.cos(theta)*reach*.54,(level+.088)*h-stem[1],Math.sin(theta)*reach*.54]);
        branch(bark,stem,fork,girth*(.54-.065*k),girth*.29,key);
        for(const wing of [-1,1]){
            const angle=theta+wing*(.24+.29*hash(key+wing));
            const tip=add(fork,[Math.cos(angle)*reach*.39,h*(.10+.036*hash(key+wing+9)),Math.sin(angle)*reach*.41]);
            branch(bark,fork,tip,girth*.22,.009,key+wing);
            for(let j=0;j<(far?2:3);j++){
                const mount=add(tip,[(j-1)*Math.cos(angle)*wide*.19,-h*(.035+.033*j),Math.sin(angle)*wide*.12]);
                spray(leaf,mount,angle+wing*j*.96,wide*(.93+.14*hash(key+j)),
                    h*(.155+.049*hash(key+j+8)),j%2===0?.54:-.35,0,.84+.15*hash(key+j+17));
            }
        }
    }
    for(let j=0;j<2;j++)spray(leaf,at(.87),seed+j*1.64,wide*.60,h*.115,.33,0,.89);
}
function plantedTree(leaf,bark,point){
    if(point.kind===1)plantedUpright(leaf,bark,point);
    else if(point.kind===2)plantedTiered(leaf,bark,point);
    else plantedShadeTree(leaf,bark,point,point.seed);
}
// Stable ranks, circulation and addressable tree roots from the approved version.
const sideKinds={
    lawn:[0,2,1,0,0,2,1,0],
    open:[2,0,1,2,0,0,1,2],
    hall:[0,1,0,2,0,1,0,0],
};
const rearKinds={
    lawn:[[2,0,1,0,2,0,1,0,2,0,0,1,0],[0,2,0,1,0,2,0,0,1,0,2,0,1]],
    open:[[2,0,1,2,0,0,1,2,0,1,2,0,0],[0,1,2,0,2,0,1,0,2,0,0,2,0]],
    hall:[[0,1,0,0,2,0,1,0,0,2,0,1,0],[0,1,0,2,0,0,1,0,0,1,2,0,0]],
};
export function buildBotanicalTreeSpecimen(kind,point){
    const leaf=batch(),bark=batch();
    plantedTree(leaf,bark,{...point,kind:TREE_FORMS.indexOf(kind)});
    return {leaf,bark};
}
const outside = (x,z,w,d,r)=>x+r<0||z+r<0||x-r>w||z-r>d;
export function clearOfBotanicalProtectedZone(x,z,margin,zone){
    if(zone.radius!==undefined)return distance2([x,0,z],[zone.x,0,zone.z])>(margin+zone.radius)**2;
    const dx=x-zone.x,dz=z-zone.z;
    const u=Math.abs(dx*zone.c+dz*zone.s)-zone.hw,v=Math.abs(-dx*zone.s+dz*zone.c)-zone.hd;
    return Math.max(0,u)**2+Math.max(0,v)**2>margin**2;
}
function safe(point,w,d,protectedZones) {
    return outside(point.x,point.z,w,d,point.clearance) &&
        protectedZones.every(q=>clearOfBotanicalProtectedZone(point.x,point.z,point.clearance,q));
}
function points(w,d,setting,axis,protectedZones,oak){
    const trees=[],shrubs=[], tall=setting==="open"?1.13:1, hall=setting==="hall";
    const sides=sideKinds[setting]??sideKinds.lawn, rear=rearKinds[setting]??rearKinds.lawn;
    const emit=(dst,p)=>{if(safe(p,w,d,protectedZones))dst.push(p);};
    for(let side of [-1,1]){
        const dir=side<0?0:w;
        for(let i=0;i<8;i++){
            const seed=i*5.17+side*23;
            const h=(3.05+2.20*hash(seed)+(i%3===1?1.05:0))*tall;
            const x=dir+side*(Math.max(h*.90+.27,(hall?4.52:4.36)+.87*hash(seed+5))+(i%3===2?1.15:0));
            emit(trees,{x,z:d*((i+.31)/7.4)-.64+(hash(seed+6)-.5)*1.7,
                h,wide:h*(.43+.076*hash(seed+2)),kind:sides[(i+(side>0?3:0))%sides.length],far:false,clearance:h*.90+.23,seed});
        }
        for(let i=0;i<19;i++){
            const seed=i*27.67-side*43,r=.35+.36*hash(seed), band=(i%3)*.40;
            emit(shrubs,{x:dir+side*(2.5+band+1.3*hash(seed+3)),z:d*((i+.36)/19)+1.8*(hash(seed+6)-.5),
                r,h:r*(.67+.54*hash(seed+7)),clearance:r*1.46,seed});
        }
    }
    for(let row=0;row<2;row++)for(let i=0;i<13;i++){
        const seed=row*203+i*12.14,x=w*((i-.7)/10.65)+(hash(seed+1)-.5)*2.7;
        const z=-(row?22.7:8.9)-4.3*hash(seed+3),h=(3.44+2.6*hash(seed+2)+(i%3===1?.62:0))*tall;
        if((row===0&&Math.abs(x-axis)<(setting==="open"?2.4:5.6))||(oak&&row===0&&Math.abs(x-w*.53)<5.0))continue;
        emit(trees,{x,z,h,wide:h*(row?.45:.51),kind:rear[row][i],far:row>0,clearance:h*.91+.26,seed});
    }
    for(let i=0;i<25;i++){
        const seed=i*15.13+45,x=w*((i-.72)/22.7)+(hash(seed)-.5)*.82,z=-2.6-2.2*hash(seed+1),r=.38+.54*hash(seed+2);
        if(Math.abs(x-axis)<(hall?3.2:5.35))continue;
        emit(shrubs,{x,z,r,h:.34+.74*hash(seed+3),clearance:r*1.62,seed});
    }
    return {trees,shrubs};
}
function plantedShrub(out,point){
    const {x,z,r,h,seed}=point;
    for(let k=0;k<6;k++){
        const angle=k*2.399+seed,rad=r*(.15+.52*hash(seed+k));
        spray(out,[x+Math.cos(angle)*rad,LIFT,z+Math.sin(angle)*rad],angle,r*(1.05+.35*hash(seed+k+20)),
            h*(.55+.44*hash(seed+k+2)),.48+.35*hash(seed+k+8),k%3===1?3:2,.72+.24*hash(seed+k+7));
    }
}
function distantLand(out,w,d,night,setting){
    const n=128, hall=setting==="hall";
    const tones=night?["#31413f","#414d4e","#51636a"]:["#687b59","#818d6d","#9eab91"];
    for(let l=0;l<3;l++){
        const radius=[24,40,63][l], phase=1.33+l*1.16, ground=pigment(tones[l],.67);
        const at=(i,crest)=>{
            const a=TAU*(i%n)/n,s=Math.sin(a),c=Math.cos(a);
            const depth=radius+3.8*Math.sin(a*3+phase)+2.8*Math.sin(a*7+phase*.75)+1.2*Math.cos(a*11-phase);
            const rolling=Math.sin(a*3+phase)*.46+.64*Math.sin(a*6-phase)+.30*Math.cos(a*9+phase)+.19*Math.sin(a*17+phase);
            const scrub= .09*Math.sin(31*a+phase)+.046*Math.cos(53*a-phase);
            const low=smoothly(Math.sin(a*11+phase),-.43,.5);
            const y=crest?(l===0?1.75:2.47+l*.97)+(rolling+scrub+low*.41)*(hall?.58:1.10):LIFT-.05;
            return [w*.5+c*(w*.5+depth),Math.max(crest?.55:-1,y),d*.5+s*(d*.5+depth)];
        };
        for(let i=0;i<n;i++){
            const a=at(i,false),b=at(i+1,false),c=at(i,true),e=at(i+1,true);
            const fade=pigment(tones[l],.89+.1*hash(l*203+Math.floor(i/6)));
            triangle(out,a,b,c,ground,ground,fade);triangle(out,b,e,c,ground,fade,fade);
        }
    }
}
function smoothly(v,a,b){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);}
export function buildBotanicalLandscape(w,d,setting,night,axis=w*.5,protectedZones=[],oak=false){
    const leaf=batch(),bark=batch(),terrain=batch();
    if(!Number.isFinite(w+d+axis)||w<2||d<2)return {leaf,bark,terrain,trees:[],shrubs:[]};
    const roots=points(w,d,setting,axis,protectedZones,oak);
    roots.trees.forEach(p=>plantedTree(leaf,bark,p));
    roots.shrubs.forEach(p=>plantedShrub(leaf,p));
    distantLand(terrain,w,d,night,setting);
    return {leaf,bark,terrain,...roots};
}
