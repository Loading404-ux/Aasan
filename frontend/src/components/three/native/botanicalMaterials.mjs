import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { BOTANICAL_ATLAS_SIZE, hash } from "./botanicalLandscape.mjs";

const crownPalettes = [
    ["#39623a","#507c44","#64894c","#789958","#8ca265"],
    ["#35583a","#4a7448","#5b8855","#729962","#8ea267"],
    ["#354e2c","#44713d","#578647","#668e4e","#78995a"],
    ["#405233","#52643c","#607b47","#778c4f","#889356"],
];
function tint(hex, amount){
    const ch=[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*amount))));
    return `rgb(${ch.join(",")})`;
}
function leaf(ctx,x,y,len,width,yaw,seed,tile){
    const colors=crownPalettes[tile],base=colors[Math.floor(hash(seed+19.7)*colors.length)];
    ctx.save();ctx.translate(x,y);ctx.rotate(yaw);
    const bend=(hash(seed+8)-.5)*width*.52;
    const widthRatio=.76+.35*hash(seed+2);
    const gradient=ctx.createLinearGradient(-.46*width,0,.63*width,-len*.82);
    gradient.addColorStop(0,tint(base,.77));gradient.addColorStop(.55,base);gradient.addColorStop(1,tint(base,1.20));
    ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(0,0);
    if(tile===1){
        // Narrow glossy on lanceolate sprays, with a visible curled tip.
        ctx.bezierCurveTo(-width*.54,-len*.30,-width*.54,-len*.66,bend,-len);
        ctx.bezierCurveTo(width*.43,-len*.66,width*.54,-len*.38,0,0);
    }else{
        ctx.bezierCurveTo(-width*.58,-len*.22,-width*.62*widthRatio,-len*.66,bend,-len);
        ctx.bezierCurveTo(width*.65,-len*.75,width*.65*widthRatio,-len*.26,0,0);
    }
    ctx.closePath();ctx.fill();
    if(tile!==3&&len>11){
        ctx.strokeStyle=tint(base,1.13);ctx.lineWidth=1.15;ctx.beginPath();ctx.moveTo(0,-.6);
        ctx.quadraticCurveTo(bend*.30,-len*.54,bend*.90,-len*.94);ctx.stroke();
        ctx.lineWidth=.67;
        for(let i=0;i<3;i++){
            const h=.29+i*.15;ctx.beginPath();ctx.moveTo(bend*h,-len*h);
            ctx.lineTo((i%2?1:-1)*width*(.24+i*.018),-len*(h+.16));ctx.stroke();
        }
    }
    ctx.restore();
}
function drawSprig(ctx,tile){
    const n=tile===0?12:tile===1?11:tile===2?13:17;
    const twig=[126,233], stroke=tile===3?"#5a6440":"#6b6240";
    for(let j=0;j<n;j++){
        const q=j*8.61+tile*37.12;
        const a=(j/(n-1)-.5)*(tile===2?2.02:tile===3?2.08:2.21);
        const length=tile===3?74+107*hash(q):112+66*hash(q);
        const end=[twig[0]+length*Math.sin(a),twig[1]-length*Math.cos(a)];
        const edge=[twig[0]+(.39+hash(q+9)*.26)*(end[0]-twig[0]),twig[1]+.40*(end[1]-twig[1])];
        const at=(t)=>[(1-t)**2*twig[0]+2*(1-t)*t*edge[0]+t*t*end[0],(1-t)**2*twig[1]+2*(1-t)*t*edge[1]+t*t*end[1]];
        ctx.strokeStyle=stroke;ctx.lineWidth=tile===3?1.12:1.36+hash(q+3)*1.13;
        ctx.beginPath();ctx.moveTo(...twig);ctx.quadraticCurveTo(...edge,...end);ctx.stroke();
        if(tile===3){
            const [x,y]=at(.17);leaf(ctx,x,y,length*.79,4.3+6.4*hash(q+36),a+.17*Math.sin(q),q,tile);
            continue;
        }
        const m=tile===1?13:tile===2?11:12;
        for(let i=0;i<m;i++){
            const v=q+i*5.54,bias=(i%2===0?-1:1),s=(i+.75)/m;
            const [x,y]=at(.10+.89*s);
            const len=(tile===2?20:22)+(tile===1?26:19)*hash(v+22);
            const width=len*(tile===1?.36:.52)*(.77+.29*hash(v+18));
            const spread=.70+.58*hash(v+2);
            leaf(ctx,x,y,len*(.69+.31*Math.sin(Math.PI*s)),width,a+bias*spread+.13*Math.sin(v),v,tile);
        }
        leaf(ctx,...end,tile===1?25:18,tile===1?7:10,a+.09,q+2,tile);
    }
}
export function createBotanicalAtlas(){
    const canvas=document.createElement("canvas");
    const dimension=BOTANICAL_ATLAS_SIZE;
    canvas.width=canvas.height=dimension;
    const ctx=canvas.getContext("2d");
    if(ctx){
        for(let tile=0;tile<4;tile++){
            const i=tile%2,j=1-Math.floor(tile/2);
            ctx.save();ctx.translate(i*256,j*256);
            // Transparent guard bands keep adjacent tile pixels out of the cutout.
            ctx.beginPath();ctx.rect(7,7,242,242);ctx.clip();
            drawSprig(ctx,tile);
            ctx.restore();
        }
    }
    const texture=new CanvasTexture(canvas);
    texture.colorSpace=SRGBColorSpace;texture.wrapS=texture.wrapT=ClampToEdgeWrapping;
    texture.minFilter=LinearMipmapLinearFilter;texture.magFilter=LinearFilter;
    texture.anisotropy=2;
    texture.generateMipmaps=true;return texture;
}

export function paintLowTurf(ctx,size,seed=207.1){
    // Keep the existing mean albedo. Irregular bent strands replace square
    // speckles; pattern disappears naturally through existing mip filtering.
    const colors=["rgba(35,59,33,.24)","rgba(63,82,42,.22)","rgba(133,158,82,.18)",
        "rgba(162,174,102,.12)","rgba(49,71,39,.21)"];
    ctx.lineWidth=1.02;ctx.lineCap="round";
    const step=size/512;
    for(let k=0;k<1050;k++){
        const q=seed+k*2.039, x=hash(q+1)*size,y=hash(q+2)*size,r=(.6+2.4*hash(q+3))*step;
        const head=hash(q+6);
        // A tuft has two or three short curved blades, not visible square pixels.
        for(let i=0;i<2+(head>.60?1:0);i++){
            const theta=TAU_SAFE*hash(q+13+i*4.7);
            const length=(1.9+5.7*hash(q+4+i*1.3))*step;
            const x0=x+(i-1)*r,y0=y+Math.cos(q+i*.65)*.6*r;
            const dx=Math.sin(theta)*length,dy=Math.cos(theta)*length*.84;
            ctx.strokeStyle=colors[Math.floor(hash(q+i*2+21)*colors.length)];
            ctx.beginPath();ctx.moveTo(x0,y0);
            ctx.quadraticCurveTo(x0+dx*.53+r*.53,y0+dy*.41,x0+dx,y0+dy);ctx.stroke();
        }
    }
}
const TAU_SAFE=Math.PI*2;
