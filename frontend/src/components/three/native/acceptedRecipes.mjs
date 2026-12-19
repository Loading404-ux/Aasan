// Exact authored recipes recovered from private Aasan build 69db9c5; no bundled runtime.
// Generation details and provenance are in docs/3D_CONTRACT_REPORT.md.
function getRoundTableRadius(seats) {
    const safeSeats = Math.max(1, seats);
    const derived = Math.round(((safeSeats * 0.75) / (2 * Math.PI)) * 10) / 10;
    return Math.max(0.9, derived);
}

function isSangeetStage(o) {
    return o?.type === "stage" && /\b(?:DJ|VJ|sangeet)\b/i.test(o.label ?? "");
}

function djPlatformParts(w, d) {
    if (!Number.isFinite(w) || !Number.isFinite(d) || w <= 0 || d <= 0)
        return [];
    const p = [];
    const add = (shape, u, y, v, wx, h, dz, color, glow = false) => {
        if (Math.abs(u) + wx / 2 > .500001 || Math.abs(v) + dz / 2 > .500001)
            throw new Error("DJ geometry outside its stage footprint");
        p.push({ shape, p: [u * w, y, v * d], s: [wx * w, h, dz * d], yaw: 0, color, glow });
    };
    const b = (u, y, v, wx, h, dz, c, g = false) => add("box", u, y, v, wx, h, dz, c, g);
    const c = (u, y, v, wx, h, dz, col) => add("cylinder", u, y, v, wx, h, dz, col);
    b(0, .161, -.041, .992, .322, .915, "#383239");
    b(0, .332, -.041, .992, .021, .915, "#574551");
    b(0, .066, .446, .30, .132, .101, "#53505a");
    b(0, .141, .436, .28, .075, .080, "#696471");
    // Backwall is behind the operator, not on the dance floor or behind a settee.
    b(0, 1.426, -.427, .83, 2.302, .095, "#282630");
    b(0, 1.474, -.372, .773, 2.03, .022, "#1c1e2b");
    for (let i = 0; i < 16; i++) {
        const x = (i - 7.5) * .043;
        b(x, 1.54 + .18 * Math.cos(i * .69), -.359, .019, .35 + .78 * (.5 + .5 * Math.sin(i * .83)), .017, i % 3 === 0 ? "#6e7298" : "#71647d", true);
    }
    for (const side of [-1, 1]) {
        const x = side * .424;
        b(x, .63, -.066, .091, .58, .286, "#28262d");
        b(x, 1.284, -.081, .072, .72, .209, "#292735");
        for (const y of [1.11, 1.43])
            add("sphere", x, y, .030, .056, .225, .013, "#575562");
        b(x, 2.766, -.404, .059, .44, .049, "#655b6c");
        b(x, 2.992, -.403, .072, .145, .085, "#39363e");
        b(x, 2.98, -.351, .039, .061, .020, "#baa8c8", true);
    }
    b(0, .772, .045, .479, .849, .445, "#302b36");
    b(0, 1.224, .044, .497, .081, .461, "#615864");
    b(0, .86, .277, .457, .476, .024, "#4a424f");
    for (let i = 0; i < 7; i++)
        b((i - 3) * .054, .862, .294, .036, .132, .014, i % 2 ? "#a58191" : "#7c718d", true);
    for (const x of [-.148, .148]) {
        b(x, 1.285, .056, .139, .041, .198, "#262535");
        c(x, 1.311, .058, .084, .018, .113, "#736979");
        c(x, 1.324, .058, .067, .015, .088, "#343344");
        for (let i = 0; i < 5; i++)
            b(x + (i - 2) * .018, 1.312, .134, .009, .017, .018, i % 2 ? "#a8a0ba" : "#858097");
    }
    b(0, 1.282, .016, .111, .041, .18, "#29281f");
    for (let i = 0; i < 6; i++)
        b((i - 2.5) * .014, 1.317, .038, .009, .028, .018, "#b3a396");
    b(.078, 1.296, -.092, .109, .030, .078, "#a6a0a6");
    b(.078, 1.403, -.121, .109, .204, .026, "#7e747e");
    return p;
}

const aasanOwnerPrivateFlags = Object.freeze(["reference-venue", "venue-photo-pass", "square-guest-linen", "garden-soft-dining", "garden-weighted-detail", "garden-contact-detail", "round-wedding-drape", "round-wedding-drape-v2", "round-wedding-drape-weighted", "round-ivory-separate-layers", "round-ivory-matte-only", "round-ivory-table-florals", "mandap-side-decor", "mandap-florist-wings", "mandap-botanical-tubs", "mandap-botanical-rear", "mandap-theme-floristry", "mandap-day-support-dressing", "mandap-wrapped-trim", "mandap-visible-floristry", "mandap-front-facing-flowers", "garden-living-path", "garden-living-collar", "hall-occupied-envelope", "hall-background-bays", "hall-ground-receiver", "hall-suspended-wedding-decor", "hall-suspended-ivory-depth", "hall-native-downlight", "hall-graphic-surfaces", "hall-layered-linen", "hall-garment-depth", "open-wedding-grove", "open-grove-refined", "open-atmosphere-pass", "open-day-sky-continuity", "open-clear-moon", "open-occupied-moon", "open-rear-lantern-receivers", "open-fitted-surfaces", "native-dining-ivory-flowers", "open-oak-night-recovery", "service-material-pass", "service-station-details", "bf1-rounded-counter", "bf1-quiet-materials", "winter-upholstery", "native-dining-rect-cloth", "native-hall-aligned-pools", "open-fence-returns", "open-corner-wash", "open-morning-day", "owner-floral-start", "hall-under-fixture-v2", "open-fence-rise-v2", "open-corner-local-v2", "open-morning-neutral-v2", "open-fence-wedding-dress-v2", "hall-west-soft-fill-v3", "open-corner-soft-wash-v3", "open-east-pool-soft-v3", "open-day-tailored-fence-v3", "open-fence-grounded-hem-v3", "garden-grounded-fence-v4", "outdoor-clear-morning-v5", "outdoor-moon-canopy-v5", "hall-raised-ceiling-v5", "garden-hem-shadow-v5", "garden-corner-closure-v5", "garden-corner-lights-v5", "garden-clear-night-sky-v5", "garden-s1-fixture-light-v6", "garden-corner-stadium-v6", "garden-stock-chair-round-v6", "garden-stadium-field-v7", "garden-chair-reference-v7", "garden-chair-back-cushion-v8", "outdoor-soft-bright-morning-v8", "garden-stadium-direction-v8", "garden-chair-fitted-panel-v9", "outdoor-clear-late-morning-v9", "garden-stadium-lens-v10", "garden-round-linen-weight-v11", "open-day-s1-royal-mandap-v12", "open-day-s1-architectural-v13", "outdoor-shared-wedding-perimeter-v14", "open-day-s1-apron-seam-v15", "open-day-s1-reference-routing-v16", "shared-ceremony-mandaps-v17", "outdoor-evening-stage-stability-v19", "explicit-reception-finish-v20","explicit-heritage-gateway-v21","open-stadium-banks-v21","hall-practical-face-v21"]);

let aasanOwnerCachedInput, aasanOwnerCachedQuery;

function aasanOwnerFeatureSearch(raw=typeof location==="undefined"?"":location.search){
    if(raw===aasanOwnerCachedInput)return aasanOwnerCachedQuery;
    const q = new URLSearchParams(raw);
    if(q.get("aasan-profile")!=="stock"){
        for(const key of aasanOwnerPrivateFlags)if(!q.has(key))q.set(key,"1");
    }
    const encoded=q.toString();
    aasanOwnerCachedInput=raw;
    return aasanOwnerCachedQuery=encoded?"?"+encoded:"";
}

const __aasanMandapDecor = (() => {
    const G = "mandap-genda-silk", W = "mandap-mogra-silk";
    const species = x => x === G || x === W;
    const organicNames = new Set(["mandapGendaSleeve","mandapMarigold","mandapMogra","mandapTuberose","mandapGatheredSwag","mandapBiasRibbon"]);
    const hasMesh = shape => organicNames.has(shape);
    const colors = shape => ["mandapGendaSleeve","mandapMarigold","mandapMogra","mandapTuberose"].includes(shape);
    const P = Math.PI, T = P * 2;
    const meshes = new Map();
    function mesh(id) {
        if (!hasMesh(id)) return null;
        if (meshes.has(id)) return meshes.get(id);
        const p=[],rgb=[],uv=[],normal=[];
        const softened=id==="mandapGatheredSwag" || id==="mandapBiasRibbon";

        function grid(rows,cols,get) {
            const points = Array.from({length:rows+1},(_,i)=>Array.from({length:cols+1},(_,j)=>get(i/rows,j/cols)));
            const normals = softened ? points.map((row,i)=>row.map((_,j)=>{
                const i0=points[Math.max(0,i-1)][j],i1=points[Math.min(rows,i+1)][j];
                const j0=points[i][Math.max(0,j-1)],j1=points[i][Math.min(cols,j+1)];
                const [ax,ay,az]=i1.slice(0,3).map((n,k)=>n-i0[k]),[bx,by,bz]=j1.slice(0,3).map((n,k)=>n-j0[k]);
                const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,k=Math.hypot(x,y,z)||1;
                return [x/k,y/k,z/k];
            })) : null;
            const vert=(i,j)=>{const q=points[i][j];p.push(...q.slice(0,3));rgb.push(...q.slice(3));uv.push(i/rows,j/cols);if(normals)normal.push(...normals[i][j]);};
            for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
                vert(i,j);vert(i+1,j);vert(i+1,j+1);
                vert(i,j);vert(i+1,j+1);vert(i,j+1);
            }
        }
        if (id === "mandapGatheredSwag") {
            // Adaptive visual mass, soft folds, and a finer rounded silhouette.
            grid(52,12,(u,v)=>{
                const sag=Math.sin(P*u)**1.08, crowd=.19+.81*sag;
                const pleat=(.017*Math.sin(T*(5*u+.19*v))+.011*Math.sin(T*(9*u-.12*v))+.004*Math.sin(T*(16*u+.31*v)))*crowd;
                const bias=.035*(1-2*u)*sag*(.35+.65*v);
                const lower=.18+.47*sag+.034*Math.sin(P*v)*sag;
                return [u-.5,-.45*sag-(v-.46)*lower+pleat+bias,
                    .11*(1-v)*sag+.23*Math.sin(P*v)*crowd+.07*Math.pow(v,3)*sag+pleat*1.44,1,1,1];
            });
        } else if (id === "mandapBiasRibbon") {
            grid(14,18,(u,v)=>{
                const loose=Math.sin(P*v), flare=.20+.80*Math.sin(P*v*.51);
                const furl=(.07*Math.sin(T*(2*u+.28*v))+.025*Math.cos(T*3*u))*flare;
                const tip=.049*v**5*Math.cos(P*(u-.13));
                return [(u-.5)*flare+.125*loose*Math.sin(5*v),.5-v+tip,.20*loose+furl,1,1,1];
            });
        } else if (id === "mandapGendaSleeve") {
            // One opaque, fitted petal mantle per pillar, not an orange tube:
            // 3D lobed blossom crowns and gaps for dark green/brown leaf crevices.
            // Jitter a periodic lattice to avoid stripes or a spiral.
            const columns=15,rows=21;
            const fract=n=>n-Math.floor(n);
            const hash=(a,b,k)=>fract(Math.sin(a*127.1+b*311.7+k*74.7)*43758.5453123);
            const high=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
            grid(48,72,(u,v)=>{
                const angle=T*u, xx=columns*u, yy=rows*v;
                const cx=Math.floor(xx),cy=Math.floor(yy);
                let metric=Infinity,theta=0,variation=0;
                for(let k=cx-1;k<=cx+1;k++) for(let l=cy-1;l<=cy+1;l++) {
                    const wrap=(k+columns)%columns;
                    const dx=xx-(k+.5+.68*(hash(wrap,l,1)-.5)),dy=(yy-(l+.5+.61*(hash(wrap,l,2)-.5)))*.93;
                    const n=Math.hypot(dx,dy)/(1+.18*(hash(wrap,l,4)-.5));
                    if(n<metric){metric=n;theta=Math.atan2(dy,dx);variation=hash(wrap,l,3);}
                }
                const cap=.86+.11*Math.cos(theta*6+variation*8)+.052*Math.sin(theta*11);
                const crown=Math.pow(high(1-(metric/(.66*cap))**2,0,1),.56);
                const taper=high(Math.min(v,1-v)/.095,0,1);
                const rag=.021*Math.sin(angle*7+.5)+.014*Math.cos(angle*11+1);
                const r=(.307+.142*crown+.015*Math.cos(angle*4-v*8)+.012*Math.cos(v*55+angle*6))*(.73+.27*taper)+rag;
                const band=Math.cos(T*(3.0*v+.040*Math.sin(3*angle)+.026*Math.cos(8*angle)))>.63;
                const light=.61+.24*crown+.09*variation;
                const y=v-.5+rag*Math.pow(2*Math.abs(v-.5),7);
                return [r*Math.cos(angle),y,r*Math.sin(angle),light*(band?.91:1),light*(band?.43+.17*variation:.73+.22*variation),light*(band?.47:.31+.33*crown)];
            });
        } else if (id === "mandapMarigold") {
            // A small ruffled flower head: three overlapping rows, alternating
            // broad lobes and recessed folds, growth axis local +Y.
            for(let layer=0;layer<3;layer++) grid(16,2,(u,v)=>{
                const a=T*u+layer*.46, radius=[.48,.39,.27][layer];
                const tooth=.74+.21*Math.cos(a*(5+layer))+.015*Math.sin(a*11);
                const r=radius*(.30+.70*v)*(.65+v*.35*tooth);
                const y=-.26+.17*layer+.22*v+.12*v*Math.cos(a*(5+layer))+.043*Math.sin(a*7);
                const tint=Math.min(.985,.73+.095*layer+.075*Math.sin(a*5+layer)+.07*v);
                return [r*Math.cos(a),y,r*Math.sin(a),tint,tint*.93,tint*.74];
            });
        } else {
            const tube=id === "mandapTuberose";
            // White Jasmine (mogra): blunt waxy lobes; tuberose: longer
            // funnel and wider star rim. Each flower is a petal fan, not a sphere.
            const slips=tube ? [[0,.10,0,0],[-.225,-.13,.08,.42],[.227,-.10,-.05,-.47]]
                : [[-.24,.11,-.08,.85],[.18,.19,.09,-.30],[-.035,-.14,.10,1.33],[.264,-.18,-.04,.64]];
            for(const [dx,dy,dz,angle] of slips) grid(12,2,(u,v)=>{
                const a=T*u+angle,petal=.64+.32*Math.cos(a*(tube?6:5)+angle);
                const r=(tube ? .27:.25)*(.09+.91*v)*(.52+.48*petal);
                const star=Math.cos(a*(tube?6:5)+angle);
                const z=dz+(tube?.32:.19)*v+(.08-.11*v)*r+.043*star*v;
                const t=.66+.29*v+.035*star;
                return [dx+r*Math.cos(a),dy+r*Math.sin(a)*(tube?1.12:1),z,t,t*.986,t*(tube?.865:.91)];
            });
        }
        const out={p,rgb,uv,normal};meshes.set(id,out);return out;
    }

    function parts(w,d,ax,az,beam,id) {
        if(!species(id) || ![w,d,ax,az,beam].every(Number.isFinite) || w<=0 || d<=0) return [];
        const out=[],genda=id===G,fit=Math.min(1,w/3,d/2.25),F=fit;
        const frame="#987242",cord="#6a5839",tie="#b18659",leaf="#59633f";
        const clothA=genda?"#b94d68":"#f7f4eb",clothB=genda?"#dda46e":"#e8e7df";
        const plain=(shape,p,s,color,yaw=0,pitch=0,roll=0,texture)=>out.push({shape,p,s,color,yaw,pitch,roll,glow:false,texture});
        const beamFront=az+.047*F;
        const add=(shape,p,s,c,yaw=0,pitch=0,roll=0,texture)=>plain(shape,p,s,c,yaw,pitch,roll,texture);
        const hook=(a,b,diam,color=cord)=>{
            const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dy,dz);
            if(h>1e-6) add("studyStem",a.map((v,i)=>(v+b[i])*.5),[diam,h+.004*F,diam],color,Math.atan2(dx,dz), Math.atan2(Math.hypot(dx,dz),dy));
        };
        const frond=(x,y,z,s,seed)=>add("leaf",[x,y,z],[s,.038*F,s*.48],leaf,seed*2.39,.20*Math.sin(seed),.29*Math.cos(seed));
        const bloom=(x,y,z,s,k,mode="")=>{ 
            if(genda) add("mandapMarigold",[x,y,z],[s,.87*s,s*.92],["#dfa346","#d37b27","#e7a850","#c47737"][Math.abs(k)%4],k*1.36,1.05+.31*Math.sin(k),k*.73);
            else add(mode==="tube"?"mandapTuberose":"mandapMogra",[x,y,z],[s,(mode==="tube"?1.27:1.05)*s,s],k%3===0?"#f3e7cb":"#f5ead6",.22*Math.cos(k*2.39),.14*Math.sin(k*1.47),.31*Math.sin(k*.93));
        };

        // Nested broad fabric widths read as hanging pleated cloth from gate
        // and chair. Span attachment points meet original lintel and post caps.
        for (const z of [beamFront-.068*F,beamFront+.018*F]) {
            const front=z>beamFront;
            for(const [i,ends] of [[0,[-.995,-.162]],[1,[-.170,.244]],[2,[.237,.995]]]) {
                const [left,right]=ends.map(n=>n*ax),mx=(left+right)*.5;
                const y=beam-(front?.095:.071)*F;
                add("mandapGatheredSwag",[mx,y,z],[right-left,(front?.79:.66)*F,.36*F],front?clothA:clothB,0,0,0,"mandapSilk");
                for(const anchor of [left,right]) hook([anchor,beam,z-.046*F],[anchor,y,z],.026*F,tie);
                if(!front) {
                    const l=(i===1?.41:.61)*F;
                    const x=i===0?-.94*ax:i===2?.94*ax:.13*ax;
                    hook([x,beam,z-.051*F],[x,y-.017*F,z],.015*F,tie);
                    add("mandapBiasRibbon",[x,y-.017*F-l*.5,z+.017*F],[.22*F,l,.13*F],i===1?clothB:clothA,0,0,i===0?.12:i===2?-.10:.035,"mandapSilk");
                }
            }
        }

        // Asymmetrical left/right drops grouped into several broad masses.
        // A central gap preserves couple sightlines; there is no flyaway strand.
        const groups=genda
          ? [[-.89,.74],[-.68,.56],[-.40,.28],[.30,.30],[.66,.45],[.87,.64]]
          : [[-.91,.91],[-.72,.66],[-.50,.43],[-.23,.25],[.32,.36],[.59,.50],[.81,.77],[.92,.66]];
        for(const [[q,drop],gi] of groups.map((g,i)=>[g,i])) {
            const n=genda?(gi===0||gi===5 ? 4:2):(gi===0||gi===6 ? 4:3);
            const groupX=q*ax;
            for(let leg=0;leg<n;leg++) {
                const off=(leg-(n-1)/2)*.107*F, x=groupX+off,
                    z=beamFront+(leg%2?.073:-.001)*F, start=beam-.094*F,
                    length=(drop*(.86+(leg%3)*.20)+.10*Math.sin(gi+leg))*F;
                const side=(leg%2?1:-1)*.026*F, end=[x+side,start-length,z+(leg%2?.022:-.027)*F];
                hook([x,beam,z-.09*F],[x,start,z],.016*F,tie);
                hook([x,start,z],end,genda?.021*F:.024*F);
                const count=Math.max(3,Math.min(10,Math.ceil(length/(.096*F))));
                for(let k=0;k<count;k++) {
                    const h=(k+.46)/count, s=(genda?(gi===0||gi===5?.137:.117):.151)*F*(.96+.17*Math.sin(k*2.39+leg))*(1-.20*h);
                    const xx=x+side*h, yy=start-length*h, zz=z+(end[2]-z)*h;
                    bloom(xx,yy,zz,s,k+gi*19+leg*7,!genda && leg%3===1?"tube":"");
                    if(k===1 || (k%4===0 && h<.82)) frond(xx-.033*F,yy+.009*F,zz,.101*F,k+gi);
                }
            }
        }

        // Two unequal, broken clusters along the supported outer parts of
        // the mandap face. Leave the centre above the pair unfilled. Sized
        // in metres so the detail does not depend on screen size or zoom.
        if (!genda) {
            const palettes = ["#f0e4cf", "#e4c4b3", "#f6ebd6", "#e9dfca"];
            const rails = [[-.973,-.566,.88,-.025],[.49,.97,1,.034]];
            for(const [a,b,full,bend] of rails) {
                const n=Math.max(5,Math.min(15,Math.ceil((b-a)*ax/(.155*F))));
                const rail=(u)=>{
                    const x=ax*(a+(b-a)*u), belly=Math.sin(P*u)**.82;
                    return [x,beam-(.090+.123*belly*full+.018*Math.sin(u*8))*F,az+(.130+.034*belly+bend)*F];
                };
                for(let j=0;j<=n;j++){
                    const t=j/n, [x,y,z]=rail(t);
                    const strength=(.57+.47*Math.sin(P*t)**.81)*full;
                    const seed=j*2.399+(a>0?2.7:0.6);
                    // A joined twig/cord below the beam; the mechanical ties
                    // are placed on the actual lintel every ~0.45 m.
                    if(j<n)hook([x,y,z],rail((j+1)/n),.018*F,"#7b7150");
                    if(j%3===0||j===n)hook([x,beam,az+.014*F],[x,y,z],.019*F,"#8a7754");
                    add("flowerCluster",[x,y+.016*F,z],[.229*F*strength,.159*F*strength,.147*F*strength],
                        palettes[j%palettes.length],.20*Math.sin(seed),.36+.17*Math.sin(seed*.73),.29*Math.cos(seed));
                    if(j%3!==1){
                        const rise=.035*F*Math.sin(seed+.58),offset=.051*F*Math.sin(seed);
                        const head=[x+offset,y+.063*F+rise,z+.014*F];
                        hook([x,y,z],head,.012*F,"#7b7150");
                        bloom(...head,.132*F*strength,j+(a>0?4:0), j%3===0?"tube":"");
                    }
                    if(j%3===1)frond(x,y+.029*F,z-.023*F,.147*F,seed+.74);
                }
                // Short layered drops at two knots, not a full hedge. Their
                // longest tails stay out in the wing of the existing opening.
                for(const [i,t] of (a<0?[.29,.55]:[.59,.77]).entries()){
                    const [x,y,z]=rail(t);
                    for(let k=0;k<3;k++){
                        const start=[x+(k-1)*.075*F,y,z+(k%2?.029:0)*F];
                        const len=(.23+.11*((k+i)%3)+.026*Math.sin(t*7))*F;
                        const end=[start[0]+(.016+.012*Math.sin(k+i))*F,start[1]-len,start[2]+.019*F];
                        hook([x,y,z],start,.015*F,"#716544");hook(start,end,.015*F,"#716544");
                        const heads=Math.max(3,Math.ceil(len/(.106*F)));
                        for(let h=0;h<heads;h++){
                            const s=(h+.49)/heads, v=start.map((q,p)=>q+(end[p]-q)*s);
                            add("flowerCluster",v,[.147*F*(1-.27*s),.121*F*(1-.22*s),.106*F],
                                palettes[(h+k+i)%3],.34*Math.cos(h+k),.47+.13*Math.cos(k+h),.34*Math.sin(h+k));
                        }
                    }
                }
            }
        }

        // Distinct wrapped genda treatment; top and bottom brass/wood remain
        // visible, no big "idli" floral buttons. White uses airy gathered tiebacks.
        const post=Math.min(.22,w*.077,d*.104);
        for(const side of [-1,1]){
            const x=side*ax, z=az;
            if(genda){
                // Thicker short mantle towards the outside rather than reusing a
                // thin thread. A little of the post remains visible above/below.
                const bottom=side<0?.88:1.17, sleeveHeight=side<0?1.40:1.44;
                const sw=Math.min(.46*F,Math.max(.28*F,post*2.15)), depth=sw*.94;
                const front=z+.041*F, middle=bottom+sleeveHeight*.5;
                add("mandapGendaSleeve",[x,middle,front],[sw,sleeveHeight,depth],side<0?"#f7a843":"#eda13e",0,0,0);
                for(const offset of [-1,1]){
                    const y=middle+offset*(sleeveHeight*.5-.045);
                    add("studyStem",[x,y,z],[post*1.80,.059*F,post*1.80],tie);
                    hook([x,y,z],[x+.045*F,y,front],.020*F,tie);
                }
                for(let k=0;k<19;k++){
                    const y=bottom+(k+.61)/20*sleeveHeight;
                    const angle=.60+Math.sin(k*2.39)*.91+(side===1?.6:0);
                    const rad=sw*(.25+.067*Math.sin(k*1.34));
                    const xx=x+Math.cos(angle)*rad, zz=front+Math.sin(angle)*rad;
                    hook([x,y,front],[xx,y,zz],.016*F,cord);
                    bloom(xx,y+.008*F,zz,(.093+.030*Math.sin(k*1.63)**2)*F,k+(side>0?19:0));
                    if(k%5===2)frond(xx+.014*F,y-.031*F,zz,.098*F,k);
                }
                continue;
            }
            const span=.59,origin=2.43,turns=1.12,step=13;
            const route=(f)=>{const a=f*T*turns+side*.42,r=post*.63;return [x+Math.cos(a)*r,origin+span*f,z+Math.sin(a)*r];};
            const wrapA=route(0),wrapB=route(1);
            for(const [idx,r] of [[0,wrapA],[1,wrapB]]) {
                add("studyStem",[x,r[1],z],[post*1.26,.048*F,post*1.26],idx===0?tie:frame);
                hook([x,r[1],z],r,.020*F,tie);
            }
            for(let k=0;k<step;k++){
                const a=route(k/step),b=route((k+1)/step),m=route((k+.5)/step);
                hook(a,b,(genda?.032:.023)*F);
                bloom(...m,(genda?.132:.127)*F,k+(side>0?13:0),genda?"":(k%4===0?"tube":""));
                if(k%5===1) frond(m[0]+.013*F,m[1],m[2]+.017*F,.096*F,k);
            }
        }
        return out;
    }
    const silkCacheKey=()=>"aasan-mandap-thin-silk-v2";
    function thinSilk(shader,chunk){
        const include="#include <lights_physical_pars_fragment>";
        const anchor="reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );";
        if(typeof chunk!=="string" || !shader.fragmentShader.includes(include) || chunk.split(anchor).length!==2) return;
        // Thin, non-clear woven fabric: bounded backside diffuse transmitted
        // from the same shadowed IncidentLight. No additional lights/emissive.
        shader.fragmentShader=shader.fragmentShader.replace(include, chunk.replace(anchor,anchor+
          " float silkBack=max(0.0,-dot(geometryNormal,directLight.direction)); reflectedLight.directDiffuse += 0.16 * silkBack * directLight.color * diffuseBRDF; "));
    }
    return {species,hasMesh,colors,mesh,parts,thinSilk,silkCacheKey};
})();

function weddingWingParts(w,d,day,side){
    const out=[], fit=Math.min(1,w/5,d/3), deck=day?.278:.246, x=side*w*.358, z=d*.19;
    const put=(shape,p,s,color,yaw=0,pitch=0,roll=0,texture)=>out.push({shape,p,s,color,yaw,pitch,roll,texture,glow:false});
    // Low grounded trough and independent gathered band trace the stage wing,
    // leaving the central step and couple sightline clear.
    const botanical=typeof location !== "undefined" && new URLSearchParams(aasanOwnerFeatureSearch()).get("mandap-botanical-tubs")==="1";
    if(!botanical){
    put("box",[x,deck+.057,z],[w*.168,.114,d*.15],day?"#a16745":"#9f7358");
    put("box",[x,deck+.117,z],[w*.173,.018,d*.156],"#b89265");
    put("box",[x,deck+.132,z],[w*.15,.026,d*.132],"#66704d");
    }
    const front=d*(day?.419:.416);
    const zf=front-.023*fit;
    for(let i=0;i<11;i++){
        const u=i/10, xx=side*w*(.238+.224*u), sag=Math.sin(Math.PI*u)**2;
        const lower=.072+.045*(1-sag);
        put("box",[xx,(deck+lower)*.5,zf+.012*fit*Math.cos(i*1.57)],[w*.023,deck-lower,.042*fit],i%3===0?"#ceb18b":"#e9d5b4",0,0,0,"linen");
        put("box",[xx,lower+.005,zf+.013*fit*Math.cos(i*1.57)],[w*.023,.018,.047*fit],i%2?"#c79052":"#b17b44");
    }
    if(botanical){out.push(...wingBotanyParts(w,d,day,side));return out;}
    for(let i=0;i<19;i++){
        const u=i/18, xx=x+(u-.5)*w*.146, zz=z+fit*.12*Math.sin(i*2.31);
        const v=Math.sin(u*Math.PI)**.68;
        const y=deck+.22+fit*(.12*v+.065*(.5+.5*Math.sin(i*2.11+side)));
        const dx=.06*fit*Math.cos(i*1.85), dz=.026*fit*Math.sin(i*1.37), dy=y-deck-.133;
        put("cylinder",[xx+dx/2,deck+.133+dy/2,zz+dz/2],[.013,Math.hypot(dx,dy,dz),.013],"#627356",Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));
        const tint=i%7===0?"#a75a4d":i%4===0?"#e9dec5":i%3===0?"#db9342":"#e5ac64";
        put("flowerCluster",[xx+dx,y,zz+dz],[.122*fit,.083*fit,.097*fit],tint,i*2.4,.23*Math.sin(i));
        put("leaf",[xx,y-.042,zz-.014],[.135*fit,.035,.068*fit],i%3?"#657849":"#516344",i*2.4,.16*Math.sin(i));
    }
    return out;
}

function rearGardenBotanyRequested() {
    if(typeof location==="undefined")return false;
    const q=new URLSearchParams(aasanOwnerFeatureSearch());
    return ["reference-venue","mandap-side-decor","mandap-florist-wings","mandap-botanical-tubs","mandap-botanical-rear"]
        .every(key=>q.get(key)==="1");
}

function rearGardenBotany(w,d,day,side) {
    const fit=Math.min(1,w/6,d/3.4), out=[];
    const tint=["#45553d","#687b51","#75845b","#505d43"];
    const mix=(A,B,t)=>A.map((a,i)=>a+(B[i]-a)*t);
    const vec=(A,B)=>B.map((b,i)=>b-A[i]);
    const push=(shape,p,s,color,yaw=0,pitch=0,roll=0)=>out.push({shape,p,s,color,yaw,pitch,roll,glow:false});
    const axis=(shape,p,s,c,[x,y,z],roll=0)=>push(shape,p,s,c,Math.atan2(x,z),Math.atan2(Math.hypot(x,z),y),roll);
    function stalk(A,B,r,c) {
        const v=vec(A,B);
        axis("studyStem",mix(A,B,.5),[r*fit,Math.hypot(...v)+.0034*fit,r*fit],c,v);
    }
    if(day){
        // Previously two partly overlapping rear dressings. This one small potted arrangement
        // stands on the existing deck and keeps a gap behind the native ceremony seat/chair.
        const x=side*(w*.309+.014*fit),z=-d*.366+.042*fit,y=.278,h=(side<0?.218:.182)*fit;
        const r=(side<0?.092:.107)*fit, soil=y+h*.74;
        push("wing-bot-ceramic",[x,y,z],[r*2.95,h,r*2.69],side<0?"#786657":"#92745e");
        push("wing-bot-soil",[x,soil,z],[r*1.98,.037*fit,r*1.66],"#564637");
        const seed=side<0?1.32:3.62;
        for(let i=0;i<9;i++){
            const a=i*2.399+seed,dx=Math.cos(a),dz=Math.sin(a),size=fit*(.116+.072*(.5+.5*Math.sin(i*2.23+seed)));
            const base=[x+dx*r*.83,soil+.004*fit,z+dz*r*.63];
            axis("wing-bot-leaf",base,[size,size,size],tint[i%4],
                 [dx*.69,.28+.22*Math.sin(i*.71)**2,dz*.61+.16],a*.36);
        }
        for(let i=0;i<(side<0?7:6);i++){
            const a=i*2.399+seed,dx=Math.cos(a),dz=Math.sin(a),u=.5+.5*Math.cos(i*2.17+seed);
            const root=[x+r*.37*dx,soil-.004*fit,z+r*.53*dz];
            const mid=[x+r*.91*dx,soil+(.079+.046*u)*fit,z+r*.73*dz+.009*fit];
            const tip=[x+r*(1.05+.31*u)*dx,soil+(i===0?.284:.158+.093*u)*fit,z+r*.99*dz+.034*fit];
            stalk(root,mid,.008,tint[i%2]);stalk(mid,tip,.006,tint[i%4]);
            const l=fit*(.084+.042*u);
            axis("wing-bot-leaf",mid,[l,l,l],tint[(i+2)%4],[dx,.36,dz+.14],.39*Math.sin(a));
            const genda=i%4===2,s=fit*(genda?.084+.018*u:.102+.034*u),mode=i%2?"a":"b";
            axis("wing-bot-"+(genda?"genda-":"rose-")+mode,tip,[s,s,s],genda?"#c28f54":i%3?"#e1c2ae":"#e8dabe",
                [dx*.26,1,dz*.35+.25],seed*.27+a*.3);
        }
    }else{
        // Existing Night post is at x=±.379w, z=−.378d; the existing collars have radius .056.
        // A wrap at y=1.39 visibly grounds the florist branches. No orphan hanging particles.
        const x=side*w*.379,z=-d*.378, collar=1.39;
        const wrap=(a)=>[x+.051*Math.sin(a),collar+.013*Math.sin(2*a),z+.051*Math.cos(a)];
        const stages=11;
        for(let i=0;i<stages;i++){
            const A=wrap(2*Math.PI*i/stages),B=wrap(2*Math.PI*(i+1)/stages);
            stalk(A,B,.018,"#a68960");
        }
        const wire=wrap(side*.92), first=[x+side*.064*fit,collar-.053,z+.145*fit];
        stalk(wire,first,.014,"#75674a");
        const path=t=>[first[0]+side*fit*(.047*Math.sin(t*2.27)+.008*t),
            first[1]-(side<0?.49:.40)*fit*t,first[2]+fit*(.044*Math.sin(t*Math.PI)-.037*t)];
        const n=side<0?9:7;
        for(let i=0;i<n;i++){
            const t=i/n,s=(i+1)/n,from=path(t),to=path(s),a=i*2.399+side*.91,dx=Math.cos(a),dz=Math.sin(a);
            stalk(from,to,.012-.004*t,tint[0]);
            const pet=fit*(.082+.044*Math.sin(a)**2), lift=.018+.019*Math.sin(i+1);
            // Offshoots are short and meet continuous vine at their roots.
            const twig=[from[0]+dx*.053*fit,from[1]+lift*fit,from[2]+(.038+.013*dz)*fit];
            stalk(from,twig,.006,tint[i%4]);
            axis("wing-bot-leaf",twig,[pet,pet,pet],tint[i%4],[dx*.79,.42,dz*.43+.4],.57*Math.sin(a));
            if(i<3||i%3===0){
                const head=fit*(.087-.031*t);
                axis(i%4===3?"wing-bot-genda-b":i%2?"wing-bot-jasmine":"wing-bot-rose-b",twig,
                    [head,head,head],i%4===3?"#c19266":i%2?"#e5dbbe":"#dec2ad",[dx*.31,.72,.61+dz*.22],a*.23);
            }
        }
    }
    return out;
}

function aasanCeremonyDetails(w,d,deck,posts,head,look){
    const out=[],fit=Math.min(1,w/6,d/3.4);
    const put=(shape,p,s,color,roll=0,yaw=0)=>{
        if(Math.abs(p[0])+s[0]*.5>w*.4995||Math.abs(p[2])+s[2]*.5>d*.4995)return;
        out.push({shape,p,s,color,roll,yaw,pitch:0,glow:false});
    };
    for(const [x,y,z,wx,wd] of posts){
        const q=Math.sign(x),outZ=z+wd*.5;
        put("day-post-wrap",[x,y,z],[wx+.033*fit,.085*fit,wd+.036*fit],look.tie);
        put("day-post-tail-a",[x+q*.036*fit,y-.244*fit,outZ+.022*fit],[.114*fit,.536*fit,.075*fit],look.short,q*.12);
        put("day-post-tail-b",[x+q*.082*fit,y-.303*fit,outZ+.031*fit],[.079*fit,.615*fit,.046*fit],look.long,q*.19);
        const vol=(q<0?.82:1)*fit;
        put(look.floral,[x-q*.100*fit,y+.045*fit,outZ+.071*fit],[.51*vol,.48*vol,.315*vol],"#ffffff",-q*.19,q*.113);
    }
    // The off-white drops live on the actual fixture/beam nodes and leave
    // the center unfilled. Different drop lengths/node spacing avoid a blanket.
    for(const [i,[x,y,z,h]] of head.entries()){
        const len=h*fit,on=i%2?-1:1;
        put("cylinder",[x,y-len*.5,z],[.014*fit,len,.014*fit],look.tie);
        for(let j=0;j<2+(i%3===0?1:0);j++){
            const size=(.165-.018*j+.04*(i%2))*fit;
            put("open-royal-v17-ivory",[x+on*.018*j*fit,y-len*(.26+.31*j),z+.045*fit],
              [size,size*.91,size*.81],"#ffffff",on*(.15+j*.19),i*.27+j*.32);
        }
    }
    for(const q of [-1,1]){
        const x=w*.353*q,z=d*(q<0?.241:.204),hy=.286*fit;
        put("wing-bot-ceramic",[x,deck,z],[.292*fit,.214*fit,.272*fit],look.pot);
        put("cylinder",[x,deck+.166*fit,z],[.019*fit,.207*fit,.017*fit],"#5c6d4a");
        put("leaf",[x-q*.069*fit,deck+.211*fit,z],[.176*fit,.042*fit,.091*fit],"#6f8054",-.23,q*.42);
        put(look.floral,[x-q*.035*fit,deck+hy,z+.018*fit],[.398*fit,.342*fit,.328*fit],"#ffffff",q*.144,q*.13);
    }
    return out;
}

function aasanCeremonySeat(w,d,deck){
    const sx=Math.min(1,w/6.4),sz=Math.min(1,d/4);
    // Pull the complete earlier native loveseat, not its deck/lanterns. It
    // fits between front center altar and rear dome posts, even on short stages.
    const src=aasanOpenS1PhysicalDeckAndLoveseat({height:deck,width:8.24,rear:-1.965,front:1.68,nose:1.99,landing:.97,stairWidth:2.42,steps:3,stepRise:deck/4});
    const first=src.findIndex(o=>o.shape==="planner-upholstered")-8;
    const seat=src.slice(first).filter(o=>Math.abs(o.p[0])<1.2);
    return seat.map(o=>({...o,p:[o.p[0]*sx,o.p[1],(o.p[2]+.60)*sz-d*.220],s:[o.s[0]*sx,o.s[1],o.s[2]*sz]}));
}

function aasanOpenRoyalV13Dress(w,d,palette){
    const out=[],ax=w*.394,az=d*.335;
    const put=(shape,p,s,color,roll=0,yaw=0)=>out.push({shape,p,s,color,roll,yaw,pitch:0,glow:false});
    for(const q of [-1,1])for(const k of [-1,1])
        put("open-royal-v13-column",[q*ax,1.8265,k*az],[.440,3.097,.440],"#ffffff");
    for(const q of [-1,1]){
        const y=q<0?1.568:1.728,x=q*ax,z=az+.112;
        // Tails hang from the finite wrap that contacts the fluted shaft.
        put("day-post-wrap",[x,y,az],[.333,.101,.345],palette?.long??"#aa806c");
        put("day-post-wrap",[x,y-.023,az],[.348,.024,.352],palette?.tie??"#b28f68");
        put("day-post-tail-a",[x+q*.049,y-.209,z+.067],[.152,.438,.062],palette?.short??"#ddbdad",q*.11);
        put("day-post-tail-b",[x+q*.086,y-.298,z+.077],[.092,.565,.056],palette?.long??"#c89b96",q*.24);
        const arr=q<0?[.73,.58,.38]:[.91,.70,.41];
        put(palette?.floral??"open-royal-v13-floral",[x-q*.104,y+.037,az+.203],arr,"#ffffff",-.24*q,q*.13);
    }
    // Each support y/z intersects the real front lintel face. The side
    // posies are weighted differently so the same botanical stamp isn't
    // repeated in a perfectly horizontal strip.
    [[-.83,.364,.284,-.112],[-.41,.52,.354,-.16],[.04,.746,.416,.11],[.42,.49,.335,.18],[.79,.378,.281,-.05]]
      .forEach(([x,s,h,a],i)=>put(palette?(i%2===0?"open-royal-v17-ivory":palette.floral):"open-royal-v13-floral",[x*ax,3.389-.012*(i%2),az+.081],
        [s,h,.218],"#ffffff",a,(i-2)*.084));
    return out;
}

function aasanOpenS1PhysicalDeckAndLoveseat(p){
    const out=[];
    const put=(shape,q,s,color,texture,roll=0)=>out.push({shape,p:q,s,color,texture,yaw:0,pitch:0,roll,glow:false});
    const box=(x,y,z,w,h,d,c,t)=>put("box",[x,y,z],[w,h,d],c,t);
    const cyl=(x,y,z,w,h,d,c)=>put("cylinder",[x,y,z],[w,h,d],c);
    const silk="#eee0c1", wood="#936f4f", bronze="#9a744d", gold="#c3a16a", ivory="#f2e8d7";
    const deck=(x,w,a,b,fascia=false)=>{
        const body=p.architectural?p.height-.026:.474;
        const Z=fascia&&p.apronSeam?b-.044:b;
        box(x,p.architectural?body*.5:.237,(a+Z)*.5,w,body,Z-a,p.architectural?"#b99e7f":wood);
        box(x,p.architectural?p.height-.013:.487,(a+b)*.5,w,.026,b-a,silk,"linen");
    };
    deck(0,p.width,p.rear,p.landing);
    const wing=(p.width-p.stairWidth)*.5;
    for(const sign of [-1,1]){
        const x=sign*(p.stairWidth*.5+wing*.5);
        deck(x,wing,p.landing,p.front,true);
        if(p.apronSeam){
            const lo=.018,hi=p.height-.033,depth=.055;
            put("open-royal-v13-fascia",[x,(lo+hi)*.5,p.front-depth*.5],
                [wing-.018,hi-lo,depth],"#ffffff");
        }else if(p.architectural){
            // Inset faces remain flush with the physical deck boundaries.
            box(x,.300,p.front-.014,wing-.057,.538,.028,"#dcc7ab");
            box(x,.561,p.front-.013,wing-.043,.052,.026,"#c7a77f");
            box(x,.613,p.front-.016,wing-.028,.040,.032,"#ead5b1");
            box(x,.066,p.front-.012,wing-.037,.093,.024,"#9d8063");
        }
    }
    for(let i=0;i<p.steps;i++){
        const run=(p.nose-p.landing)/p.steps,a=p.landing+i*run,b=a+run,h=p.stepRise*(p.steps-i);
        box(0,(h-.019)*.5,(a+b)*.5,p.stairWidth,h-.019,run,p.architectural?"#b79a75":wood);
        box(0,h-.0095,(a+b)*.5,p.stairWidth,.019,run,"#d1af7f","runner");
        box(0,h-.027,b-.004,p.stairWidth-.063,.012,.008,"#ae8659");
    }
    // One compact carved-frame couple's loveseat. No second box or restored
    // canopy mesh copied with it. Lateral decor stays outside its footprint.
    const y0=p.height,z=-.60;
    for(const q of [-1,1])for(const k of [-1,1]){
        cyl(q*.87,y0+.088,z+k*.301,.075,.176,.081,bronze);
        cyl(q*.87,y0+.029,z+k*.301,.128,.036,.119,wood);
    }
    put("planner-upholstered",[0,y0+.193,z],[2.22,.18,.838],bronze);
    put("planner-upholstered",[0,y0+.276,z+.024],[2.12,.15,.811],gold);
    put("planner-upholstered",[0,y0+.367,z+.03],[1.94,.173,.776],ivory,"linen");
    put("planner-welt",[0,y0+.362,z+.414],[1.89,.027,.014],"#cfbd98","linen");
    put("planner-upholstered",[0,y0+.773,z-.329],[2.14,.632,.170],bronze);
    put("planner-upholstered",[0,y0+.773,z-.272],[1.984,.576,.158],"#ecdccb","linen");
    put("garden-chair-v7-crest",[0,y0+1.070,z-.326],[2.125,.132,.133],gold);
    for(const q of [-1,1]){
        cyl(q*.966,y0+.444,z+.294,.073,.484,.080,wood);
        put("planner-upholstered",[q*.969,y0+.581,z+.045],[.222,.239,.662],gold);
        put("planner-upholstered",[q*.949,y0+.620,z+.061],[.188,.146,.604],ivory,"linen");
        put("planner-upholstered",[q*.599,y0+.540,z-.064],[.370,.304,.146],q<0?"#ad797f":"#c19c8d","linen",q*.16);
        // Reuse subdued brass detail, but outside the sofa and center steps.
        cyl(q*1.62,y0+.048,z-.355,.293,.096,.253,bronze);
        cyl(q*1.62,y0+.185,z-.355,.126,.215,.135,gold);
        cyl(q*1.62,y0+.306,z-.355,.271,.046,.236,gold);
        cyl(q*1.62,y0+.334,z-.355,.224,.020,.202,"#a27c4e");
    }
    return out;
}

function gardenPavilionParts(w, d, openFocal = false, referenceVenueEligibleCeremony = false, sideDecorEligible = false, royalOpen = false, royalArchitecture = false) {
    const ceremonyStudy = referenceVenueEligibleCeremony === true && typeof location !== "undefined" &&
        new URLSearchParams(aasanOwnerFeatureSearch()).get("reference-venue") === "1";
    const canopyDecor = ceremonyStudy ? "mandap-mogra-silk" : "";
    if (!Number.isFinite(w) || !Number.isFinite(d) || w <= 0 || d <= 0)
        return [];
    const out = [], fit = Math.min(1, w / 3, d / 1.7), fibre = "#987242", ivory = "#ebd7b1", milk = "#f3e5cd", mango = "#dc8b2e", saffron = "#c76a26";
    const add = (shape, x, y, z, sx, sy, sz, color, texture, yaw = 0, roll = 0, pitch = 0) => {
        out.push({ shape, p: [x, y, z], s: [sx, sy, sz], color, texture, yaw, roll, pitch, glow: false });
    };
    const box = (x, y, z, sx, sy, sz, c, t) => add("box", x, y, z, sx, sy, sz, c, t);
    const stem = (x, y, z, h, r, col = fibre) => add("cylinder", x, y, z, r, h, r, col);
    const flower = (x, y, z, seed, sz, white = false) => {
        add("flowerCluster", x, y, z, sz * fit, sz * .78 * fit, sz * .72 * fit, white ? (seed % 3 ? milk : ivory) : (seed % 4 ? mango : saffron), undefined, .26 * Math.sin(seed * 2.34), .35 * Math.cos(seed * 1.62));
    };
    if(!royalOpen){
        box(0, .13, -.035 * d, w * .985, .26, d * .91, "#997e60");
        box(0, .269, -.035 * d, w * .985, .018, d * .91, ivory, "linen");
        box(0, .065, d * .443, w * .32, .13, d * .098, "#bd9a72");
    }

    // Optional finish fits inside the established step and deck footprint.
    if (!royalOpen && ceremonyStudy && openFocal && w >= 5 && d >= 2.8) {
        box(0, .1294, d * .443, w * .315, .002, d * .095, "#a98256");
        box(0, .102, d * .490, w * .314, .032, d * .003, "#947144");
        box(0, .209, d * .419, w * .970, .024, d * .002, "#af8c5e");
    }
    const ax = w * .394, az = d * .335, yTop = 3.39;
    if(!royalArchitecture)for (const x of [-ax, ax])
        for (const z of [-az, az]) {
            const postWidth = Math.min(.22, w * .077, d * .104);
            box(x, .37, z, postWidth * 1.3, .19, postWidth * 1.3, "#92794e");
            stem(x, 1.90, z, 2.94, postWidth, "#ab8960");
            // Gathered lengths hug each column; tie and small shoulder posy have a physical support.
            for (let n = 0; n < 7; n++) {
                const a = n * Math.PI * 2 / 7, r = postWidth * .47, h = 2.91;
                stem(x + r * Math.cos(a), 1.92, z + r * Math.sin(a), h, postWidth * .41, n % 3 ? ivory : milk);
            }
            stem(x, 1.52, z, .075, postWidth * 1.47, "#ad772e");
            if (!ceremonyStudy) for (let n = 0; n < 12; n++) {
                const a = n * .74, r = .69 * postWidth;
                flower(x + r * Math.cos(a), 1.72 + n * .105, z + r * Math.sin(a), n, .155);
            }
        }
    for (const z of [-az, az])
        box(0, yTop, z, ax * 2 + .075 * fit, .084, .09 * fit, fibre);
    for (const x of [-ax, ax])
        box(x, yTop, 0, .09 * fit, .084, 2 * az, fibre);
    const nSilk = 6, strip = 2 * ax / nSilk;
    for (let i = 0; i < nSilk; i++)
        add("canopySilk", -ax + (i + .5) * strip, yTop - .098, 0, strip * 1.008, .28, 2 * az, ceremonyStudy && canopyDecor === "mandap-mogra-silk" ? (i % 3 === 1 ? "#eeeae1" : "#f5f3e9") : i % 3 === 1 ? ivory : milk, ceremonyStudy ? "mandapSilk" : "linen");
    // Two scallops on the audience-facing lintel. Adjacent support cords meet at every sample.
    const count = Math.max(13, Math.min(62, Math.ceil(ax * 2 / .13))), zFront = az + .045 * fit;
    const line = (t) => 3.35 - .32 * Math.sin(2 * Math.PI * t) ** 2;
    if (!ceremonyStudy) for (let j = 0; j < count; j++) {
        const t = (j + .5) / count, x = (2 * t - 1) * ax, y = line(t), dx = 2 * ax / count, dy = line((j + 1) / count) - line(j / count);
        add("cylinder", x, y, zFront, .022 * fit, Math.hypot(dx, dy) + .01 * fit, .022 * fit, fibre, undefined, 0, -Math.atan2(dx, dy));
        flower(x, y, zFront, j, Math.min(.19, dx / fit * 1.3), j % 7 < 2);
        if (j % 2 === 0) {
            const l = .14 + .205 * (.5 + .5 * Math.sin(j * 2.04));
            stem(x, y - .5 * l, zFront, l, .012 * fit);
            const n = Math.max(2, Math.ceil(l / .087));
            for (let k = 0; k < n; k++)
                flower(x, y - (k + .5) * l / n, zFront + .01 * fit, j * 7 + k, .105, k === n - 1);
        }
        if (j % 4 === 0)
            add("leaf", x, y + .029, zFront + .041 * fit, .085 * fit, .034, .062 * fit, "#5b6744", undefined, j * .39, 0, .81);
    }
    for (const side of [-1, 1]) {
        const x = side * (ax - .045 * fit), n = Math.max(7, Math.min(24, Math.ceil(2 * az / .18)));
        if (!ceremonyStudy) for (let j = 0; j < n; j++) {
            const z = az * 2 * ((j + .5) / n - .5), l = .18 + .21 * (Math.sin(j * 2.39) + 1) / 2;
            stem(x, yTop - l / 2, z, l, .014 * fit);
            for (let k = 0; k < 3; k++)
                flower(x, yTop - l * (k + .48) / 3, z, j + k, .107, k === 2);
        }
        if(!royalOpen){
            box(side * w * .16, .38, -d * .13, Math.min(.67, w * .17), .205, Math.min(.55, d * .26), "#ad8153");
            box(side * w * .16, .508, -d * .13, Math.min(.68, w * .18), .062, Math.min(.56, d * .27), milk, "linen");
        }
    }
    // Coherent, warm stage silhouette from entrance: roof valance, a fabric
    // backdrop inset behind the priest/couple, and restrained grounded planting.
    if (!ceremonyStudy) box(0, 3.298, az + .018 * fit, 2 * ax, .19, .062 * fit, ivory, "linen");
    for (const sign of [-1, 1]) {
        box(sign * ax, 3.285, 0, .071 * fit, .201, 2 * az, milk, "linen");
        // Each piece spans one sixteenth of the drape, with rounded bias folds.
        // Behind the seating and far from the front head-clearance envelope.
        for (let i = 0; i < (openFocal ? 0 : 15); i++) {
            const xa = sign * ax * (.14 + (i + .5) * .86 / 15);
            const streak = ax * .86 / 15;
            const hem = .35 + .23 * Math.sin(i / 14 * Math.PI / 2);
            const top = 3.223 - .071 * Math.cos(i * Math.PI / 14);
            add("cylinder", xa, (top + hem) * .5, -az + .039 * fit * (i % 2), streak * 1.28, top - hem, .13 * fit, i % 5 === 3 ? ivory : milk);
        }
        const px = sign * w * .407, pz = -d * .406;
        box(px, .278, pz, Math.min(.50, w * .14), .17, Math.min(.30, d * .14), "#82734f");
        for (let i = 0; i < 18; i++) {
            const xx = px + Math.sin(i * 2.39) * Math.min(.15, w * .036), zz = pz + Math.cos(i * 2.39) * Math.min(.085, d * .032), yy = .425 + .20 * Math.sin(i * 1.57) ** 2;
            add("leaf", xx, yy, zz, .21 * fit, .086 * fit, .105 * fit, i % 3 ? "#606443" : "#444e36", undefined, i * 1.39, 0, .57);
            if (i % 5 === 0)
                flower(xx, yy + .05, zz + .018 * fit, i, .106, true);
        }
        // Matching aisle-end arrangements stay inside the stage rather than consuming
        // the passage. The central stair width and existing floor footprint are unchanged.
        const near = sign * w * .382, z = d * .402;
        stem(near, .352, z, .18, Math.min(.22, w * .10, d * .105), "#a48958");
        for (let i = 0; i < 9; i++) {
            const a = i * 2.39, xx = near + .072 * fit * Math.sin(a), zz = z + .055 * fit * Math.cos(a);
            stem(xx, .484 + .012 * (i % 3), zz, .126 + .024 * (i % 3), .013 * fit, "#626544");
            flower(xx, .554 + .024 * (i % 3), zz, i, .125, i % 3 === 0);
        }
    }
    if (openFocal && w >= 5 && d >= 2.8) {
        // A prepared ceremony, not a showroom: the paired low seats and brass
        // grouping all sit behind the front entry zone, within the modeled deck.
        const warm = "#9f5449", warmEdge = "#c19465", wood = "#94704a", brass = "#b78843";
        if (ceremonyStudy) {
            // Tapered visual hierarchy: thin deck mat, two independently framed
            // chairs to either side, quiet central opening and original altar.
            const rw=w*.54, rd=d*.56, z0=-d*.131;
            box(0,.284,z0,rw,.012,rd,"#ac785e","runner");
            box(0,.291,z0,rw*.965,.004,rd*.958,"#c59377","runner");
            for(const side of [-1,1]){
                box(side*rw*.479,.294,z0,.028,.003,rd*.944,"#a27a50","linen");
                box(0,.294,z0+side*rd*.467,rw*.946,.003,.031,"#ac8053","linen");
                if(royalOpen)continue;
                const x=side*w*.182,z=-d*.188,sw=Math.min(w*.139,.92),sd=Math.min(d*.23,.72);
                box(x,.303,z,sw*1.06,.010,sd*1.08,"#6d594d","contact");
                for(const sx of [-1,1])for(const sz of [-1,1]){
                    stem(x+sx*sw*.416,.386,z+sz*sd*.394,.155,.044,"#77583e");
                    stem(x+sx*sw*.416,.322,z+sz*sd*.394,.026,.052,"#9a784c");
                }
                box(x,.467,z,sw*.95,.061,sd*.955,"#826343");
                box(x,.535,z+.016,sw*.878,.075,sd*.844,"#ece0c5","linen");
                box(x,.512,z+sd*.42,sw*.88,.014,.025,"#bc9d77","linen");
                const bz=z-sd*.354;
                for (const sx of [-1,1]) {
                    stem(x+sx*sw*.414,.661,bz,.348,.053,"#8b6a49");
                    stem(x+sx*sw*.414,.831,bz,.031,.057,"#b18a51");
                    box(x+sx*sw*.417,.622,z-.03,.060,.046,sd*.67,"#977650");
                }
                box(x,.728,bz,sw*.828,.207,.067,"#8b6a49");
                box(x,.719,bz+.033,sw*.747,.166,.029,"#dfceaa","linen");
                box(x,.830,bz,sw*.859,.038,.070,"#9b7c53");
            }
        } else {

        const rw = w * .56, rd = d * .57, z0 = -d * .13;
        box(0, .283, z0, rw, .018, rd, "#c48d6d", "runner");
        for (const side of [-1, 1]) {
            box(side * (rw * .5 - .045), .293, z0, .053, .012, rd * .985, warmEdge, "runner");
            box(0, .293, z0 + side * (rd * .5 - .043), rw * .98, .012, .050, warmEdge, "runner");
        }
        // Centerline stays visually open. Both low dressed seats face the aisle.
        for (const side of [-1, 1]) {
            const x = side * w * .163, z = -d * .178, sw = Math.min(w * .125, .83), sd = Math.min(d * .23, .69);
            box(x, .306, z, sw * 1.12, .012, sd * 1.18, "#765742", "contact");
            box(x, .368, z, sw, .118, sd, wood);
            box(x, .468, z + .012, sw * .96, .119, sd * .91, milk, "linen");
            box(x, .530, z + .017, sw * .90, .028, sd * .83, "#d2ad84", "linen");
            box(x, .690, z - sd * .32, sw * .875, .29, .120, ivory, "linen");
            box(x, .434, z + sd * .47, sw * .96, .052, .036, warm, "runner");
            for (const sign of [-1, 1]) {
                box(x + sign * sw * .48, .418, z, .064, .083, sd * .94, warmEdge);
                stem(x + sign * sw * .41, .337, z + sd * .369, .092, .058, wood);
            }
        }
        }
        // Unlit brass decor is a pair of flanks in the royal Open option.
        if(!royalOpen){
        box(0, .311, -d * .285, w * .205, .016, d * .19, "#765742", "contact");
        box(0, .381, -d * .285, Math.min(w * .197, 1.40), .145, Math.min(d * .169, .66), wood);
        box(0, .463, -d * .285, Math.min(w * .193, 1.36), .022, Math.min(d * .165, .63), ivory, "linen");
        for (const sign of [-1, 1]) {
            const x = sign * w * .041, z = -d * .28;
            stem(x, .495, z, .052, .136, brass);
            stem(x, .555, z, .101, .082, brass);
            stem(x, .608, z, .020, .111, "#d8a860");
        }
        stem(0, .507, -d * .308, .071, .243, brass);
        stem(0, .549, -d * .308, .024, .217, "#d8a860");
        for (let j = 0; j < 5; j++) {
            const a = j * 2.39;
            flower(.055 * Math.cos(a), .577, -d * .31 + .049 * Math.sin(a), j, .086, j % 2 === 0);
        }
        }
        // Low rear foliage/flowers occupy only side wings, not the center opening.
        for (const side of [-1, 1]) {
            if(ceremonyStudy && sideDecorEligible && rearGardenBotanyRequested()){
                out.push(...rearGardenBotany(w,d,true,side));continue;
            }
            const z = -d * .366, x = side * w * .309;
            box(x, .34, z, w * .113, .133, d * .13, "#94704a");
            for (let j = 0; j < 17; j++) {
                const xx = x + Math.sin(j * 2.39) * w * .040, zz = z + .092 * Math.cos(j * 2.39), y = .46 + .133 * (.5 + .5 * Math.sin(j * 1.36));
                stem(xx, (y + .39) * .5, zz, y - .39, .013, "#626544");
                add("leaf", xx, y + .025, zz, .148, .058, .099, "#606443", undefined, j * 1.3, 0, .52);
                if (j % 2 === 0)
                    flower(xx, y + .061, zz + .018, j, .121, j % 3 === 0);
            }
        }
    }
    if (openFocal) {
        // One room-like open centre. Cloth has depth and is gathered to the same shafts.
        const panelWidth = Math.min(.78, w * .18), frontZ = az + .033 * fit, backZ = -az;
        for (const side of [-1, 1]) {
            for (const z of [frontZ, backZ]) {
                const edge = side * (ax - panelWidth * .26);
                add("aisleDrape", edge, 1.84, z, panelWidth, 2.95, .48 * fit, milk, "linen", side > 0 ? 0 : Math.PI);
                box(edge, 3.321, z, panelWidth * .94, .055, .08 * fit, ivory, "linen");
                stem(edge + side * .025 * fit, 1.458, z, .064, .104 * fit, "#bc8a46");
                // Ties attach the gathered fabric edge to the solid post.
                const reach = ax - Math.abs(edge);
                add("cylinder", side * (ax - reach * .5), 1.457, z, .034 * fit, Math.hypot(reach, .005), .034 * fit, fibre, undefined, 0, side * Math.PI / 2);
            }
        }
        // Lower broad woven cornice behind the original suspended thread, with a
        // neutral back edge that allows the sky and greenery to read through the opening.
        if (!ceremonyStudy) for(let panel=-1;panel<=1;panel++){
          const width=2*ax/3,pz=frontZ+(.063+.021*Math.abs(panel))*fit;
          add("aisleValance",panel*width,3.152-.032*Math.abs(panel),pz,width*1.004,.50-.055*Math.abs(panel),.31*fit,panel===0?"#eadbc4":"#efdfc5","linen");
        }
        const n = Math.min(56, Math.max(14, Math.ceil(2 * ax / .147)));
        if (!ceremonyStudy) for (let j = 0; j < n; j++) {
            const t = (j + .5) / n, x = 2 * ax * (t - .5), y = 3.11 - .18 * Math.sin(Math.PI * t) ** 1.7, z = frontZ + .092 * fit;
            stem(x, (3.30 + y) * .5, z, 3.30 - y, .016 * fit);
            flower(x, y, z, j, .192, j % 8 === 3);
            if (j % 3 === 1)
                flower(x, y - .101, z - .011 * fit, j * 5, .154, j % 2 === 0);
        }
    }
    if (ceremonyStudy) out.push(...__aasanMandapDecor.parts(w,d,ax,az,yTop,canopyDecor));
    // Tied side-column finials and low deck flowers, not a new canopy.
    if (sideDecorEligible === true && w>=4.8 && d>=2.8 && typeof location!=="undefined" && new URLSearchParams(aasanOwnerFeatureSearch()).get("reference-venue")==="1" && new URLSearchParams(aasanOwnerFeatureSearch()).get("mandap-side-decor")==="1"){
      for(const q of [-1,1]){
        const x=q*ax,z=-az,cm=q<0?"#b47037":"#a9583f";
        stem(x,1.59,z,.064,.20,"#9a6b42");
        for(let i=0;i<7;i++){
          const t=i/6, xi=x-q*(.043+.23*t), yy=1.57-.075*Math.sin(Math.PI*t)-.348*t;
          const xx=x-q*(.043+.23*(t+1/6)), yn=1.57-.075*Math.sin(Math.PI*(t+1/6))-.348*(t+1/6);
          if(i<6)add("cylinder",(xi+xx)/2,(yy+yn)/2,z+.072,.051,Math.hypot(xx-xi,yn-yy)+.018,.038,i%2?"#efe0c9":"#dcb68f","linen",0,-Math.atan2(xx-xi,yn-yy));
          if(i%2===0)flower(xi,yy+.024,z+.113,i+(q>0?4:0),.088,i===6);
        }
        if(new URLSearchParams(aasanOwnerFeatureSearch()).get("mandap-florist-wings")==="1"){out.push(...weddingWingParts(w,d,true,q));continue;}
        const vx=q*(ax-.10),vz=d*.205;
        stem(vx,.293,vz,.036,.185,"#977650");
        stem(vx,.347,vz,.110,.151,"#a97554");
        stem(vx,.416,vz,.043,.169,"#c79b73");
        for(let i=0;i<(q<0?8:11);i++){
          const a=i*2.399,r=.025+.078*Math.sqrt(i/11),dx=Math.sin(a)*r,dz=Math.cos(a)*r,dy=.14+.051*Math.sin(i*1.8);
          add("cylinder",vx+dx/2,.429+dy/2,vz+dz/2,.009,Math.hypot(dx,dy,dz),.009,"#576142",undefined,Math.atan2(dx,dz),0,Math.atan2(Math.hypot(dx,dz),dy));
          flower(vx+dx,.429+dy,vz+dz,i,.085,i%3===0);
          if(i%3===2)add("petal",vx+dx,.487+dy,vz+dz,.044,.028,.044,cm);
        }
      }
    }
    return out;
}

function referenceStageParts(width, depth, look, gardenDay = false, revealGardenBacking = false, sharedFinish = null) {
    if (!Number.isFinite(width) || !Number.isFinite(depth) || width <= 0 || depth <= 0)
        return [];
    const result = [];
    const add = (shape, u, y, v, wx, h, dz, color, glow = false, texture) => {
        if (Math.abs(u) + wx / 2 > .500001 || Math.abs(v) + dz / 2 > .500001)
            throw new Error("Reference stage part exceeds floor footprint");
        result.push({ shape, p: [u * width, y, v * depth], s: [wx * width, h, dz * depth], yaw: 0, color, glow, texture });
    };
    const b = (u, y, v, w, h, d, c, g = false, t) => add("box", u, y, v, w, h, d, c, g, t);
    const c = (u, y, v, w, h, d, m, g = false) => add("cylinder", u, y, v, w, h, d, m, g);
    const f = (u, y, v, w, h, d, m) => add("sphere", u, y, v, w, h, d, m);
    const brass = "#9b733b", lightGold = "#c8a373", pale = "#eadcc1", red = "#872e34", leaf = "#384b38";
    function bloom(u, y, v, seed, color, s = .72) {
        // Petal dimensions are in metres: growing a venue changes bloom density,
        // not the size of an individual blossom.
        s *= Math.min(1, width / 1.3, depth / 1.15);
        for (let k = 0; k < 5; k++) {
            const a = k * 2.399 + seed * .68;
            const localU = u + Math.cos(a) * .018 * s / width, localV = v + .016 * Math.sin(a) * s / depth;
            add("petal", localU, y + .016 * Math.sin(a) * s, localV, .043 * s / width, .030 * s, .038 * s / depth, k % 3 === 0 ? "#aa7459" : color);
            const last = result[result.length - 1];
            last.yaw = a;
            last.pitch = .95 + .19 * Math.sin(seed + k);
        }
        add("leaf", u - .024 * s / width, y + .022 * s, v - .018 * s / depth, .084 * s / width, .026 * s, .065 * s / depth, "#596449");
        const leaf = result[result.length - 1];
        leaf.yaw = .45 * Math.sin(seed);
        leaf.pitch = .83;
    }
    function thread(a, b, color) {
        const dx = (b[0] - a[0]) * width, dy = b[1] - a[1], dz = (b[2] - a[2]) * depth;
        add("cylinder", (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, .015 / width, Math.hypot(dx, dy, dz) + .007, .015 / depth, color);
        const last = result[result.length - 1];
        last.yaw = Math.atan2(dx, dz);
        last.pitch = Math.atan2(Math.hypot(dx, dz), dy);
    }
    const swagPink = "#b9698a", swagIvory = "#ebdfcb";
    if (look === "gilded-ceremony") {
        const finish=sharedFinish?.role==="gilded"?sharedFinish.palette:null;
        b(0, .12, -.054, .986, .24, .89, "#765342", false, "runner");
        b(0, .248, -.054, .988, .016, .885, "#963c39", false, "runner");
        for (let i = 0; i < 3; i++)
            b(0, .042 + i * .032, .455 - i * .026, .27, .080 + i * .068, .083, "#a88964", false, "linen");
        for (const px of [-.407, .407])
            for (const pz of [-.344, .306]) {
                c(px, .308, pz, .121, .096, .142, brass);
                c(px, 1.71, pz, .073, 2.82, .096, lightGold);
                // Fluted shaft meets an angular carved capital; no round topping.
                b(px, 3.105, pz, .088, .083, .109, brass);
                b(px, 3.157, pz, .107, .052, .128, "#aa8252");
                for (let j = 0; j < 12; j++) {
                    const a = j * Math.PI / 6;
                    c(px + .034 * Math.cos(a), 1.70, pz + .044 * Math.sin(a), .012, 2.65, .013, j % 2 ? "#b48c58" : "#8e6638");
                }
                for (const y of [.51, .63])
                    b(px, y, pz, .086, .043, .111, brass);
                // Wedding florals use instanced, compound ruffles on closely wrapped sleeves.
                // Expose short sections of gilded shaft instead of one solid column of colour.
                if(!finish)for (const [lo, hi] of (pz > 0 ? [[.79, 1.49], [1.70, 2.70]] : [[1.84, 2.54]])) {
                    const rx = Math.min(.23, .045 * width), rz = Math.min(.20, .058 * depth), h = hi - lo;
                    c(px, (lo + hi) / 2, pz, 2 * rx / width, h, 2 * rz / depth, "#b86a2e");
                    const rows = Math.ceil(h / .128), cols = 8;
                    for (let row = 0; row < rows; row++)
                        for (let col = 0; col < cols; col++) {
                            const seed = row * cols + col, a = (col + .5 * (row % 2)) * Math.PI * 2 / cols;
                            const fit = Math.min(1, width / 2, depth / 1.5);
                            add("flowerCluster", px + rx * Math.cos(a) / width, lo + (row + .46 + .07 * Math.sin(seed * 2.13)) * h / rows, pz + rz * Math.sin(a) / depth, .19 * fit / width, .16, .095 * fit / depth, (row + col) % 7 === 0 ? "#f4ab42" : (3 * row + col) % 5 === 0 ? "#c76929" : "#df8d2d");
                            result[result.length - 1].yaw = Math.PI / 2 - a;
                        }
                }
            }
        b(0, 3.22, -.025, .986, .17, .86, brass);
        b(0, 3.329, -.025, .955, .060, .82, lightGold);
        b(0, 3.381, -.025, .91, .044, .75, "#ae854d");
        b(0, 3.1, -.018, .906, .056, .756, pale, false, "linen");
        for (let j = 0; j < 13; j++) {
            const u = (j - 6) * .068, sag = .067 + .052 * Math.cos(j * Math.PI / 12);
            b(u, 3.087 - sag / 2, -.018, .064, sag, .745, j % 2 ? "#e6d5b7" : "#cdbd9e", false, "linen");
        }
        const fit = Math.min(1, width / 2, depth / 1.45);
        // Two floral curtains close convincing, layered gaps from normal Walk.
        // Each cluster is a single instanced mesh with multiple modeled petal cups.
        if(!finish)for (let band = 0; band < 2; band++) {
            const v = band ? .302 : .378, count = Math.max(13, Math.min(62, Math.ceil(width * .87 / (band ? .175 : .156))));
            for (let j = 0; j < count; j++) {
                const t = (j + .5) / count, u = (t - .5) * .87;
                const drop = (band ? .17 : .24) + .145 * Math.sin(t * Math.PI * 3) ** 2 + .14 * (.5 + .5 * Math.sin((j + 32 * band) * 2.19));
                c(u, 3.146 - drop / 2, v, .026 * fit / width, drop, .032 * fit / depth, "#c8b593");
                const n = Math.ceil(drop / .116);
                for (let k = 0; k < n; k++) {
                    const y = 3.146 - (k + .5) * drop / n, seed = j * 3 + k * 7 + band;
                    const wx = Math.max(.159, Math.min(.224, width * .93 / count));
                    add("flowerCluster", u, y, v, wx * fit / width, .14, .106 * fit / depth, k === n - 1 && j % 8 === 2 ? "#d5a0a7" : seed % 5 === 0 ? "#e5d2af" : "#f3e7cd");
                    const part = result[result.length - 1];
                    part.yaw = .23 * Math.sin(seed);
                    part.roll = .17 * Math.cos(seed * 2);
                    if (band === 0 && k === 1 && j % 3 === 0) {
                        add("leaf", u, y + .03, v + .043 * fit / depth, .083 * fit / width, .036, .062 * fit / depth, "#687351");
                        const leaf = result[result.length - 1];
                        leaf.pitch = .83;
                        leaf.yaw = seed;
                    }
                }
            }
        }
        if(!finish)for (const [ua, ub, v, sag, isRose] of [[-.407, 0, .410, .40, 1], [0, .407, .410, .40, 1], [-.407, .407, .335, .58, 0]]) {
            const n = Math.max(8, Math.min(62, Math.ceil((ub - ua) * width / .135)));
            const curve = (t) => [ua + (ub - ua) * t, 3.143 - sag * Math.sin(t * Math.PI) ** 1.10, v];
            for (let j = 0; j < n; j++) {
                const a = curve(j / n), q = curve((j + 1) / n), [x, y, z] = curve((j + .5) / n);
                thread(a, q, isRose ? "#9e626a" : "#baa482");
                const stem = result[result.length - 1];
                stem.s[0] = stem.s[2] = .049 * fit;
                const arc = Math.hypot((q[0] - a[0]) * width, q[1] - a[1]);
                add("flowerCluster", x, y, z, Math.min(.28, Math.max(.139, arc * 1.24)) * fit / width, .142, .111 * fit / depth, isRose ? (j % 6 < 4 ? "#ca6888" : "#edb5bf") : (j % 5 === 1 ? "#d298a4" : "#f4e3c6"));
                result[result.length - 1].roll = Math.atan2(q[1] - a[1], (q[0] - a[0]) * width);
                if (j % 5 === 2) {
                    add("petal", x, y + .028, z + .058 * fit / depth, .048 * fit / width, .036, .035 * fit / depth, isRose ? "#f0c2cb" : "#f7eddb");
                    result[result.length - 1].pitch = .91;
                }
            }
            for (const u of [ua, ub])
                b(u, 3.141, v, .015, .094, .023, brass);
        }
        for (const sign of [-1, 1]) {
            for (let n = 0; n < 8; n++) {
                const s = (n - 3.5) * .028;
                b(sign * (.385 + s * .28), 1.91, -.333 + s, .032, 2.62, .027, n % 2 ? "#ccb597" : "#e5d0b7", false, "linen");
            }
            c(sign * .38, .388, .216, .070, .234, .11, "#7f624d");
            for (let n = 0; n < 6; n++) {
                const u = sign * .38 + .019 * Math.sin(n * 2.2), y = .527 + n * .047;
                f(u, y, .226, .042, .065, .052, n % 3 ? leaf : "#6d7851");
                f(u + .015, y + .022, .249, .031, .043, .036, n % 2 ? red : pale);
            }
            if(!finish)b(sign * .166, .399, -.115, .142, .270, .226, "#78583d");
            if(!finish)b(sign * .166, .556, -.115, .149, .061, .225, pale, false, "linen");
        }
        if(finish){
            const posts=[-1,1].map(q=>[q*.407*width,q<0?1.64:1.79,.306*depth,.073*width,.096*depth]);
            const head=[[-.383,.335,.42],[-.305,.333,.29],[-.234,.329,.22],[.239,.333,.24],[.311,.339,.32],[.377,.335,.44]]
                .map(([u,v,l])=>[u*width,3.146,v*depth,l]);
            result.push(...aasanCeremonySeat(width,depth,.256),...aasanCeremonyDetails(width,depth,.256,posts,head,finish));
        }
        c(0, .475, .026, .086, .195, .103, "#9c7d53");
        c(0, .582, .026, .081, .034, .095, "#c49d61");
        f(0, .62, .026, .024, .066, .031, "#e49d42");
    }
    else {
        // A full-width, low pleated skirting, not a high ceremonial platform.
        b(0, .113, -.04, .978, .226, .912, "#a68c70");
        b(0, .235, -.04, .98, .022, .91, "#d4bd9d", false, "linen");
        for (let i = 0; i < 48; i++) {
            const u = (i - 23.5) * .0202;
            b(u, .111, .421, .017, .221, .025, i % 3 === 0 ? "#bea485" : "#ead9c1", false, "linen");
        }
        for (const sign of [-1, 1])
            for (let k = 0; k < 24; k++)
                b(sign * .474, .110, (k - 11.5) * .033, .029, .22, .026, k % 3 === 0 ? "#c4ad90" : "#e4d0b5", false, "linen");
        b(0, .051, .457, .27, .102, .085, "#c1a888", false, "linen");
        b(0, .115, .429, .27, .230, .072, "#d9c6a6", false, "linen");
        const sw = Math.min(.54, 2.39 / width), sd = Math.min(.39, .83 / depth);
        for (const sign of [-1, 1])
            for (const front of [-1, 1])
                c(sign * sw * .378, .314, front * sd * .350, .014, .137, .019, "#665645");
        b(0, .401, 0, sw, .102, sd, "#786a56");
        b(0, .514, .019, sw * .90, .144, sd * .87, "#dfd4c3", false, "linen");
        f(0, .718, -sd * .344, sw * .972, .385, sd * .31, "#d8cdbc");
        for (const sign of [-1, 1]) {
            f(sign * sw * .409, .606, -.004, sw * .212, .247, sd * .98, "#dfd1bb");
            f(sign * sw * .255, .670, -sd * .252, sw * .181, .272, sd * .191, sign > 0 ? "#89a3a0" : "#c8b697");
        }
        for (let row = 0; row < 4; row++)
            for (let i = 0; i < 27; i++) {
                const u = (i - 13) * .0328, v = -.402 + .010 * Math.sin(i * .9 + row);
                const y = .70 + row * .49 + .065 * Math.sin(i * .81 + row * 1.6);
                // The low rear dressing has an irregular opening between
                // linked wings; this only replaces generated decorative backing.
                if(revealGardenBacking && (Math.abs(u)<.205 || (row>=2 && (i+row*3)%5===0)))continue;
                if (!revealGardenBacking && (i + row * 2) % 3 === 0)
                    b(u, y, v, .031, .52, .032, row % 2 ? "#394637" : "#4c5238");
                const rev = (i + row) % 2;
                for (let k = 0; k < 4; k++) {
                    const a = i * 1.94 + k * 2.31, leafU = u + .078 * Math.cos(a) / width, leafZ = v + .105 / depth + .075 * Math.sin(a) / depth;
                    add("leaf", leafU, y + .026 + k * .057, leafZ, .115 / width, .031, .091 / depth, rev ? "#4e6345" : "#647253");
                    const l = result[result.length - 1];
                    l.yaw = a;
                    l.pitch = .89 + .27 * Math.sin(a);
                }
                if ((i + row * 3) % 7 === 0 || Math.abs(u) > .37 && i % 2 === 0) {
                    bloom(u, y + .125, v + .159 / depth, i + row, "#e4dac5", .77);
                    bloom(u + .054 / width, y + .162, v + .179 / depth, i + row + 2, "#e7dccb", .65);
                }
            }
        for (const u of [-.405, .398]) {
            c(u, .405, -.228, .068, .33, .095, "#8c775c");
            for (let i = 0; i < 12; i++) {
                const a = i * 2.39, v = -.20 + .068 * Math.cos(a) / depth;
                add("leaf", u + .079 * Math.sin(a) / width, .55 + i * .019, v, .117 / width, .030, .093 / depth, "#516451");
                const leafTip = result[result.length - 1];
                leafTip.yaw = a;
                leafTip.pitch = .61;
                if (i % 2 === 0)
                    bloom(u + .098 * Math.sin(a) / width, .59 + i * .021, v + .031 / depth, i, "#e0d2b9", .82);
            }
            b(u * .91, .259, -.175, .043, .037, .048, "#73776b");
            b(u * .91, .282, -.173, .023, .018, .025, "#95b7b0", true);
        }
    }
    return result;
}

const cream = "#eadcc8", silk = "#ccb498", brass = "#9e784a", wood = "#594132";

const petal = "#bc7d78", pale = "#e4cec0", leaf = "#4c583d", marigold = "#cc8532";

const AASAN_RECEPTION_FINISH_IDS=Object.freeze([
    "saffron-reception-v4","rose-atelier","heritage-salon","satin-gallery"
]);

function aasanReceptionPush(parts,w,d,g){
    const limitX=w*.499,limitZ=d*.499;
    return (shape,p,s,color,roll=0,yaw=0,texture)=>{
        if(Math.abs(p[0])+s[0]*.5>limitX||Math.abs(p[2])+s[2]*.5>limitZ)return;
        parts.push({shape,p,s,color,yaw,roll,pitch:0,glow:false,...(texture?{texture}:{})});
    };
}

function aasanReceptionSofa(w,d,deck,variant){
    const seats=aasanCeremonySeat(w,d,deck), dark=variant==="satin-gallery"?"#765858":"#9c774c",
        soft=variant==="satin-gallery"?"#e9d9d6":variant==="rose-atelier"?"#efe1cf":"#ede1c3",
        lighter=variant==="satin-gallery"?"#dec8c8":"#e9d8c4";
    return seats.map(o=>({...o,p:[o.p[0],o.p[1],o.p[2]+d*.220],
        color:o.color==="#eee0c1"||o.color==="#f2e8d7"?soft:o.color==="#ecdccb"?lighter:o.color==="#9a744d"?dark:o.color,
        ...((o.shape==="planner-upholstered"&&o.s[1]>.27)?{texture:"linen"}:{})}));
}

function aasanReceptionPlanters(out,w,d,deck,floral,center,colors){
    const put=aasanReceptionPush(out,w,d),fit=Math.min(1,w/6,d/3.4);
    for(const q of [-1,1]){
        const x=q*w*center,z=d*(q<0?.26:.21),S=q<0?fit:.86*fit;
        put("wing-bot-ceramic",[x,deck,z],[.313*S,.229*S,.299*S],colors[0]);
        put("cylinder",[x,deck+.159*S,z],[.017*S,.197*S,.016*S],"#536747");
        put("leaf",[x-q*.077*S,deck+.241*S,z],[.188*S,.048*S,.105*S],"#6c7e52",q*.31,q*.36);
        put(floral,[x-q*.034*S,deck+.309*S,z+.017*S],[.465*S,.315*S,.375*S],"#ffffff",q*.11,q*.15);
        put("leaf",[x+q*.084*S,deck+.256*S,z-.043*S],[.157*S,.050*S,.147*S],"#526644",q*.18);
    }
}

function aasanReceptionDetails(parts,w,d,variant,heritageRefine=false){
    const put=aasanReceptionPush(parts,w,d),fit=Math.min(1,w/6,d/3.4),deck=.318;
    const flowers=variant==="rose-atelier"?"open-royal-v13-floral":variant==="heritage-salon"?"open-royal-v17-marigold":"open-royal-v17-ivory";
    if(variant==="rose-atelier"){
        for(const [k,[x,h,span,z]] of [[-.10,2.36,.568,-.337],[.135,1.95,.468,-.398]].entries()){
            const W=w*span,H=h,Z=z*d,root=deck+.057;
            put("reception-v20-crescent",[w*x,root+H*.5,Z],[W,H,.33*fit],k?"#b59863":"#ae8951");
            for(const q of [-1,1]){
                put("planner-upholstered",[w*x+q*.46*W,deck+.030,Z],[.235*fit,.06,.172*fit],"#92724f");
                put("cylinder",[w*x+q*.46*W,deck+.051,Z],[.112*fit,.057,.115*fit],"#ae8b5b");
            }
            const groups=k?[.18,.257,.31,.67,.728,.779]:[.136,.190,.248,.324,.59,.645,.735,.809];
            for(const [j,v] of groups.entries()){
                const a=Math.PI*v,q=j<3?-1:1,S=fit*(j%3===0?1.11:.88),
                 xx=x*w+.46*W*Math.cos(a),yy=root+.94*H*Math.sin(a);
                put(flowers,[xx,yy,Z+.103*S],[.375*S,.427*S,.298*S],"#ffffff",q*(.16+.18*Math.sin(a)),j*.13);
            }
        }
        put("reception-v20-tied-textile",[-w*.255,1.18,-d*.335],[.60*fit,1.62,.375*fit],"#b78584",-.15,0,"linen");
    }else if(variant==="heritage-salon"){
        if(heritageRefine){
            for(const [k,q] of [-1,1].entries()){
                const x=q*w*.324,z=-d*.396;
                put("reception-v20-pleat",[q*w*.211,1.472,z+.01],
                    [w*.240,2.122,.206*fit],q<0?"#c6ac87":"#cdb491",0,0,"linen");
                put("reception-v20-tied-textile",[x,1.43,z+.105*fit],
                    [.729*fit,2.006,.324*fit],q<0?"#815345":"#874e4d",q*.12,0,"linen");
                const tie=1.23+k*.083;
                put("day-post-wrap",[x,tie,z+.186*fit],[.341*fit,.067*fit,.268*fit],"#ac895f",q*.12);
                put("leaf",[x-q*.082*fit,tie+.038,z+.233*fit],[.253*fit,.062*fit,.135*fit],"#687451",q*.32);
                put(flowers,[x,tie+.069,z+.256*fit],[.368*fit,.282*fit,.236*fit],"#ffffff",q*.32);
            }
            for(const [j,u] of [-.373,-.309,-.241,.263,.326,.379].entries()){
                const crest=2.72+.705*(-.094+.18*Math.pow(Math.cos((u/.4105)*Math.PI*.50),.81));
                const S=fit*(j===1||j===5?1:.78);
                put(j%3===0?flowers:"open-royal-v17-ivory",[u*w,crest-.024,-d*.357],
                    [.304*S,.318*S,.229*S],"#ffffff",u*.68);
            }
        }else{
        for(const q of [-1,1]){
            const x=q*w*.275,z=-d*.380;
            put("reception-v20-tied-textile",[x,1.499,z],[Math.min(w*.205,1.60),1.96,.47*fit],q<0?"#bd9c76":"#cdb28e",q*.10,0,"linen");
            put("reception-v20-tied-textile",[q*w*.373,1.416,z+.076],[.817*fit,1.91,.435*fit],"#7d484c",q*.21,0,"linen");
            put("box",[x,2.49,z-.053],[w*.196,.047,.12*fit],"#a98b64");
            put(flowers,[q*w*.353,1.382,z+.122],[.482*fit,.413*fit,.286*fit],"#ffffff",q*.31);
        }
        const starts=[-.349,-.286,-.216,.242,.308,.363];
        starts.forEach((u,j)=>{
            const h=2.83-.67*(Math.abs(u)/.402)**1.56;
            put(j%3?"open-royal-v17-ivory":flowers,[u*w,h-.252,-d*.383+.108],
               [(j%2?.32:.39)*fit,.354*fit,.328*fit],"#ffffff",u*.8);
        });
        }
    }else{
        put("reception-v20-pleat",[0,1.624,-d*.360],[w*.817,2.155,.37*fit],"#dfcec7",0,0,"linen");
        for(const q of [-1,1]){
            const x=q*w*.373,z=-d*.325;
            put("reception-v20-tied-textile",[x,1.582,z],[.601*fit,2.22,.439*fit],q<0?"#b8a0a6":"#ba9fa5",q*.13,0,"linen");
            put(flowers,[x-q*.055*fit,1.474,z+.135],[.474*fit,.42*fit,.346*fit],"#ffffff",q*.224);
        }
    }
    aasanReceptionPlanters(parts,w,d,deck,flowers,variant==="rose-atelier"?.358:.344,
        [variant==="heritage-salon"?"#a68259":variant==="satin-gallery"?"#ad908a":"#a38376"]);
}

function weddingHeroParts(width, depth, variant, sharedFinish = null, receptionFinish = false) {
    if (!Number.isFinite(width) || !Number.isFinite(depth) || width <= 0 || depth <= 0)
        return [];
    const parts = [],finish=sharedFinish?.role==="hero"?sharedFinish.palette:null;
    // Positions and widths use normalized plan fractions. Domed/arch profiles
    // are emitted as short cross sections, so a skinny stage cannot leak past its edges.
    const add = (shape, u, y, v, sx, sy, sz, color, glow = false) => {
        if (Math.abs(u) + sx / 2 > .500001 || Math.abs(v) + sz / 2 > .500001)
            throw new Error("Hero geometry exceeds footprint");
        parts.push({ shape, p: [u * width, y, v * depth], s: [sx * width, sy, sz * depth], yaw: 0, color, glow });
    };
    const b = (u, y, v, sx, sy, sz, c, g = false) => add("box", u, y, v, sx, sy, sz, c, g);
    const c = (u, y, v, sx, sy, sz, m, g = false) => add("cylinder", u, y, v, sx, sy, sz, m, g);
    const f = (u, y, v, sx, sy, sz, m) => add("sphere", u, y, v, sx, sy, sz, m);
    // Petal layers approximate depth with foliage sandwiched behind varied blooms,
    // rather than rows of uniformly sized brightly lit balls.
    const floral = (u, y, v, index, density = 1) => {
        const scale = density * (.81 + .16 * Math.sin(index * 1.73)) * Math.min(1, width / 1.3, depth / 1.15);
        const colors = index % 3 === 0 ? [petal, pale] : ["#d6bdab", cream];
        add("leaf", u, y - .012, v, .084 * scale / width, .029 * scale, .065 * scale / depth, leaf);
        parts[parts.length - 1].pitch = .91;
        for (let k = 0; k < 5; k++) {
            const a = k * 2.39 + index * .73;
            add("petal", u + .019 * Math.cos(a) * scale / width, y + .017 * Math.sin(a) * scale, v + .017 * scale / depth, .042 * scale / width, .030 * scale, .037 * scale / depth, colors[k % 2]);
            const last = parts[parts.length - 1];
            last.yaw = a;
            last.pitch = 1.03;
        }
    };
    const light = (u, y, v) => {
        c(u, y - .087, v, .019, .04, .028, brass);
        c(u, y, v, .022, .13, .030, "#91724e");
        c(u, y + .026, v, .013, .09, .020, "#efb87a", true);
        c(u, y + .077, v, .024, .022, .034, brass);
    };
    const columns = (color) => {
        for (const u of [-.412, .412])
            for (const v of [-.35, .275]) {
                c(u, .36, v, .10, .19, .13, color);
                c(u, 1.64, v, .061, 2.46, .083, color);
                b(u, .57, v, .093, .098, .114, brass);
                b(u, 2.765, v, .096, .095, .117, brass);
                b(u, 2.819, v, .111, .040, .127, "#bd9a67");
                for (let k = 0; k < 9; k++) {
                    const a = k * Math.PI * 2 / 9;
                    c(u + .026 * Math.cos(a), 1.63, v + .035 * Math.sin(a), .010, 2.32, .012, k % 2 ? color : brass);
                }
                if (v > 0 && !finish)
                    for (let j = 0; j < (u < 0 ? 16 : 11); j++) {
                        const fine = Math.min(1, width / 1.3, depth / 1.15);
                        const a = j * .72, x = u + .032 * Math.cos(a), z = v + .049 * Math.sin(a), y = (u < 0 ? .81 : 1.29) + j * .112;
                        add("leaf", x, y, z, .070 * fine / width, .029 * fine, .072 * fine / depth, leaf);
                        for (let k = 0; k < 4; k++) {
                            const a = k * 1.61;
                            const part = (k + j) % 3 === 0 ? petal : variant === "temple-pavilion" ? marigold : cream;
                            add("petal", x + .016 * fine * Math.cos(a) / width, y + .020 * fine * Math.sin(a), z + .023 * fine / depth, .043 * fine / width, .035 * fine, .037 * fine / depth, part);
                            const last = parts[parts.length - 1];
                            last.yaw = a;
                            last.pitch = .94;
                        }
                    }
            }
    };
    const base = variant === "temple-pavilion" || variant === "gold-dome" || variant === "garden-canopy";
    b(0, .15, -.055, 1, .30, .89, base ? "#9d7959" : wood);
    b(0, .309, -.055, 1, .018, .89, base ? silk : "#806853");
    // All stair treads are carved out of the existing front plan edge.
    b(0, .05, .456, .27, .10, .088, wood);
    b(0, .098, .427, .27, .195, .074, silk);
    const receptionPolish=receptionFinish&&!base&&AASAN_RECEPTION_FINISH_IDS.includes(variant);
    if(receptionPolish)parts.push(...aasanReceptionSofa(width,depth,.318,variant));
    if (!base&&!receptionPolish) {
        const velvet = variant === "heritage-salon" ? "#ddd1ba" : variant === "satin-gallery" ? "#ddd6d1" : cream;
        const trim = variant === "satin-gallery" ? wood : brass;
        const sofaWidth = Math.min(.53, 2.36 / width), sofaDepth = Math.min(.34, .82 / depth);
        const yy = .319;
        for (const u of [-1, 1])
            for (const v of [-1, 1])
                c(u * sofaWidth * .38, yy + .075, v * sofaDepth * .34, .013, .15, .019, trim);
        b(0, yy + .167, 0, sofaWidth, .08, sofaDepth, trim);
        b(0, yy + .255, .015, sofaWidth * .87, .13, sofaDepth * .87, velvet);
        f(0, yy + .47, -sofaDepth * .34, sofaWidth * .96, .43, sofaDepth * .33, velvet);
        for (const u of [-1, 1]) {
            f(u * sofaWidth * .432, yy + .36, -.003, sofaWidth * .152, .19, sofaDepth * .97, velvet);
            b(u * sofaWidth * .388, yy + .37, -.045, sofaWidth * .018, .18, sofaDepth * .14, trim);
        }
    }
    if(receptionPolish&&variant==="rose-atelier"){
        aasanReceptionDetails(parts,width,depth,variant);
        for(const u of [-.414,.411])light(u*.79,.48,-.16);
    }else if (variant === "rose-atelier") {
        // Two offset crescent trellises, with negative space behind the upholstery.
        for (const [u0, rise, wide, z] of [[-.10, 2.36, .284, -.337], [.135, 1.95, .234, -.40]]) {
            for (let i = 0; i <= 24; i++) {
                const a = (.06 + .90 * i / 24) * Math.PI;
                const u = u0 + wide * Math.cos(a), y = .41 + rise * Math.sin(a);
                f(u, y, z, .029, .153, .037, brass);
                if (i % 2 === 0)
                    floral(u, y, z + .02, i);
            }
        }
        for (const u of [-.414, .411]) {
            c(u, .47, -.24, .065, .30, .09, "#78624f");
            for (let i = 0; i < 5; i++)
                floral(u + .018 * Math.sin(i * 2.4), .625 + .065 * i, -.235, i, .84);
            light(u * .79, .48, -.16);
        }
    }
    else if (variant === "heritage-salon") {
        // Heritage keeps the Banaras-inspired arch, ivory sofa and actual
        // candle practicals. Only the washed slab/tooth architecture is refined.
        const heritageRefine=receptionPolish&&new URLSearchParams(aasanOwnerFeatureSearch()).get("explicit-heritage-gateway-v21")==="1";
        if(heritageRefine){
            const put=aasanReceptionPush(parts,width,depth),fit=Math.min(1,width/6,depth/3.4);
            put("heritage-v21-crown",[0,2.72,-depth*.405],[width*.821,.705,Math.min(depth*.13,.398)],"#b78e5d");
            for(const q of [-1,1]){
                const x=q*width*.391,z=-depth*.405;
                for(const [y,h,xx,zz,color] of [[.348,.060,.400,.351,"#866449"],[.402,.085,.355,.324,"#a48259"],
                    [.467,.056,.311,.286,"#b59769"],[2.460,.068,.346,.301,"#ad895e"],
                    [2.515,.040,.373,.319,"#bd9b6d"],[2.568,.038,.391,.338,"#8b694e"]]){
                    put("planner-upholstered",[x,y,z],[xx*fit,h,zz*fit],color);
                }
                put("open-royal-v13-column",[x,1.474,z],[.285*fit,1.993,.25*fit],"#b09165");
                put("planner-upholstered",[q*width*.305,1.378,z-.021*fit],[.084*fit,2.07,.056*fit],"#9a7450");
            }
        }else{
        b(0, 1.59, -.427, .89, 2.54, .042, receptionPolish?"#745847":"#614d3e");
        for (const u of [-.405, -.28, .28, .405]) {
            c(u, 1.56, -.381, .044, 2.45, .069, brass);
            b(u, .47, -.381, .067, .33, .097, "#bc985e");
        }
        for (let i = 0; i < 25; i++) {
            const u = (i - 12) * .033, crown = 2.83 - .67 * (Math.abs(u) / .402) ** 1.56;
            b(u, crown - .135, -.383, .037, .31, .06, i % 2 ? brass : "#b59464");
            if (i % 2 === 0&&!receptionPolish)
                floral(u, crown - .326, -.337, i, .83);
        }
        }
        for (const u of [-.425, .425])
            light(u, .57, -.18);
        if(receptionPolish)aasanReceptionDetails(parts,width,depth,variant,heritageRefine);
    }
    else if (variant === "satin-gallery") {
        // Broad pleated ivory curtain; a restrained wood header replaces florals.
        b(0, 2.70, -.36, .84, .084, .065, wood);
        if(!receptionPolish)for (let i = 0; i < 26; i++) {
            const u = (i - 12.5) * .031;
            const h = .08 * Math.sin(i * .41);
            b(u, 1.57 + h / 2, -.37 + .019 * Math.sin(i * 2.1), .034, 2.16 + h, .03, i % 2 ? "#d9c5af" : "#c3aa90");
        }
        for (const u of [-.38, .38]) {
            b(u, 1.54, -.323, .016, 2.31, .027, wood);
            light(u, 1.94, -.284);
            if(!receptionPolish)for (let i = 0; i < 5; i++)
                floral(u + .019 * Math.sin(i * 4), .55 + i * .078, -.21, i, .76);
        }
        if(receptionPolish)aasanReceptionDetails(parts,width,depth,variant);
    }
    else if (variant === "temple-pavilion") {
        columns("#b8a48b");
        for (let i = 0; i < 5; i++) {
            const size = 1 - i * .102;
            b(0, 2.83 + i * .154, -.045, .98 * size, .154, .84 * size, i % 2 ? "#a48d71" : "#c9b498");
            b(0, 2.907 + i * .154, -.045, .993 * size, .022, .85 * size, brass);
        }
        for (let i = 0; i < 12; i++) {
            const u = (i - 5.5) * .072;
            if (i % 2 === 0)
                light(u, 2.51, .276);
            else if(!finish)
                for (let n = 0; n < 8; n++) {
                    add("petal", u + .019 * Math.sin(n) / width, 2.68 - n * .078, .276, .044 / width, .040, .049 / depth, n % 3 ? cream : petal);
                }
        }
    }
    else if (variant === "gold-dome") {
        // Open ring radial profile. The bands taper toward a raised crown rather
        // than reusing a square canopy and merely recoloring it.
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4, u = .405 * Math.cos(a), v = -.04 + .34 * Math.sin(a);
            c(u, .39, v, .066, .14, .092, wood);
            c(u, 1.56, v, .044, 2.31, .066, brass);
            light(u, 2.53, v);
        }
        for (let i = 0; i < 32; i++) {
            const a = Math.PI * i / 16;
            f(.402 * Math.cos(a), 2.72, -.04 + .35 * Math.sin(a), .086, .079, .091, brass);
        }
        for (let i = 0; i < 8; i++) {
            const az = i * Math.PI / 4;
            for (let j = 1; j < 15; j++) {
                const a = Math.PI / 2 * j / 15;
                f(.402 * Math.cos(a) * Math.cos(az), 2.72 + .89 * Math.sin(a), -.04 + .35 * Math.cos(a) * Math.sin(az), .053, .171, .061, brass);
            }
        }
        c(0, 3.635, -.04, .063, .09, .087, "#b48e59");
        if(!finish)for (let i = 0; i < 14; i++) {
            const a = i * Math.PI / 7, u = .38 * Math.cos(a), v = -.04 + .33 * Math.sin(a);
            for (let j = 0; j < 3; j++)
                f(u, 2.66 - .08 * j, v, .031, .092, .043, j % 2 ? cream : petal);
        }
        light(0, 2.87, -.04);
    }
    else {
        // Garden canopy with white fabric swags, airy timber posts and asymmetric flowers.
        columns("#70604d");
        b(0, 2.83, -.04, .92, .078, .70, wood);
        if(finish){
            for(let i=0;i<6;i++){
                add("canopySilk",-.414+(i+.5)*.138,2.668,-.040,.138,.297,.625,i%3===0?"#e5d4ba":"#efe3d0");
                parts.at(-1).texture="linen";
            }
        }
        if(!finish)for (let i = 0; i < 12; i++) {
            const u = (i - 5.5) * .068, drop = .09 + .15 * Math.sin(i * Math.PI / 11);
            b(u, 2.79 - drop / 2, -.04, .054, drop, .63, i % 2 ? cream : "#d7c0a6");
            if (i % 2 === 0)
                for (let j = 0; j < 5; j++)
                    add("petal", u + .017 * Math.sin(j) / width, 2.66 - j * .082, .30, .047 / width, .042, .052 / depth, j % 2 ? cream : pale);
        }
        if(!finish)for (const u of [-.422, .397])
            for (let j = 0; j < 6; j++)
                floral(u + .022 * Math.sin(j), 2.64 - j * .125, .274, j, .85);
    }
    if (base) {
        // Two low ceremony seats with textile cushions and a clear center/front.
        if(!finish)for (const u of [-.18, .18]) {
            b(u, .416, -.092, .125, .194, .21, wood);
            b(u, .537, -.092, .127, .059, .211, cream);
        }
        if(finish){
            const dome=variant==="gold-dome",temple=variant==="temple-pavilion";
            const posts=[-1,1].map(q=>[q*(dome?.405*Math.SQRT1_2:.412)*width,q<0?1.52:1.67,
                (dome?-.04+.34*Math.SQRT1_2:.275)*depth,(dome?.044:.061)*width,(dome?.066:.083)*depth]);
            const head=dome?[.25,.44,.56,.72].map((t,k)=>{
                const a=t*Math.PI;
                return [.402*Math.cos(a)*width,2.718,(-.04+.35*Math.sin(a))*depth,[.248,.176,.222,.275][k]];
            }):[-.395,-.304,-.242,.246,.321,.391].map((u,k)=>[u*width,temple?2.753:2.803,
                  (temple?.300:.302)*depth,[.38,.265,.187,.229,.288,.417][k]]);
            parts.push(...aasanCeremonySeat(width,depth,.318),...aasanCeremonyDetails(width,depth,.318,posts,head,finish));
        }
        b(0, .405, -.006, .086, .17, .122, "#88614a");
        c(0, .51, -.006, .073, .056, .098, brass);
    }
    return parts;
}

const THEMES = {
    floral: { label: "Floral Decor", floor: "#8d7864", sky: "#c2a392", cloth: "#ebddc8", upholstery: "#a3907b", accent: "#bd8c7a", flower: "#b77d76", gold: "#a58459", light: "#ffe2bd" },
    marigold: { label: "Royal Marigold", floor: "#765345", sky: "#2f2538", cloth: "#f4e4c8", upholstery: "#8b2039", accent: "#f0a433", flower: "#e86b26", gold: "#b98b49", light: "#ffce91" },
    ivory: { label: "Ivory Garden", floor: "#7d8566", sky: "#98a499", cloth: "#f7efdb", upholstery: "#b6a299", accent: "#fff1b6", flower: "#ead8cc", gold: "#a3875a", light: "#fff4d3" },
    sangeet: { label: "Winter Sangeet", floor: "#4a3b58", sky: "#1e1830", cloth: "#eee0f4", upholstery: "#654781", accent: "#e994c2", flower: "#c66dc7", gold: "#9c76ba", light: "#efb8ff" },
};

const TABLETOP_Y = .880;

const FLOWER_POT = { x: -.018, z: .017, soilTop: 1.037, insideRadius: .090 };

const FLOWER_STEMS = [
    { root: [-.047, 1.025, .002], tip: [-.143, 1.204, -.059], bloom: .109 },
    { root: [-.009, 1.026, .049], tip: [-.019, 1.242, .055], bloom: .124 },
    { root: [.026, 1.026, -.014], tip: [.118, 1.174, -.057], bloom: .108 },
    { root: [-.024, 1.027, .073], tip: [-.086, 1.165, .127], bloom: .101 },
];

const __aasan09wFlowerStudy = (() => {
 const tau=Math.PI*2;
 const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
 const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const rnd=i=>{const h=Math.sin((i+.193)*47.916)*209343.34;return h-Math.floor(h)};
 const palette={rose:"#a82f54",tulip:"#e5878d",marigold:"#ed961e"};
 const asset=()=>({p:[],rgb:[]});
 function vertex(m,v){
  m.p.push(...v.slice(0,3));
  const light=v[3]??1,warm=v[4]??0;
  m.rgb.push(clamp(light+warm,0,1),clamp(light*(1-warm*.31),0,1),clamp(light*(1-warm),0,1));
 }
 function patch(m,nu,nv,fn){
  for(let u=0;u<nu;u++)for(let v=0;v<nv;v++){
   const a=fn(u/nu,v/nv),b=fn((u+1)/nu,v/nv),c=fn((u+1)/nu,(v+1)/nv),d=fn(u/nu,(v+1)/nv);
   for(const p of [a,b,c,a,c,d])vertex(m,p);
  }
 }
 function petal(m,steps,angle,profile,seed){
  const ca=Math.cos(angle),sa=Math.sin(angle);
  patch(m,steps[0],steps[1],(u,t)=>{
   const s=2*u-1,p=profile(t,s,seed);
   return [p[0]*ca-p[1]*sa,p[2],p[0]*sa+p[1]*ca,p[3],p[4]];
  });
 }
 function rose(lod){
  const o=asset(),near=lod==="near",rows=near?[[8,.46,.31,.233],[7,.365,.373,.192],[6,.221,.418,.128],[4,.119,.453,.077]]:[[6,.46,.31,.236],[5,.309,.386,.173],[4,.154,.434,.10]];
  rows.forEach(([n,R,H,B],row)=>{
   for(let i=0;i<n;i++){
    const k=17*i+row*139;const angle=tau*(i/n+.081*row)+(rnd(k)-.5)*.134;
    petal(o,near?[5,7]:[3,4],angle,(t,s,k)=>{
     const kR=R*(.93+.090*rnd(k+3)),kH=H*(.91+.13*rnd(k+7));
     const taper=(.067+.94*Math.sin(Math.PI*(.8*t+.05))**.80)*(.91+.19*rnd(k+1));
     const tip=t**4,ruffle=tip*(.012+.012*Math.cos(k))*Math.sin((s+1)*Math.PI*1.62+k*.2);
     const roll=(.042+row*.007)*Math.abs(s)**2*t*t;
     const radius=.045+R*.10+kR*(.70*t**.92+.22*t**4)-.021*s*s*t+ruffle;
     const slope=Math.min(.096,R*.18)*t**4;
     const height=.036+row*.018+kH*Math.sin(t*Math.PI*.52)-slope+.53*ruffle+roll*.32;
     return [radius,s*B*taper+roll*Math.sin(s*Math.PI/2),height,.49+.44*t+(.07*(1-s*s)),.01+.025*t];
    },k);
   }
  });
  return o;
 }
 function tulip(lod){
  const o=asset(),near=lod==="near";
  for(let i=0;i<6;i++){
   const inner=i%2===1,k=i*17;
   petal(o,near?[6,10]:[4,6],i*tau/6,(t,s,k)=>{
    const r=.048+.288*Math.sin(t*Math.PI*.83)**.84+(inner?-.022:.015)*t;
    const taper=.045+.95*Math.sin(Math.PI*(.86*t+.06))**.83;
    const w=(inner?.218:.241)*taper;
    const peak=(1-Math.abs(s)**2.2)*.10*t**7;
    const h=.027+(.84+(inner?.035:0))*t+peak+(rnd(k)-.5)*t**6*.074;
    const roll=.039*t**5*(1-.34*Math.abs(s));
    return [r+roll-.079*s*s*t,s*w,h,.54+.41*t+.05*(1-s*s),.02*t];
   },k);
  }
  return o;
 }
 function marigold(lod){
  const o=asset(),near=lod==="near",rows=near?[[9,.49,.18,.115],[8,.43,.27,.099],[7,.34,.36,.093],[6,.228,.43,.082],[5,.139,.47,.066]]:[[7,.48,.19,.129],[6,.39,.29,.107],[5,.27,.40,.097],[4,.138,.47,.080]];
  rows.forEach(([n,R,H,W],row)=>{
   for(let i=0;i<n;i++){
    const k=101*row+i*13;
    petal(o,near?[5,4]:[3,3],tau*(i/n+.072*row)+(rnd(k)-.5)*.17,(t,s,k)=>{
     const w=W*(.09+.93*Math.sin(Math.PI*(.78*t+.06))**.5);
     const r=R*(.35+.62*t)+.024*Math.sin(12*s+k)*t*t;
     const h=.047+row*.035+H*t*.77-.045*t**4+s*s*t*.014+.027*Math.cos(5.3*s+3.2*t+k)*t*t;
     return [r,s*w,h,.52+.40*t+.07*Math.cos(3.1*s)*t,.11-.078*t];
    },k);
   }
  });
  return o;
 }
 function lanceMesh(){
  const o=asset();
  patch(o,6,11,(u,t)=>{
   const s=u*2-1,w=.12*Math.sin(Math.PI*t)**.65;
   return [w*s,t,.08*Math.sin(Math.PI*t)-.055*Math.abs(s)*Math.sin(t*Math.PI),.79+.15*(1-Math.abs(s)),.036];
  });
  return o;
 }
 function tableBouquet(kind,cx,z,top,count=5){
  const out={blooms:[],stems:[],leaves:[]},r=.092,h=kind==="tulip"?.235:.175;
  for(let i=0;i<count;i++){
   const a=(i+1)*2.399,d=i===0?.028:.056+.024*rnd(i+1);
   const base=[cx+.017*Math.cos(a),top+.091,z+.021*Math.sin(a)];
   const end=[cx+d*Math.cos(a),top+.14+h*(.54+.44*rnd(i+8)),z+d*Math.sin(a)];
   const mid=lerp(base,end,.54).map((x,j)=>x+[Math.cos(a)*.012,0,Math.sin(a)*.012][j]);
   const N=[.43*Math.cos(a),1,.43*Math.sin(a)];
   out.stems.push({a:base,b:mid,r:.0029},{a:mid,b:end,r:.00245});
   out.blooms.push({kind,p:end,up:N,s:r*(.88+.23*rnd(i+23)),yaw:a*.3,color:palette[kind]});
   out.leaves.push({p:mid,up:[Math.cos(a)*.73,.30,Math.sin(a)*.73],s:kind==="tulip"?.20:.105,yaw:a});
  }
  return out;
 }
 const tags={"study-rose":"rose","study-tulip":"tulip","study-marigold":"marigold"};
 const species=v=>typeof v==="string"&&Object.hasOwn(tags,v)?tags[v]:null;
 const shapes={rose:"studyRose",tulip:"studyTulip",marigold:"studyMarigold"};
 const variants={studyRose:rose,studyTulip:tulip,studyMarigold:marigold,studyLance:lanceMesh};
 const mesh=(shape,lod="near")=>Object.hasOwn(variants,shape)?variants[shape](lod):null;
 const shape=tag=>Object.hasOwn(variants,tag);
 function parts(tag,pot){
  const kind=species(tag);if(!kind)return [];
  const raw=tableBouquet(kind,pot.x,pot.z,pot.soilTop-.096,kind==="marigold"?6:5),out=[];
  const fit=([x,y,z])=>[x,pot.soilTop+(y-pot.soilTop)*.664,z];
  const axis=([dx,dy,dz])=>({yaw:Math.atan2(dx,dz),pitch:Math.atan2(Math.hypot(dx,dz),dy)});
  for(const s of raw.stems){
   const a=fit(s.a),b=fit(s.b),n=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
   out.push({shape:"studyStem",p:[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],s:[s.r*2,Math.hypot(...n)+.0014,s.r*2],color:"#536d46",glow:false,...axis(n)});
  }
  for(const o of raw.blooms){
   const r=o.s*.89;
   out.push({shape:"studyStem",p:fit(o.p),s:[.013,.012,.013],color:"#657d50",glow:false,...axis(o.up)});
   out.push({shape:shapes[kind],p:fit(o.p),s:[r,r,r],color:o.color,glow:false,...axis(o.up),roll:o.yaw*.19});
  }
  for(const l of raw.leaves){
   const r=l.s*.84;
   out.push({shape:"studyLance",p:fit(l.p),s:[r,r,r],color:"#4a6132",glow:false,...axis(l.up),roll:l.yaw*.165});
  }
  return out;
 }
 return {species,shape,mesh,parts};
})();

function dressedStageStyle(label,look){
    const matching={"Ivory Garden":"garden-canopy","Floral Decor":"rose-atelier","Royal Marigold":"temple-pavilion","Winter Sangeet":"satin-gallery"};
    const name=matching[label];
    return look==="theme"||look===name?name:null;
}

function dressedStageWings(w,d,deck,variant){
    const C={
      "garden-canopy":{rib:"#e9dbcd",rim:"#b59478",pot:"#9a7763",leaf:"#60704e",colors:["#efe4ca","#dfb5a6","#f0e8d7"],shape:"mandapMogra",count:11,amp:.31},
      "rose-atelier":{rib:"#dbb1b7",rim:"#a67d69",pot:"#997060",leaf:"#586b4f",colors:["#c4888c","#e9bbc2","#a85b70"],shape:"petal",count:10,amp:.39},
      "temple-pavilion":{rib:"#d89c4d",rim:"#b0783c",pot:"#ab6a42",leaf:"#576541",colors:["#dd843b","#efb651","#bd5d2e"],shape:"mandapMarigold",count:13,amp:.28},
      "satin-gallery":{rib:"#c4adc8",rim:"#827486",pot:"#6d6570",leaf:"#566754",colors:["#e4d9e6","#b59ac2","#dabfd0"],shape:"flowerCluster",count:8,amp:.35}
    }[variant];
    if(!C||w<4.8||d<2.8)return [];
    const out=[],scale=Math.min(1,w/6,d/3.3);
    const put=(shape,p,s,color,yaw=0,pitch=0,roll=0,texture)=>out.push({shape,p,s,color,yaw,pitch,roll,texture});
    for(const q of [-1,1]){
      const x=w*.414*q,z=-d*.119,r=.21*scale, body=.26*scale;
      // Planter lip, inner foliage and textile ribbon around one continuous vessel.
      put("cylinder",[x,deck+.035*scale,z],[r*.80,.070*scale,r*.80],C.rim);
      put("cylinder",[x,deck+.07*scale+body*.5,z],[r,body,r*.92],C.pot);
      put("cylinder",[x,deck+.07*scale+body*.63,z],[r*1.027,.062*scale,r*.951],C.rib,0,0,0,"linen");
      const top=deck+.07*scale+body;
      put("cylinder",[x,top,z],[r*1.14,.035*scale,r*1.05],C.rim);
      put("cylinder",[x,top+.011*scale,z],[r*.80,.017*scale,r*.76],"#665232");
      for(let j=0;j<C.count-(q<0?2:0);j++){
        const a=j*2.399+q*.32,spread=(.068+.072*(j%4)/3)*scale,dx=spread*Math.sin(a),dz=spread*Math.cos(a);
        const dy=(.11+C.amp*(.39+.61*Math.sin(j*1.574+q)**2))*scale;
        put("cylinder",[x+dx/2,top+dy/2,z+dz/2],[.013*scale,Math.hypot(dx,dy,dz)+.006*scale,.013*scale],C.leaf,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));
        put("leaf",[x+dx*.61,top+dy*.48,z+dz*.61],[.15*scale,.040*scale,.071*scale],C.leaf,a,.32);
        const tone=C.colors[j%3];
        if(C.shape==="petal"){
          for(let k=0;k<5;k++){
            const b=k*1.256+a;
            put("petal",[x+dx+.025*scale*Math.cos(b),top+dy+.015*scale*Math.sin(k),z+dz+.026*scale*Math.sin(b)],[.064*scale,.030*scale,.056*scale],tone,b,.54+.27*Math.sin(b));
          }
        }else {
          const width=variant==="garden-canopy"?.073:.102;
          put(C.shape,[x+dx,top+dy,z+dz],[width*scale,.087*scale,.093*scale],tone,a,.12*Math.cos(j));
        }
      }
    }
    return out;
}

const dark = "#282333";

const steel = "#aba3a0";

function chairPositions(o) {
    const n = Math.max(1, Math.floor(o.seats ?? 4));
    if (o.shape === "seat")
        return [{ x: 0, z: 0, angle: 0 }];
    if (o.r !== undefined || o.shape === "round") {
        const r = Math.max(o.r ?? 0.9, getRoundTableRadius(n || 4)) + 9 / 24;
        return Array.from({ length: n }, (_, i) => {
            const angle = (i * Math.PI * 2) / n - Math.PI / 2;
            return { x: Math.cos(angle) * r, z: Math.sin(angle) * r, angle: Math.PI / 2 - angle };
        });
    }
    return Array.from({ length: n }, (_, i) => {
        const a = Math.ceil(n / 2);
        const top = i < a;
        const count = top ? a : n - a;
        const j = top ? i : i - a;
        return { x: ((j + 1) / (count + 1) - 0.5) * (o.w ?? 2), z: (top ? -1 : 1) * ((o.d ?? 1) / 2 + 9 / 24), angle: top ? Math.PI : 0 };
    });
}

const venueYaw = (o) => -(o.rotation ?? 0) * Math.PI / 180;

function worldPoint(o, x, z) {
    const a = venueYaw(o);
    return [o.x + Math.cos(a) * x + Math.sin(a) * z, o.y - Math.sin(a) * x + Math.cos(a) * z];
}

function squareWeddingCloth(w,d) {
    const layers=[{shape:"box",p:[0,.84,0],s:[w,.08,d],color:"#fffdfa",yaw:0}];
    const tucked=.037, widthInset=2*tucked;
    for (const [x,z,L,yaw] of [[0,d/2-tucked,w,0],[0,-d/2+tucked,w,Math.PI],[w/2-tucked,0,d,Math.PI/2],[-w/2+tucked,0,d,-Math.PI/2]]) {
        const p=[x,.694,z],s=[L-widthInset,.284,.059];
        layers.push({shape:"squareHangingLinen",p,s,color:"#f9f7f2",yaw});
        layers.push({shape:"squareHangingHem",p,s,color:"#e4e0d9",yaw});
    }
    return layers;
}

function banquetSquareVase(add){
    const x=-.018,z=.017, floor=.880, vaseHeight=.174, top=floor+vaseHeight;
    const put=(shape,X,Y,Z,s,color,yaw=0,pitch=0,roll=0)=>add(shape,[x+X,Y,z+Z],s,color,false,yaw,pitch,roll);
    const stem=(a,b,w,tint)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        put("cylinder",(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,[w,Math.hypot(dx,dy,dz)+.003,w],tint,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));};
    put("box",0,floor+.0008,0,[.245,.0013,.230],"#e0d4c4");
    put("banquet-ceramic-vase",0,floor+vaseHeight*.5,0,[.211,vaseHeight,.204],"#ba9c88",.19);
    for(const [i,[shape,xx,y,zz,w,color]] of [
        ["studyRose",-.085,1.170,-.055,.138,"#973f59"],
        ["studyRose",.027,1.186,.056,.152,"#deb4a6"],
        ["studyRose",.093,1.125,-.027,.120,"#bf6a76"],
        ["studyMarigold",-.040,1.112,.103,.094,"#f0a54d"],
        ["studyMarigold",.042,1.135,-.098,.099,"#e3a053"],
    ].entries()){
        const bend=[xx*.46,top+.024,zz*.46],end=[xx,y,zz];
        stem([xx*.22,top-.029,zz*.22],bend,.009,"#526848");stem(bend,end,.007,"#66784a");
        put("sphere",xx,y,zz,[.043,.040,.043],"#656b41");
        put(shape,xx,y-.010,zz,[w,w,w],color,i*.61,Math.min(.32,Math.hypot(xx,zz)*2.4),-.15+i*.065);
        put("leaf",xx*.71,top+.044,zz*.68,[.069,.035,.081],"#6d8253",i*2.37,.6);
    }
    // Pairs of ivory mogra-like waxy buds along branching stems, not another flat bloom.
    for(const k of [-1,1]){
        const end=[k*.105,1.141,k*.063];stem([k*.023,top-.028,k*.014],end,.006,"#6e8052");
        for(let i=0;i<4;i++){
            const t=.62+.115*i,xx=end[0]*t, y=top-.013+(end[1]-top+.013)*t,zz=end[2]*t;
            const lateral=(i%2?1:-1)*.013;
            stem([xx,y,zz],[xx+lateral,y+.009,zz+.008],.0044,"#738358");
            put("sphere",xx+lateral,y+.011,zz+.008,[.020,.027,.018],i%2?"#f0ead6":"#fffaf1",.2,.35);
        }
    }
}

function squareWeddingChair() {
    return [
      {p:[0,.466,0],s:[.380,.054,.353],color:"#fffdfa"},
      {p:[0,.471,.173],s:[.349,.008,.007],color:"#d0bb9e"},
      {p:[0,.788,.164],s:[.369,.101,.081],color:"#c9ae95",shape:"banquet-sash-wrap"},
      {p:[0,.787,.208],s:[.080,.074,.057],color:"#b8997d",shape:"sphere"},
      {p:[-.023,.719,.199],s:[.081,.153,.057],color:"#d7bca1",shape:"banquet-sash-tail-left"},
      {p:[.022,.711,.198],s:[.077,.169,.055],color:"#c9a689",shape:"banquet-sash-tail-right"}
    ];
}

function aasanNativeDiningFlowerFit(scope,o,round,rr,w,d,heatColor){
    if((scope!=="garden"&&scope!=="hall")||o.type!=="table"||o.shape==="seat"||!(o.seats??4)||heatColor)return false;
    // The exact accepted bouquet covers under .38m. On square tables guard the
    // inner table zone beyond the modeled linen/plates/glass layback. Small custom
    // cocktail/service pieces stay on their existing models.
    return round?Number.isFinite(rr)&&rr>=.48:Number.isFinite(w)&&Number.isFinite(d)&&Math.min(w,d)>=1.18;
}

function aasanIvoryTableVignette(o,garden,round,reference,referenceVenue,heatColor){
    return garden&&round&&o.id==="T11"&&referenceVenue&&reference==="evening-lawn"&&!heatColor&&
        roundGuestLinenRequested()&&typeof window!=="undefined"&&
        new URLSearchParams(aasanOwnerFeatureSearch()).get("round-ivory-table-florals")==="1";
}

function aasanIvoryCutFlowerCenterpiece(add){
    const {x,z}=FLOWER_POT,y=TABLETOP_Y,put=(shape,p,s,color,yaw=0,pitch=0,roll=0)=>
        add(shape,[p[0]+x,p[1]+y,p[2]+z],s,color,false,yaw,pitch,roll);
    const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
    const axis=(a,b)=>{
        const v=b.map((n,i)=>n-a[i]);return [Math.atan2(v[0],v[2]),Math.atan2(Math.hypot(v[0],v[2]),v[1])];
    };
    const stem=(a,b,w,tone)=>{
        const [yaw,pitch]=axis(a,b);
        put("studyStem",mix(a,b,.5),[w,Math.hypot(...b.map((n,i)=>n-a[i]))+.0025,w],tone,yaw,pitch);
    };
    const rose=[
        {p:[-.091,.217,-.043],w:.116,c:"#cd8c89",pitch:.56,yaw:-1.44, roll:.08},
        {p:[.029,.223,.017],w:.138,c:"#f3d2bd",pitch:.32,yaw:.56, roll:-.07},
        {p:[.094,.198,-.053],w:.100,c:"#f6e5d2",pitch:.49,yaw:1.94, roll:.11},
        {p:[-.038,.181,.113],w:.106,c:"#dca393",pitch:.66,yaw:-.51, roll:.12},
    ];
    put("ivory-cut-flower-porcelain",[0,0,0],[1,1,1],"#ece4d5",.31);
    for(const [i,o] of rose.entries()){
        const start=[o.p[0]*.18,.033,o.p[2]*.18],neck=[o.p[0]*.29,.138,o.p[2]*.30];
        stem(start,neck,.0058,i%2?"#657545":"#526745");
        const bend=mix(neck,o.p,.48);bend[1]+=.011;
        stem(neck,bend,.0052,"#597245");stem(bend,o.p,.0047,"#64784b");
        put("studyStem",o.p,[.016,.014,.016],"#747959",o.yaw,o.pitch);
        put("studyRose",o.p,[o.w,o.w,o.w],o.c,o.yaw,o.pitch,o.roll);
        const side=i%2?1:-1,leafRoot=mix(neck,bend,.52);
        const ends=[
            [o.p[0]+.081*side,.179-i*.008,o.p[2]+.044],
            [o.p[0]-.014*side,.154+i*.004,o.p[2]-.067],
        ];
        for(const [j,t] of ends.entries()){
            const lRoot=mix(leafRoot,t,.27),[az,tilt]=axis(leafRoot,t);
            stem(leafRoot,lRoot,.0032,"#6d7c57");
            const L=Math.hypot(...t.map((n,k)=>n-lRoot[k]))*1.08;
            put("ivory-cut-flower-leaf",lRoot,[L,L,L*.69],j?"#78916b":"#536e4e",az,tilt,(i*.54-j*.91));
        }
    }
    // Smaller ivory florets branch from the actual rose stems, no foam or
    // unattached bright dots; uneven spacing, not one geometry recoloured.
    for(const [i,[rootIndex,end]] of [[0,[-.104,.185,.074]],[2,[.111,.172,.073]],[1,[.029,.173,-.114]]].entries()){
        const o=rose[rootIndex],neck=[o.p[0]*.29,.138,o.p[2]*.30],bend=mix(neck,o.p,.48);bend[1]+=.011;
        const start=mix(neck,bend,.52);
        stem(start,end,.0033,"#71835b");
        for(const [j,t] of [.67,1].entries()){
            const root=mix(start,end,t),head=[root[0]+(j?0:.016),root[1]+.012,root[2]+(i%2?.012:-.008)];
            const w=j?.046:.034,[az,tilt]=axis(root,head);
            stem(root,head,.0026,"#738658");
            put("ivory-cut-flower-filler",head,[w,w,w],"#f6edda",az+i*.75,tilt*.65,0);
            put("studyStem",[head[0],head[1]+.004,head[2]],[.0061,.0045,.0061],"#ba9b67",az,tilt*.65);
        }
    }
}

function hallLayeredLinenEnabled(q){
    return ["reference-venue","hall-occupied-envelope","hall-background-bays","hall-ground-receiver",
        "hall-native-downlight","hall-graphic-surfaces","hall-layered-linen"].every(k=>new URLSearchParams(q).get(k)==="1");
}

function aasanBfCounterRounded(o,cloth,enhanced,w,d,search){
    const q=new URLSearchParams(search);
    return o.id==="BF1"&&o.type==="buffet"&&cloth&&enhanced&&q.get("bf1-rounded-counter")==="1"&&
        [w,d].every(Number.isFinite)&&Math.min(w,d)>=.88&&Math.max(w,d)>=2.60&&Math.max(w,d)<=9;
}

function aasanBfMetricTag(kind,L,W){
    return [kind,L.toFixed(4),W.toFixed(4)].join(":");
}

function aasanWeddingServiceDetail(search){
    const q=new URLSearchParams(search);
    return q.get("reference-venue")==="1"&&q.get("service-material-pass")==="1"&&q.get("service-station-details")==="1";
}

function aasanWeddingTableware({span,width,top,shape,block,round,quietFinish=false}){
    const pitch=Math.min(.63,span*.168),deep=Math.min(.368,width*.45),v=-width*.088, topSurface=top+.045;
    const bright="#d4d0c7", dark="#78736c", bronze="#a38b67";
    for(const [i,u] of [-.401,-.318].entries()){
        const diameter=Math.min(.253,span*.073),h=i===0?.112:.095;
        shape("servicePlateStack",span*u,topSurface+.491*h,width*.21-(i%2)*.08,diameter,h,diameter,"#f0e4d2", "station-porcelain");
        // Recessed non-emissive foot shadow belongs to actual table shading;
        // no artificial ground effect or extra stacked cylinder underneath.
    }
    for(const [i,u] of [-.174,.001,.176].entries()){
        const X=u*span;
        // Open gap under vessel, anchored on four bent stand members,
        // so the chafers don't read as flat on the timber like serving boards.
        for(const side of [-1,1])for(const k of [-1,1]){
            block(X+side*pitch*.359,topSurface+.043,v+k*deep*.313,
              .031,.086,.031,dark,"station-brushed");
            block(X+side*pitch*.359,topSurface+.011,v+k*deep*.313,
              .055,.018,.054,bronze,"station-brushed");
        }
        block(X,topSurface+.052,v,pitch*.55,.019,deep*.415,dark,"station-brushed");
        shape("serviceSilverPan",X,topSurface+.100,v,pitch*.99,.112,deep*.98,bright,"station-brushed");
        for(const side of [-1,1])block(X+side*pitch*.50,topSurface+.135,v,
              .035,.018,deep*.41,bronze,"station-brushed");
        if(i!==1){
            const h=i===0?.105:.078;
            shape("serviceWeddingLid",X,topSurface+.143+h*.5,v,pitch*.942,h,deep*.937,i===0?"#d8d2c6":"#c1c3bf","station-brushed");
            const ry=topSurface+.143+h;
            for(const s of [-1,1])block(X+s*pitch*.106,ry+.021,v,.021,.042,.022,dark,"station-brushed");
            block(X,ry+.044,v,pitch*.233,.020,.030,bronze,"station-brushed");
        }else{
            // Open, lower serving pan with restrained mustard/green color
            // below its steel lip; divided and recognizably filled, not an opaque lid.
            block(X,topSurface+.132,v,pitch*.752,.022,deep*.709,"#a68541","station-food");
            block(X+pitch*.145,topSurface+.136,v,pitch*.318,.022,deep*.651,"#8c7540","station-food");
            for(let k=0;k<11;k++){
                const offset=(k%4-1.5)*pitch*.133, zz=((k%3)-1)*deep*.183;
                round(X+offset,topSurface+.149,v+zz,.018,.011,k%3===0?"#826d41":"#c1a66e","station-food");
            }
        }
        // Tiny unlabeled folded menu cards under the counter lip, soft non-glowing paper.
        block(X,topSurface+.032,width*.327,pitch*.235,.064,.019,"#c4ac8e","station-porcelain");
    }
    if(quietFinish){
        const low=Math.min(.205,span*.076),high=Math.min(.174,span*.053);
        shape("bf1NearLowerCeramic",span*.355,topSurface+.026,width*.032,low,.050,low,"#d8c9ae","station-bf1-ceramic");
        shape("bf1NearUpperCeramic",span*.355,topSurface+.064,width*.032,high,.040,high,"#ae9a7d","station-bf1-ceramic");
        for(let i=0;i<5;i++)shape("bf1NearFoldedLinen",span*.358,topSurface+.011+i*.010,width*.25,span*.086,.010,width*.108,
            i%2?"#d3b794":"#e5d2b6","station-bf1-linen");
    }else{
    round(span*.355,topSurface+.026,width*.032,Math.min(.205,span*.076),.050,"#c6b8a0","station-porcelain");
    round(span*.355,topSurface+.064,width*.032,Math.min(.174,span*.053),.040,"#948469","station-porcelain");
    for(let i=0;i<5;i++)block(span*.358,topSurface+.011+i*.010,width*.25,span*.086,.010,width*.108,
        i%2?"#d3b794":"#e5d2b6","service-neutral-weave");
    }
}

function aasanServicePassEnabled(){
    if(typeof window==="undefined")return false;
    const q=new URLSearchParams(aasanOwnerFeatureSearch());
    return q.get("reference-venue")==="1"&&q.get("service-material-pass")==="1";
}

function makeParts(o, t, stage, buffet, selected = false, heatColor, selectedSeat, centerpiece = "flowers", obstructed = false, stageLook = "theme", outdoorAisle = false, reference = "manual", gardenDay = false, outdoorWeddingPavilion = false, lawnStageDay = false, recoveryFurniture = false, restoredOpenService = false, roundLinenSupport = -.009, hallGraphics=false, hallGarmentSupported=false, diningFlowerScope=false, diningRoom="", refinedRoundLinen=false, openDayS1Style=null, ceremonyFinish=null, receptionFinish=false, diningFinish=null ) {
    if (centerpiece !== "water" && !__aasan09wFlowerStudy.species(centerpiece)) centerpiece = "flowers";
    const result = [];
    const add = (shape, p, s, color, glow = false, yaw = 0, pitch = 0, roll = 0) => {
        const [x, z] = worldPoint(o, p[0], p[2]);
        result.push({ shape, p: [x, p[1], z], s, yaw: venueYaw(o) + yaw, pitch, roll, color, glow });
    };
    const box = (p, s, c, g = false) => add("box", p, s, c, g);
    const cyl = (p, s, c, g = false) => add("cylinder", p, s, c, g);
    const ball = (p, s, c, g = false) => add("sphere", p, s, c, g);
    // Rosettes use flat, overlapping radial petals (not globes), layered foliage
    // and an off-center grouping, with one maintained geometry/material batch per color.
    const rosette = (x, y, z, diameter, seed, color) => {
        const inner = color === "#bb846e" ? "#c8927c" : "#d5baa6";
        const shade = color === "#bb846e" ? "#935b50" : "#b49982";
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3 + seed * .71 + .11 * Math.sin(i * 3.7 + seed);
            const radius = diameter * (.23 + .046 * Math.sin(i * 2.09 + seed));
            add("petal", [x + Math.cos(a) * radius, y + .012 * Math.sin(i + seed), z + Math.sin(a) * radius], [diameter * (.53 + .12 * Math.cos(i + seed)), diameter * .29, diameter * .37], i % 3 === 0 ? shade : color, false, -a, .38 * Math.sin(i * .81));
        }
        for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2 + seed;
            add("petal", [x + Math.cos(a) * diameter * .127, y + .012, z + Math.sin(a) * diameter * .127], [diameter * .43, diameter * .28, diameter * .27], inner, false, -a, -.25);
        }
        cyl([x, y + .019, z], [diameter * .174, .011, diameter * .168], "#795644");
    };
    const leaves = (x, y, z, scale, seed) => {
        for (let i = 0; i < 3; i++) {
            const a = i * Math.PI * .65 + seed;
            add("leaf", [x + Math.cos(a) * scale * .33, y + (i - 1) * .012, z + Math.sin(a) * scale * .33], [scale * .84, scale * .247, scale * .37], i % 2 ? "#677950" : "#495d43", false, -a, .29 * Math.sin(i + seed));
        }
    };
    const floral = t.label === "Floral Decor";
    const gilded = reference === "gilded-ceremony", lawn = reference === "evening-lawn";
    const w = o.w ?? 2, d = o.d ?? 2, r = o.r ?? 0.5;
    const posts = (y, h, c) => {
        for (const x of [-w / 2 + .14, w / 2 - .14])
            for (const z of [-d / 2 + .14, d / 2 - .14])
                cyl([x, y, z], [.22, h, .22], c);
    };
    switch (o.type) {
        case "table": {
            const referenceVenue = typeof window !== 'undefined' && new URLSearchParams(aasanOwnerFeatureSearch()).get('reference-venue') === '1';
            const timber = recoveryFurniture && o.shape === "rect" && o.r===undefined;
            const squareWedding = referenceVenue && timber && !heatColor && w>=1.25 && d>=1.25 && Math.abs(w-d)<.001 && new URLSearchParams(aasanOwnerFeatureSearch()).get("venue-photo-pass")==="1";
            const gardenSide = referenceVenue && outdoorAisle && gardenDay && lawnStageDay && lawn && o.shape !== "seat";
            const rr = Math.max(o.r ?? .9, getRoundTableRadius(o.seats ?? 4));
            const brushedHall=hallGraphics&&referenceVenue&&gilded&&!outdoorAisle&&!restoredOpenService&&
                o.shape!=="seat"&&!heatColor&&!timber;
            const layeredHall=brushedHall&&hallLayeredLinenEnabled(aasanOwnerFeatureSearch());
            const garden = t.label === "Ivory Garden", lounge = t.label === "Winter Sangeet";
            if (o.shape !== "seat") {
                const top = heatColor ?? (gilded || lawn ? "#e5d9c1" : t.cloth);
                const round = o.r !== undefined || o.shape === "round";
                const skirt = gilded || lawn || (!garden && !lounge);
                if(round&&layeredHall&&hallGarmentSupported){
                    add("hallGarmentTop",[0,0,0],[rr,1,rr],top);result.at(-1).texture="hall-garment-cap";
                    add("hallGarmentDrop",[0,0,0],[rr,1,rr],"#d9d0c1");result.at(-1).texture="hall-garment-drop";
                }
                else if (round && layeredHall){
                    add("hallLayeredCloth",[0,0,0],[rr,1,rr],top);result.at(-1).texture="hall-layered-cap";
                    add("hallLayeredSkirt",[0,0,0],[rr,1,rr],"#d9d0c1");result.at(-1).texture="hall-layered-drop";
                }
                else if (round && lawn && !heatColor && roundGuestLinenRequested()) {
                    // Mechanically retain V2: four hidden timber legs, stable same-table fabric orientation.
                    for(const sx of [-1,1])for(const sz of [-1,1])
                        box([rr*.39*sx,.410,rr*.39*sz],[.046,.82,.046],"#605246");
                    const orient=((o.id||"").split("").reduce((a,c)=>a+c.charCodeAt(0),0)%17)*.37;
                    const weightedRound=new URLSearchParams(aasanOwnerFeatureSearch()).get("round-wedding-drape-weighted")==="1";
                    if(weightedRound&&garden&&new URLSearchParams(aasanOwnerFeatureSearch()).get("round-ivory-separate-layers")==="1"){
                        add("ivory-round-hanging-gather",[0,roundLinenSupport,0],[rr,1-roundLinenSupport/.88,rr],"#f4efe6",false,orient);
                        result.at(-1).texture="ivory-woven-skirt";
                        add("ivory-round-tabletop-drop",[0,roundLinenSupport,0],[rr,1-roundLinenSupport/.88,rr],"#f7f0e7",false,orient);
                        result.at(-1).texture="ivory-woven-top";
                    }else{
                        add(weightedRound?"round-banquet-weighted-linen":"round-banquet-single-linen",[0,roundLinenSupport,0],[rr,1-roundLinenSupport/.88,rr],"#f4efe6",false,orient);
                        if(weightedRound&&refinedRoundLinen)result.at(-1).refinedRoundLinen=true;
                    }
                }else if (round) {
                    cyl([0, .84, 0], [rr * 2, .08, rr * 2], top);
                    if (gilded || lawn)
                        result[result.length - 1].texture = "linen";
                    if (skirt) {
                        if(referenceVenue&&!heatColor){cyl([0,.802,0],[rr*1.999,.018,rr*1.999],"#bb9f77");result.at(-1).texture="linen";}
                        cyl([0, .44, 0], [rr * 1.96, .75, rr * 1.96], gilded || lawn ? "#dfd3bb" : t.cloth);
                        if (gilded || lawn)
                            result[result.length - 1].texture = "linen";
                        if (gardenSide && !heatColor) {
                            cyl([0,.787,0],[rr*1.992,.026,rr*1.992],"#c4aa88");result.at(-1).texture="linen";
                            cyl([0,.093,0],[rr*1.965,.027,rr*1.965],"#bba78c");result.at(-1).texture="linen";
                        }
                        for (let j = 0; j < 20; j++) {
                            const a = j * Math.PI / 10;
                            if (gardenSide && !heatColor) {
                                cyl([Math.cos(a)*rr*.973,.445,Math.sin(a)*rr*.973],[.023,.688,.023], j%3===1 ? "#c2ae90":"#d6c6ac");
                                result.at(-1).texture="linen";
                            } else
                            cyl([Math.cos(a) * rr * .97, .45, Math.sin(a) * rr * .97], [.035, .70, .035], gilded || lawn ? (j % 2 ? "#c5b8a0" : "#dfd2ba") : "#c8b192");
                        }
                    }
                    else {
                        cyl([0, .40, 0], [rr * (lounge ? .38 : .23), .8, rr * (lounge ? .38 : .23)], t.gold);
                        cyl([0, .028, 0], [rr * .96, .054, rr * .96], t.gold);
                    }
                }
                else if(timber){
                    if(squareWedding && new URLSearchParams(aasanOwnerFeatureSearch()).get("square-guest-linen")==="1"){
                        const [weave,tone]=squareGuestLinenSpec(t);
                        const weighted=gardenSoftDining(t)&&gardenWeightedDetail();
                        for(const sx of [-1,1])for(const sz of [-1,1])
                            box([sx*w*.405,.417,sz*d*.401],[.076,.834,.076],"#806244");
                        add(gardenContactDetail(t)?"square-guest-linen-contact-plain":weighted?"square-guest-linen-weighted-plain":gardenSoftDining(t)?"square-guest-linen-soft-plain":"square-guest-linen-"+weave,[0,0,0],[w,1,d],tone);
                    }else if(squareWedding){for(const cloth of squareWeddingCloth(w,d)){add(cloth.shape,cloth.p,cloth.s,cloth.color,false,cloth.yaw);result.at(-1).texture="square-soft-linen";}}
                    else {
                    box([0,.84,0],[w,.08,d],heatColor??"#ab805c");
                    if(!heatColor)result.at(-1).texture="recovered-timber";
                    for(let i=1;i<6;i++)box([w*(i/6-.5),.8802,0],[.006,.001,d*.99],"#805a40");
                    for(const sx of [-1,1])for(const sz of [-1,1])box([sx*w*.407,.408,sz*d*.405],[.089,.816,.089],"#896344");
                    box([0,.882,0],[w*.29,.008,d],"#e2d1b5");result.at(-1).texture="runner";
                    if(gardenSide && !heatColor){
                        // Routed timber apron under the plank top, not a larger table.
                        for(const z of [-d*.408,d*.408]){box([0,.771,z],[w*.838,.050,.039],"#78593f");result.at(-1).texture="recovered-timber";}
                        for(const x of [-w*.404,w*.404]){box([x,.771,0],[.042,.050,d*.816],"#806047");result.at(-1).texture="recovered-timber";}
                    }
                    for(const side of [-1,1])for(let j=0;j<9;j++){
                      box([(j-4)*w*.032,.812,side*(d*.5-.006)],[w*.033,.144,.010],j%3===1?"#c5af8c":"#ddcba9"); result.at(-1).texture="linen";
                    }
                    }
                    const seatList=chairPositions(o),pitch=w/(Math.ceil(seatList.length/2)+1);
                    if(pitch>=.329&&d>=1.32)for(const chair of seatList){
                      const side=chair.z<0?-1:1,z=side*(d*.5-.24),x=chair.x;
                      box([x,.883,z],[Math.min(.368,pitch*.89),.006,.309],"#cabb9f"); result.at(-1).texture="linen";
                      cyl([x,.895,z],[.215,.018,.215],"#eee3d0");cyl([x,.904,z],[.169,.016,.169],"#d9cdb6");
                      box([x-.065,.922,z+.019*side],[.036,.015,.103],"#b49972");result.at(-1).texture="linen";
                      const gx=x+Math.min(.119,pitch*.31),gz=z-side*.109;
                      cyl([gx,.897,gz],[.048,.015,.048],"#c7cfbf");cyl([gx,.937,gz],[.043,.072,.043],"#ccdacf");
                    }
                }else if(referenceVenue&&!heatColor&&o.shape==="rect"&&
                          (diningRoom==="lawn"||diningRoom==="hall")&&
                          Number.isFinite(w+d)&&Math.min(w,d)>=1.25&&Math.max(w,d)/Math.min(w,d)<=2.3&&
                          new URLSearchParams(aasanOwnerFeatureSearch()).get("native-dining-rect-cloth")==="1"){
                    const [weave,tone]=squareGuestLinenSpec(t);
                    for(const sx of [-1,1])for(const sz of [-1,1])
                        box([sx*w*.38,.390,sz*d*.34],[.09,.78,.09],t.gold);
                    add("square-guest-linen-"+weave,[0,0,0],[w,1,d],tone);
                }else {
                    box([0, .84, 0], [w, .08, d], top);
                    if (gilded || lawn)
                        result[result.length - 1].texture = "linen";
                    if (skirt) {
                        box([0, .42, 0], [w * .98, .79, d * .98], gilded || lawn ? "#dfd3bb" : t.cloth);
                        if (gilded || lawn)
                            result[result.length - 1].texture = "linen";
                    }
                    else
                        for (const sx of [-1, 1])
                            for (const sz of [-1, 1])
                                box([sx * w * .38, .39, sz * d * .34], [.09, .78, .09], t.gold);
                }
                if(diningFinish?.top&&!heatColor)for(const part of result)aasanDiningTableFinish(part,diningFinish.top);
                if (selected) {
                    const marker = "#779484";
                    if (round)
                        for (let i = 0; i < 24; i++) {
                            const ang = i * Math.PI / 12, rim = rr + .052;
                            add("box", [Math.sin(ang) * rim, .006, Math.cos(ang) * rim], [.11, .012, .025], marker, false, ang);
                        }
                    else
                        for (const k of [-1, 1]) {
                            box([0, .006, k * (d / 2 + .038)], [w, .012, .024], marker);
                            box([k * (w / 2 + .038), .006, 0], [.024, .012, d], marker);
                        }
                }
                const exactIvoryRef=(diningFlowerScope===false||diningFlowerScope==="garden")&&
                    aasanIvoryTableVignette(o,garden,round,reference,referenceVenue,heatColor);
                if (centerpiece === "flowers" && (exactIvoryRef ||
                    aasanNativeDiningFlowerFit(diningFlowerScope,o,round,rr,w,d,heatColor))) {
                    box([FLOWER_POT.x,TABLETOP_Y+.0008,FLOWER_POT.z],[.38,.0013,.38],"#746250");
                    result.at(-1).texture="contact";
                    aasanIvoryCutFlowerCenterpiece(add);
                } else if (squareWedding && centerpiece === "flowers") {
                    const first = result.length; banquetSquareVase(add); result[first].texture = "contact";
                } else if (centerpiece === "flowers" || __aasan09wFlowerStudy.species(centerpiece)) {
                    const { x, z, soilTop } = FLOWER_POT;
                    // Tabletop upper face is .880 m. The pot foot starts at that face,
                    // and its layered body overlaps the foot, rim and inset soil.
                    box([x, TABLETOP_Y + .0008, z], [.38, .0013, .38], "#746250");
                    result[result.length - 1].texture = "contact";
                    cyl([x, TABLETOP_Y + .013, z], [.177, .026, .166], "#58554c");
                    cyl([x, .925, z], [.190, .080, .183], "#746f5f");
                    cyl([x, .977, z], [.215, .099, .207], "#827765");
                    cyl([x, 1.021, z], [.231, .028, .224], "#90846e");
                    add("torus", [x, soilTop, z], [.229, .225, .168], "#958871", false, 0, Math.PI / 2);
                    // Soil stays visibly inside the rim; roots deliberately start below its top.
                    cyl([x, soilTop - .012, z], [.176, .024, .173], "#4e4539");
                    if (__aasan09wFlowerStudy.species(centerpiece)) {
                        for (const part of __aasan09wFlowerStudy.parts(centerpiece, FLOWER_POT))
                            add(part.shape, part.p, part.s, part.color, false, part.yaw, part.pitch, part.roll);
                    } else for (const [i, { root, tip, bloom }] of FLOWER_STEMS.entries()) {
                        const dx = tip[0] - root[0], dy = tip[1] - root[1], dz = tip[2] - root[2];
                        const length = Math.hypot(dx, dy, dz), yaw = Math.atan2(dx, dz), pitch = Math.atan2(Math.hypot(dx, dz), dy);
                        const midpoint = [(tip[0] + root[0]) / 2, (tip[1] + root[1]) / 2, (tip[2] + root[2]) / 2];
                        add("cylinder", midpoint, [.015, length + .007, .015], "#526448", false, yaw, pitch);
                        // An overlapping receptacle joins every stem tip to the petals.
                        ball([tip[0], tip[1], tip[2]], [.037, .031, .035], "#69704b");
                        leaves(midpoint[0], midpoint[1] + .019, midpoint[2], bloom * 1.14, i * .71);
                        rosette(tip[0], tip[1] + .006, tip[2], bloom, i, i === 1 ? "#cfae99" : i === 2 ? "#bb846e" : gilded ? "#d8b89d" : floral ? "#c49985" : t.flower);
                    }
                }
                else if (centerpiece === "water") {
                    for (const [x,z] of [[-.112,-.031],[-.042,.019]]) {
                        add("tabletop-pet-bottle", [x,TABLETOP_Y,z], [.062,.169,.062], "#daeef2");
                        add("tabletop-pet-cap", [x,TABLETOP_Y+.168,z], [.0292,.017,.0292], "#486879");
                    }
                    const hx=.074,hz=.007;
                    box([hx,TABLETOP_Y+.005,hz],[.125,.010,.082],"#49433b");
                    for(const dx of [-.057,.057]){
                        box([hx+dx,TABLETOP_Y+.030,hz],[.006,.047,.067],"#61564a");
                        box([hx+dx,TABLETOP_Y+.054,hz],[.009,.005,.067],"#7a6e61");
                    }
                    for(let i=0;i<4;i++)
                        add("tabletop-folded-tissue",[hx+(i-1.5)*.003,TABLETOP_Y+.011,hz+(i-1.5)*.013],[.104,.087,.016],i%2===0?"#eeeade":"#fffaf1");
                }
            }
            const stockRoundover=outdoorAisle&&!restoredOpenService&&o.shape!=="seat"&&!heatColor&&aasanGardenStockChairRoundover(t,diningRoom,reference,gardenDay,typeof window==="undefined"?"":aasanOwnerFeatureSearch());
            const photoChair=stockRoundover&&new URLSearchParams(aasanOwnerFeatureSearch()).get("garden-chair-reference-v7")==="1";
            const cushion=photoChair&&new URLSearchParams(aasanOwnerFeatureSearch()).get("garden-chair-back-cushion-v8")==="1";
            const fullChairBack=cushion&&new URLSearchParams(aasanOwnerFeatureSearch()).get("garden-chair-fitted-panel-v9")==="1";
            const winterDiningUpholstery=lounge&&referenceVenue&&outdoorAisle&&!restoredOpenService&&
                o.shape!=="seat"&&new URLSearchParams(aasanOwnerFeatureSearch()).get("winter-upholstery")==="1";
            for (const [i, chair] of chairPositions(o).entries()) {
                const start = result.length, wx = Math.cos(chair.angle), wz = -Math.sin(chair.angle);
                const u = Math.sin(chair.angle), v = Math.cos(chair.angle);
                const c = selectedSeat === i ? "#eab868" : garden ? t.gold : t.upholstery;
                const wc = i < (o.wheelchairSpots ?? 0);
                const each = (p, size, color, shape = "box") => add(shape, [chair.x + wx * p[0] + u * p[2], p[1], chair.z + wz * p[0] + v * p[2]], size, color, false, chair.angle);
                if (wc && o.shape !== "seat") {
                    each([0, .018, 0], [.59, .035, .60], selectedSeat === i ? "#eab868" : "#397579");
                    // A floor-level bay outline remains distinct from a physical chair.
                    for (const sx of [-1, 1])
                        each([sx * .255, .043, 0], [.025, .018, .48], "#c7e2dd");
                    each([0, .043, -.24], [.54, .018, .025], "#c7e2dd");
                }
                else if(gardenSide&&!timber&&o.shape==="round"&&selectedSeat!==i&&reference==="evening-lawn"&&gardenContactDetail(t)){
                    const frame="#916d4d",rail="#a27c56";
                    for(const sx of [-1,1]){
                        for(const sz of [-1,1])each([sx*.158,.211,sz*.148],[.039,.422,.040],frame,"garden-weighted-leg");
                        each([sx*.167,.691,.161],[.036,.466,.044],frame,"garden-soft-stile");
                        each([sx*.155,.244,0],[.026,.029,.280],rail,"garden-weighted-joint");
                    }
                    each([0,.428,0],[.407,.051,.391],frame,"garden-weighted-joint");
                    each([0,.473,0],[.377,.050,.366],"#dbccb2","garden-soft-pad");
                    each([0,.471,.180],[.353,.008,.006],"#ae987a","garden-soft-trim");
                    each([0,.926,.162],[.368,.037,.036],frame,"garden-soft-crest");
                    for(const [p,size,color,shape,roll] of gardenBentwoodBack(true,frame,rail)){
                       if(!roll)each(p,size,color,shape);
                       else add(shape,[chair.x+wx*p[0]+u*p[2],p[1],chair.z+wz*p[0]+v*p[2]],size,color,false,chair.angle,0,roll);
                    }
                    for(const q of [-1,1]){
                        each([q*.146,.442,.173],[.042,.023,.024],"#d2bea0","garden-soft-trim");
                        each([q*.139,.415,.174],[.020,.036,.016],"#cbb594","garden-soft-trim");
                    }
                }
                else if(gardenSide&&!timber) {
                    const frame=selectedSeat===i?"#c69b5b":"#916d4d", rail=selectedSeat===i?"#d8b377":"#a27c56";
                    for(const sx of [-1,1]){
                        for(const sz of [-1,1]) each([sx*.158,.211,sz*.148],[.039,.422,.040],frame);
                        each([sx*.167,.691,.161],[.036,.466,.044],frame);
                        each([sx*.155,.244,0],[.026,.029,.280],rail);
                    }
                    each([0,.428,0],[.407,.051,.391],frame);
                    each([0,.473,0],[.377,.050,.366],selectedSeat===i?"#d5b179":"#dbccb2");result.at(-1).texture="linen";
                    each([0,.471,.180],[.353,.014,.011],selectedSeat===i?"#b79462":"#ae987a");result.at(-1).texture="linen";
                    for(const y of [.579,.698,.804,.905])each([0,y,.162],[.327,.027,.028],rail);
                    each([0,.936,.162],[.368,.017,.036],frame);
                }
                else if(timber){
                    const wood=selectedSeat===i?"#d3a666":"#8e6846";
                    const soft=squareWedding && selectedSeat!==i && gardenSoftDining(t);
                    const weighted=soft&&gardenWeightedDetail();
                    for(const sx of [-1,1]){
                      for(const sz of [-1,1])each([sx*.157,.207,sz*.147],[.038,.414,.039],wood,weighted?"garden-weighted-leg":"box");
                      each([sx*.162,.695,.166],[.041,.516,.05],wood,soft?"garden-soft-stile":"box");
                    }
                    each([0,.423,0],[.412,.055,.384],wood,weighted?"garden-weighted-joint":"box");
                    if(squareWedding && selectedSeat!==i){for(const b of squareWeddingChair()){const shape=soft&&!b.shape?(b.p[2]===0?"garden-soft-pad":"garden-soft-trim"):b.shape;each(b.p,b.s,b.color,shape);if(!b.shape&&!soft)result.at(-1).texture="linen";}}
                    else {each([0,.466,0],[.38,.054,.353],"#e3d5bb");result.at(-1).texture="linen";}
                    each([0,.942,.164],[.369,.063,.057],wood,soft?"garden-soft-crest":"box");
                    if(weighted&&gardenContactDetail(t)){
                      for(const [p,size,color,shape,roll] of gardenBentwoodBack(false,wood,wood)){
                          if(!roll)each(p,size,color,shape);
                          else add(shape,[chair.x+wx*p[0]+u*p[2],p[1],chair.z+wz*p[0]+v*p[2]],size,color,false,chair.angle,0,roll);
                      }
                    }else for(const side of [-1,1])add(weighted?"garden-weighted-joint":soft?"garden-soft-trim":"box",[chair.x+u*(.165+side*.012),.747,chair.z+v*(.165+side*.012)],[.031,.420,.032],wood,false,chair.angle,0,side*.75);
                }else if (gilded) {
                    // Slim spindle-backed Chiavari silhouette with a low ivory seat pad.
                    const bright = selectedSeat === i ? "#eab868" : "#c6a062", darkGold = "#987544";
                    for (const sx of [-1, 1]) {
                        for (const sz of [-1, 1]) {
                            each([sx * .158, .211, sz * .148], [.035, .422, .034], darkGold, "cylinder");
                            each([sx * .158, .065, sz * .148], [.042, .062, .043], bright, "cylinder");
                        }
                        each([sx * .168, .713, .166], [.038, .502, .039], bright, "cylinder");
                        each([sx * .168, .965, .166], [.047, .054, .051], darkGold, "cylinder");
                        each([sx * .158, .186, 0], [.020, .022, .30], bright);
                    }
                    each([0, .416, 0], [.405, .054, .378], bright);
                    each([0, .454, 0], [.358, .055, .350], selectedSeat === i ? "#dcc198" : "#eee2c9");
                    for (const y of [.549, .646, .744, .837, .926])
                        each([0, y, .168], [.333, .024, .034], bright);
                    for (const x of [-.103, 0, .103]) {
                        each([x, .732, .165], [.024, .375, .026], darkGold, "cylinder");
                        each([x, .803, .166], [.035, .045, .037], bright, "cylinder");
                    }
                }
                else if (garden) {
                    // Exposed timber frame, slatted back and fitted seat pad.
                    for (const sx of [-1, 1]) {
                        for (const sz of [-1, 1])
                            each([sx * .167, .217, sz * .15], [.043, .438, .042], t.gold);
                        each([sx * .167, .69, .156], [.044, .47, .052], c);
                    }
                    each([0, .46, 0], [.40, .075, .385], selectedSeat === i ? c : t.cloth);
                    each([0, .912, .154], [.38, .04, .065], c);
                    for (const x of [-.105, 0, .105])
                        each([x, .722, .157], [.026, .33, .035], t.gold);
                }
                else if (lounge) {
                    each([0, .20, 0], [.32, .39, .31], t.gold);
                    if(!winterDiningUpholstery){
                        each([0, .46, 0], [.45, .12, .43], c);
                        each([0, .69, .167], [.44, .41, .12], c);
                        for (const sx of [-1, 1])
                            each([sx * .19, .59, .022], [.063, .12, .30], c);
                    }else{
                        const seam=selectedSeat===i?c:"#9982a5";
                        each([0,.46,0],[.45,.12,.43],c,"planner-upholstered");
                        each([0,.69,.167],[.44,.41,.12],c,"planner-upholstered");
                        for(const sx of [-1,1])each([sx*.19,.59,.022],[.063,.12,.30],c,"planner-upholstered");
                        each([0,.469,-.209],[.357,.005,.007],seam,"planner-welt");
                        each([0,.714,.225],[.350,.006,.0036],seam,"planner-welt");
                        for(const sx of [-1,1])each([sx*.202,.469,0],[.006,.005,.319],seam,"planner-welt");
                    }
                }
                else {
                    for (const sx of [-1, 1])
                        for (const sz of [-1, 1])
                            each([sx * .155, .21, sz * .15], [.048, .43, .048], t.gold);
                    each([0, .47, 0], [.425, .11, .42], c);
                    each([0, .73, .168], [.413, .43, .102], c);
                    each([0, .705, .222], [.421, .085, .018], t.gold);
                    each([0, .702, .241], [.103, .079, .06], t.accent, "sphere");
                }
                let referenceChair=false;
                if(photoChair&&!wc){
                    const count=result.length,initial=result.slice(start,count);
                    const connect=(A,B,color,dia)=>{
                        const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],X=(A[0]+B[0])*.5,Y=(A[1]+B[1])*.5,Z=(A[2]+B[2])*.5;
                        add("garden-chair-v7-stile",[chair.x+wx*X+u*Z,Y,chair.z+wz*X+v*Z],[dia,Math.hypot(dx,dy,dz),dia],
                          color,false,chair.angle,0,-Math.atan2(dx,dy));
                    };
                    const cloth=cushion?(p,s,c,shape)=>{each(p,s,c,shape);result.at(-1).texture="linen";}:undefined;
                    const modeled=aasanGardenReferenceChairParts(initial,each,connect,gardenDay,selectedSeat===i,t,cloth,fullChairBack);
                    if(modeled){
                        const minted=result.slice(count);
                        result.splice(start,result.length-start,...modeled.keep,...minted);
                        referenceChair=true;
                    }
                }
                for (let j = start; j < result.length; j++) {
                    const part=result[j];
                    if(!referenceChair&&stockRoundover&&!wc&&part.shape==="box"&&part.s[0]>=.27&&(part.s[1]>=.024||part.s[2]>=.03))part.shape="garden-stock-chair-chamfer";
                    if(diningFinish?.chairs&&!heatColor&&!wc&&selectedSeat!==i)aasanDiningChairFinish(part,diningFinish.chairs);
                    part.seat = { tableId: o.id, index: i };
                }
            }
            break;
        }
        case "stage": {
            const royalOpen=Boolean(openDayS1Style&&o.id==="S1"&&(restoredOpenService||openDayS1Style.sharedCeremonyOutdoor)&&gardenDay&&outdoorWeddingPavilion&&stageLook==="theme");
            const stagePalette=royalOpen?openDayS1Style.ceremonyPalette:null;
            const stageTheme=royalOpen?(stagePalette?.label??"Floral Decor"):t.label;
            const royalArchitecture=royalOpen&&openDayS1Style.architectural===true;
            const revealGarden = outdoorAisle && (!restoredOpenService||royalOpen) && reference==="evening-lawn" && stageLook==="theme" && w>=4.8 && d>=2.8 &&
              typeof window!=="undefined" && new URLSearchParams(aasanOwnerFeatureSearch()).get("reference-venue")==="1";
            const gardenStageReveal=day=>{
                if(!revealGarden)return;
                const fit=Math.min(1,w/6,d/3.4), br="#9e7a53", silk="#e6d7b7", sand="#c9ae86";
                const railY=day?3.364:2.36, frontZ=day?d*.345:-d*.266, rearZ=-d*.378;
                const radius=d*.027, reach=w*.379;
                const linen=(p,s,c)=>{box(p,s,c);result.at(-1).texture="linen";};
                if(!day){
                    // A tabletop-height stage, with physically supported rear
                    // side frames no higher than the older backdrop canopy.
                    for(const side of [-1,1]){
                        const x=side*reach;
                        box([x,.301,rearZ],[w*.061,.115,d*.092],"#866746");
                        cyl([x,1.305,rearZ],[.083,2.20,.083],br);
                        for(const y of [.66,1.39,2.27])cyl([x,y,rearZ],[.112,.043,.112],"#a18055");
                    }
                    box([0,railY,rearZ],[2*reach,.073,.072],br);
                    for(const side of [-1,1])box([side*reach,railY,(rearZ+frontZ)/2],[.066,.063,frontZ-rearZ+.07],br);
                }
                for(const [band,zz] of [frontZ,rearZ].entries()){
                    const y=railY-(band===0?.027:.061), z0=zz+(day?.012:.008);
                    box([0,y,z0],[reach*2+.086,.043,.064],br);
                    if(day)for(const side of [-1,1]){
                        const zLegacy=d*(band===0?.335:-.335);
                        box([side*w*.389,y+.038,(zLegacy+z0)/2],[w*.039,.089,Math.abs(zLegacy-z0)+.059],br);
                    }
                }
                const rearDay=day && w>=5;
                if(rearDay){
                    // Two textile wings hang from the existing rear timber rail.
                    // Leave a skyline window through the ceremonial centre.
                    const yRail=railY-.061, zRail=rearZ+.012, rose=stagePalette?.long??"#976d67", sand=stagePalette?.short??"#c0a17c", base=stagePalette?.id==="ivory"?"#ede0c9":"#d8bd98";
                    for(const side of [-1,1]){
                        const fabric=(shape,x,y,z,sw,sh,sd,c)=>{
                            add(shape,[side*x,y,z],[sw,sh,sd],c,false,side===1?0:Math.PI);
                            result.at(-1).texture="linen";
                        };
                        const sideWidth=w*.124, cx=w*.305;
                        const depth=side<0?.091:.105;
                        // Shoulder wrap and long warm woven sari sit behind the hanging flowers.
                        fabric("aisleDrape",cx, yRail-1.29,zRail,sideWidth,2.56,.49*fit,base);
                        fabric("mandapBiasRibbon",w*.283,yRail-1.10,zRail+depth*fit,w*.095,2.19,.48*fit,rose);
                        fabric("mandapBiasRibbon",w*.348,yRail-.965,zRail-.030*fit,w*.072,1.92,.43*fit,sand);
                        box([side*cx,yRail-.019,zRail],[sideWidth*.47,.038,.075*fit],"#a37e54");
                        // Separate, suspended flowers project in front of the fabric; the line ends are tied on top.
                        for(let j=0;j<5;j++){
                            const x=side*w*(.252+.029*j), len=.38+.46*(.5+.5*Math.sin(j*1.53+side*.91)), z=zRail+(.047+.027*(j%3))*fit;
                            box([x,yRail-.023,zRail+.044*fit],[.024*fit,.036,.14*fit],"#9b7343");
                            cyl([x,yRail-len*.5,z],[.014*fit,len,.014*fit],"#967d51");
                            const n=Math.max(3,Math.ceil(len/.114));
                            for(let k=0;k<n;k++){
                                const seed=j*19+k*7+side, y=yRail-len*(k+.47)/n;
                                const amber=stagePalette?.id==="ivory"?(j+k)%6===0:(j+k)%4!==0, x0=x+.018*fit*Math.sin(seed*1.81);
                                add(amber?"mandapMarigold":"mandapMogra",[x0,y,z+.018*fit],[.128*fit,.104*fit,.115*fit],amber?((j+k)%3===0?"#c68846":"#d8a05c"):"#ede0c3",false,.51*Math.sin(seed*.57),amber?.81:0);
                            }
                        }
                        if((lawnStageDay||royalOpen)&&gardenDay&&stageTheme!=="Winter Sangeet"&&rearGardenBotanyRequested())continue;
                        // A low rear bouquet sits in the existing side plinth, off the centre line.
                        const planterX=side*w*.309, planterZ=-d*.366;
                        for(let k=0;k<10;k++){
                            const a=k*2.399+side, r=.081+.054*(k%3), xx=planterX+r*fit*Math.cos(a), zz=planterZ+r*.60*fit*Math.sin(a)+.023*fit;
                            const yy=.53+(.096+.11*Math.sin(k*.77+1)**2)*fit;
                            cyl([xx,(yy+.43)/2,zz],[.012*fit,yy-.43,.012*fit],"#64704d");
                            add("leaf",[xx+.035*fit*Math.cos(a),yy-.032,zz],[.168*fit,.042*fit,.089*fit],k%2?"#5c704d":"#526145",false,-a,.33);
                            if(k%4===0)rosette(xx,yy,zz,.168*fit,k+side,"#bb846e");
                            else add(k%3?"mandapMogra":"mandapMarigold",[xx,yy,zz],[.144*fit,.118*fit,.131*fit],k%3?"#e5d6b9":"#d9a369",false,-a,k%3?-.32:.41);
                        }
                    }
                } else {
                    // Recessed fabric wings use alternating folds on two depths.
                    // The center is left open; no planner object is masked/removed.
                    for(const side of [-1,1]){
                        for(let i=0;i<14;i++){
                            const f=(i+.5)/14,x=side*w*(.236+.146*f), z=rearZ+radius*(.33+.37*Math.cos(f*10));
                            const top=railY-.22+.14*f, bottom=.41+.49*(1-f)**1.28;
                            linen([x,(top+bottom)/2,z],[w*.146/14*1.17,top-bottom,depthFit(.041)],i%5===1?sand:silk);
                        }
                        for(let i=0;i<7;i++){
                            const f=(i+.5)/7,x=side*w*(.316+.077*f), z=rearZ+.089*fit+.032*Math.sin(i*.91);
                            const high=railY-.082,bottom=.47+.40*(1-f);
                            linen([x,(high+bottom)/2,z],[w*.077/7*1.12,high-bottom,.036*fit],i%3===0?"#b39974":"#d4bea0");
                        }
                    }
                }
                function depthFit(n){return n*fit;}
                // Two layered, side-weighted flower drops. Wire ends are tied
                // to the stage's structural cross-piece, not floating lamps.
                for(const band of (rearDay?[0]:[0,1]))for(const side of [-1,1]){
                    const n=side<0?19:15, z0=(band===0?frontZ:rearZ)+(day?.012:.008);
                    for(let k=0;k<n;k++){
                        const t=k/(n-1),x=side*reach*(.98-.44*t);
                        const length=(day?(.20+.24*Math.sin(t*Math.PI)):(.085+.105*Math.sin(t*Math.PI)))*(band?.80:1);
                        const rail=railY-(band===0?.027:.061),y=rail-length+.027*Math.sin(k*2.31);
                        if(k%3===0)cyl([x,(rail+y)/2,z0],[.011*fit,Math.max(.019,rail-y),.011*fit],br);
                        const col=k%7===0?"#ab6553":k%4===0?"#d2a676":"#ece0bf";
                        add("flowerCluster",[x,y,z0+.031*fit],[.149*fit,.113*fit,.086*fit],col,false,k*.24,.20);
                        if(k%4===1)add("leaf",[x+.016,y-.033,z0+.027*fit],[.085*fit,.031*fit,.056*fit],"#617353",false,k*.31,.88);
                    }
                }
            };
            if (isSangeetStage(o)) {
                for (const part of djPlatformParts(w, d))
                    add(part.shape, part.p, part.s, part.color, part.glow, part.yaw);
                break;
            }
            const dressTheme=(deck)=>{
                if(typeof window==="undefined")return;
                const query=new URLSearchParams(aasanOwnerFeatureSearch());
                if(query.get("reference-venue")!=="1"||query.get("mandap-theme-floristry")!=="1")return;
                const style=dressedStageStyle(stageTheme,stageLook);
                for(const part of dressedStageWings(w,d,deck,style)){
                    add(part.shape,part.p,part.s,part.color,false,part.yaw,part.pitch,part.roll);
                    if(part.texture)result.at(-1).texture=part.texture;
                }
            };
            const dressFrontSupports=()=>{
                if((!lawnStageDay&&!royalOpen)||!gardenDay||!outdoorAisle||reference!=="evening-lawn"||stageLook!=="theme"||typeof window==="undefined"||w<4.8||d<2.8)return;
                const flags=new URLSearchParams(aasanOwnerFeatureSearch());
                if(flags.get("reference-venue")!=="1"||flags.get("mandap-day-support-dressing")!=="1")return;
                const decor={
                   "Royal Marigold":{cl:"#ca8d48",ribbon:"#e4b361",collar:"#9e6735",blooms:["#e6a348","#d57b2f","#f0b45a"],leaf:"#64704a",form:"mandapMarigold",s:.094,n:12},
                   "Floral Decor":{cl:"#dab7bc",ribbon:"#e4c7c5",collar:"#a77a7d",blooms:["#cb8991","#e0aeb8","#f0d7cf"],leaf:"#627452",form:"petal",s:.101,n:8},
                   "Ivory Garden":{cl:"#e4d7bf",ribbon:"#eee2d0",collar:"#a78968",blooms:["#eee2cb","#f2e8d4","#d8ad9b"],leaf:"#697958",form:"mandapMogra",s:.084,n:10}
                }[stageTheme];
                if(!decor)return;
                const fit=Math.min(1,w/6,d/3.4),post=Math.min(.22,w*.077,d*.104);
                for(const q of [-1,1]){
                  const x=q*w*.394,z=d*.335,y=1.46+(q>0?.18:0),outZ=z+post*.56;
                  const wrapped=flags.get("mandap-wrapped-trim")==="1";
                  // Supported sash wraps each existing front post. Short leaves and
                  // blooms sit on the aisle-facing side, not behind the post or center.
                  if(wrapped){
                    add("day-post-wrap",[x,y,z],[post*1.24,.218*fit,post*1.26],decor.cl,false,0);
                    add("day-post-wrap",[x,y-.008*fit,z],[post*1.286,.043*fit,post*1.29],decor.collar,false,.24*q);
                    add("sphere",[x+q*.038*fit,y-.009*fit,outZ+.021*fit],[.071*fit,.057*fit,.054*fit],decor.ribbon,false,q*.22);
                  }else cyl([x,y,z],[post*1.51,.074*fit,post*1.51],decor.collar);
                  for(let i=0;i<2;i++){
                     add(wrapped?(i===0?"day-post-tail-a":"day-post-tail-b"):"mandapBiasRibbon",[x+q*(.060+i*.038)*fit,y-(.28+i*.07)*fit,outZ],
                         [(.112-i*.028)*fit,(.64+i*.16)*fit,.056*fit],i?decor.ribbon:decor.cl,false,i?q*.23:0,0,q*(.119+i*.055));
                     if(!wrapped)result.at(-1).texture="linen";
                  }
                  if(wrapped&&flags.get("mandap-visible-floristry")==="1"){
                      // A diagonal shoulder spray bound to the existing post tie, not hanging free.
                      const root=[x,y+.058*fit,outZ+.022*fit];
                      const frontFace=flags.get("mandap-front-facing-flowers")==="1";
                      const span=Math.min(.56,w*.076);
                      const bloom=decor.form==="mandapMarigold"?"shoulder-ruffled-round":decor.form==="petal"?"shoulder-open-rose":"shoulder-jasmine-spray";
                      const other=bloom==="shoulder-jasmine-spray"?"shoulder-open-rose":"shoulder-jasmine-spray";
                      const n=bloom==="shoulder-ruffled-round"?10:9;
                      const seg=(a,b,r,c)=>{
                         const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
                         add("cylinder",[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r,Math.hypot(dx,dy,dz)+.009,r],c,false,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));
                      };
                      const stem=t=>frontFace?
                          [x-q*(span*(.61+.39*t)),root[1]+(.083-.272*t)*fit,outZ+(.017+.035*Math.sin(t*Math.PI*.82))*fit]
                          :[root[0]+q*(.037+.121*t)*fit,root[1]+(.023-.266*t)*fit,root[2]+(.033+.051*Math.sin(t*Math.PI*.81))*fit];
                      if(frontFace){
                        const shoulder=[root[0]-q*span*.29,root[1]+.060*fit,root[2]+.007*fit];
                        const wrap=[x+q*.036*fit,root[1]-.107*fit,outZ+.017*fit];
                        seg(root,shoulder,.047*fit,decor.collar);
                        seg(shoulder,stem(0),.036*fit,"#746748");
                        seg(wrap,shoulder,.027*fit,decor.collar);
                      }else seg(root,stem(0),.027*fit,decor.collar);
                      for(let c=0;c<5;c++)seg(stem(c/5),stem((c+1)/5),.026*fit,"#566147");
                      for(let i=0;i<n;i++){
                          const t=i/(n-1), anchor=stem(t), sway=Math.sin(i*2.38+.57);
                          const head=[anchor[0]+((frontFace?.028:.055)*sway)*fit,anchor[1]+(.049*Math.cos(i*1.87))*fit,anchor[2]+((frontFace?.019:.025)+.013*Math.sin(i*1.89))*fit];
                          seg(anchor,head,.011*fit,decor.leaf);
                          add("leaf",[anchor[0]-q*.036*fit,anchor[1]-.028*fit,anchor[2]],[.164*fit,.044*fit,.083*fit],i%2?decor.leaf:"#75825b",false,1.6+i*2.71,.33);
                          const large=(i<2?.168:.132)*(.88+.18*Math.cos(i*1.26)**2)*fit;
                          const color=decor.blooms[i%3];
                          add(i%4===2?other:frontFace&&bloom==="shoulder-ruffled-round"?"shoulder-ruffled-front":bloom,head,[large,large*.95,large],color,false,q*.14+.14*sway,.10*Math.cos(i),.29*sway);
                          if(i%3===0){
                             const z=head[2]+.039*fit;
                             add("sphere",[head[0],head[1],z],[.025*fit,.025*fit,.020*fit],bloom==="shoulder-jasmine-spray"?"#ba9e66":decor.blooms[0],false,0);
                          }
                      }
                      continue;
                  }
                  for(let i=0;i<decor.n;i++){
                     const a=i*2.399+q*.25, off=(.037+.070*(i%5)*.25+(wrapped?.017*Math.sin(i*1.13):0))*fit;
                     const xx=x+off*Math.cos(a),zz=outZ+.035*fit+off*.51*Math.sin(a),yy=y+(.105*Math.cos(a)+.012*i+(wrapped?.029*Math.sin(i*2.13):0))*fit;
                     const dx=xx-x,dz=zz-outZ,dy=yy-y;
                     add("cylinder",[x+dx/2,y+dy/2,outZ+dz/2],[.009*fit,Math.hypot(dx,dy,dz)+.018*fit,.009*fit],decor.leaf,false,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));
                     add("leaf",[xx,yy-.017*fit,zz+.010*fit],[.101*fit,.035*fit,.062*fit],decor.leaf,false,a,.37);
                     if(wrapped&&i%3===1){
                       add("leaf",[xx+.019*fit*Math.sin(a),yy-.042*fit,zz+.014*fit],[.064*fit,.028*fit,.047*fit],i%2?"#778553":"#586b46",false,a+.43,.23);
                     }
                     if(decor.form==="petal"){
                       for(let k=0;k<4;k++){const b=a+k*1.571;
                           add("petal",[xx+.019*fit*Math.cos(b),yy+.013*fit*Math.sin(b),zz+.018*fit*Math.sin(b)],
                             [.061*fit,.044*fit,.054*fit],decor.blooms[(i+k)%3],false,b,.68+.16*Math.cos(b));
                       }
                     }else add(decor.form,[xx,yy,zz],[decor.s*fit*(wrapped?.88+.24*Math.sin(i*.85)**2:1),decor.s*.86*fit,decor.s*fit*(wrapped?.85+.21*Math.cos(i*1.21)**2:1)],decor.blooms[i%3],false,a,.18*Math.cos(i));
                  }
                }
            };
            if (outdoorWeddingPavilion && (royalOpen||ceremonyFinish?.role!=="hero")) {
                const decorStart=result.length,stageFocal=lawnStageDay||royalOpen;
                for (const part of gardenPavilionParts(w, d, stageFocal, outdoorAisle && gardenDay && reference === "evening-lawn" && stageLook === "theme", stageFocal && gardenDay && stageTheme!=="Winter Sangeet" && outdoorAisle && reference === "evening-lawn" && stageLook === "theme",royalOpen,royalArchitecture)) {
                    add(part.shape, part.p, part.s, part.color, part.glow, part.yaw, part.pitch, part.roll);
                    if (part.texture)
                        result[result.length - 1].texture = part.texture;
                }
                if(stageFocal)gardenStageReveal(true);
                if(stageFocal&&gardenDay&&stageLook==="theme"&&stageTheme!=="Winter Sangeet")dressTheme(.278);
                if(!royalArchitecture)dressFrontSupports();
                else for(const p of aasanOpenRoyalV13Dress(w,d,stagePalette))add(p.shape,p.p,p.s,p.color,false,p.yaw,p.pitch,p.roll);
                if(royalOpen){
                    for(let i=decorStart;i<result.length;i++)result[i].p[1]+=openDayS1Style.rise;
                    for(const p of aasanOpenS1PhysicalDeckAndLoveseat(openDayS1Style)){
                        add(p.shape,p.p,p.s,p.color,p.glow,p.yaw,p.pitch,p.roll);
                        if(p.texture)result.at(-1).texture=p.texture;
                    }
                }
                break;
            }
            if (reference !== "manual" && stageLook === "theme") {
                for (const part of referenceStageParts(w, d, gardenDay ? "gilded-ceremony" : reference, gardenDay, revealGarden&&!gardenDay,ceremonyFinish)) {
                    add(part.shape, part.p, part.s, part.color, part.glow, part.yaw, part.pitch, part.roll);
                    if (part.texture)
                        result[result.length - 1].texture = part.texture;
                }
                if(!gardenDay)gardenStageReveal(false);
                break;
            }
            if (stageLook !== "theme") {
                for (const part of weddingHeroParts(w, d, stageLook,ceremonyFinish,receptionFinish)) {
                    add(part.shape, part.p, part.s, part.color, part.glow, part.yaw, part.pitch, part.roll);
                    if(part.texture)result.at(-1).texture=part.texture;
                }
                break;
            }
            const garden = t.label === "Ivory Garden", show = t.label === "Winter Sangeet";
            const platform = show ? "#453443" : t.upholstery, floor = garden ? "#c3a384" : "#8a4550";
            box([0, .225, 0], [w, .45, d], platform);
            box([0, .457, 0], [w, .025, d], floor);
            // Fascia and stair profiles remain inside the plan footprint.
            for (const sign of [-1, 1])
                box([0, .295, sign * (d / 2 - .032)], [w * .98, .045, .050], t.gold);
            for (let i = 0; i < 3; i++)
                box([0, .094 + i * .076, d * .445 - i * d * .052], [w * .26, .14 + i * .14, d * .105], "#ac8b66");
            if (stage === "classic" && !show && !garden) {
                posts(1.64, 2.30, t.gold);
                for (const sx of [-1, 1])
                    for (const sz of [-1, 1]) {
                        const px = sx * (w / 2 - .14), pz = sz * (d / 2 - .14);
                        cyl([px, .62, pz], [.28, .17, .28], t.gold);
                        for (let n = 0; n < 4; n++)
                            cyl([px, .82 + n * .46, pz], [.238, .052, .238], t.accent);
                    }
                box([0, 2.84, 0], [w * .99, .16, d * .98], "#baa58b");
                box([0, 2.95, 0], [w, .055, d], t.gold);
                for (let i = 0; i < Math.max(4, Math.ceil(w / .22)); i++) {
                    const count = Math.max(4, Math.ceil(w / .22)), x = ((i + .5) / count - .5) * w * .97;
                    const drop = .115 + .23 * (.5 + .5 * Math.cos(x * 1.7));
                    box([x, 2.80 - drop / 2, -d * .467], [w * .97 / count * .89, drop, .10], i % 2 ? "#e8d4b5" : "#d8bc9b");
                    ball([x, 2.76 - drop, d * .447], [.16, .19, .16], i % 3 ? t.flower : t.accent);
                }
                for (const sign of [-1, 1])
                    for (let j = 0; j < 4; j++)
                        ball([sign * w * .438, 2.59 - j * .125, d * .39], [.25, .26, .28], j % 2 ? t.flower : "#d6a149");
            }
            else if (show) {
                // Stacked LED panels, two truss towers, and a low DJ/VJ console, all within stage.
                box([0, 1.76, -d * .39], [w * .76, 2.47, .13], "#1b1823");
                for (let i = 0; i < 13; i++) {
                    const x = ((i + .5) / 13 - .5) * w * .74;
                    box([x, 1.64 + Math.sin(i * .8) * .22, -d * .343], [w * .041, 1.78, .028], i % 2 ? "#86647f" : "#a97e9f", true);
                }
                for (const sx of [-1, 1]) {
                    const x = sx * w * .431;
                    for (const side of [-1, 1])
                        box([x + side * w * .015, 1.59, -d * .38], [.066, 2.16, .067], "#85818b");
                    for (let j = 0; j < 8; j++)
                        box([x, .60 + j * .26, -d * .37], [w * .065, .051, .078], "#85818b");
                    box([x, 2.72, -d * .33], [.29, .20, .21], "#2d2932");
                }
                box([0, 1.00, -d * .073], [w * .52, 1.05, d * .31], "#25212b");
                box([0, 1.56, -d * .073], [w * .53, .075, d * .32], "#87818c");
                for (const direction of [-1, 1])
                    cyl([direction * w * .135, 1.615, -d * .056], [.32, .04, .32], "#34343e");
                for (let j = 0; j < 7; j++)
                    box([(j - 3) * w * .055, 1.06, d * .09], [w * .033, .20, .022], t.accent, true);
            }
            else {
                // A curved, layered floral arch rather than a recolored square mandap.
                for (const layer of [0, 1]) {
                    const reach = w * (layer ? .34 : .43), archHeight = layer ? 1.92 : 2.32, z = -d * (layer ? .32 : .40);
                    for (let j = 0; j <= 24; j++) {
                        const a = Math.PI * j / 24;
                        const x = reach * Math.cos(a), y = .52 + Math.sin(a) * archHeight;
                        const size = .17 + .04 * Math.sin(j * 4);
                        ball([x, y, z], [size * 1.8, size * 1.55, .23], layer ? t.gold : j % 4 ? t.cloth : t.flower);
                        if (!layer && j % 2 === 0)
                            ball([x + .04, y - .08, z + .07], [.19, .16, .23], j % 4 ? t.flower : t.cloth);
                    }
                }
                for (const sign of [-1, 1])
                    for (let j = 0; j < 8; j++)
                        ball([sign * w * (.34 + .071 * Math.sin(j)), .57 + j * .082, -d * .31 + j * .027], [.28, .23, .25], j % 2 ? t.cloth : t.flower);
            }
            if (!show) {
                const sw = Math.min(w * .58, 2.32), sd = Math.min(d * .44, .85);
                box([0, .75, 0], [sw, .38, sd], t.cloth);
                box([0, 1.02, -sd * .36], [sw, .46, .16], t.cloth);
                for (const side of [-1, 1])
                    box([side * sw * .467, .92, 0], [.14, .17, sd], t.gold);
            }
            break;
        }
        case "dance_floor": {
            // A dance floor is a floor-level, empty parquet surface, not another stage or LED wall.
            const show = t.label === "Winter Sangeet";
            const surface = show ? "#544048" : "#957657", woods = show ? ["#5c4b55", "#5b4851", "#654f55"] : ["#a88764", "#977859", "#ac8e6c"];
            box([0, .019, 0], [w, .038, d], surface);
            const n = Math.max(3, Math.min(15, Math.ceil(w / .50)));
            const m = Math.max(3, Math.min(9, Math.ceil(d / .69)));
            for (let i = 0; i < n; i++)
                for (let j = 0; j < m; j++) {
                    box([(i + .5) * w / n - w / 2, .041, (j + .5) * d / m - d / 2], [w / n * .986, .012, d / m * .986], woods[(i + Math.floor(j / 2)) % woods.length]);
                }
            if (show)
                for (const sign of [-1, 1]) {
                    box([sign * w * .489, .043, 0], [Math.min(.033, w * .02), .014, d * .975], t.accent);
                    box([0, .043, sign * d * .49], [w * .975, .014, Math.min(.033, d * .02)], t.accent);
                }
            break;
        }
        case "buffet":
        case "bar": {
            // Same BF1 dimensions/service choice. No authored upgrade to bar, kitchen, or other fixtures.
            if(aasanBfCounterRounded(o,buffet!=="minimal"&&t.label!=="Ivory Garden",aasanServicePassEnabled()&&
              aasanWeddingServiceDetail(aasanOwnerFeatureSearch()),w,d,aasanOwnerFeatureSearch())){
                const referenceVenue = typeof window !== 'undefined' && new URLSearchParams(aasanOwnerFeatureSearch()).get('reference-venue') === '1';
                const horizontal = w >= d, span = horizontal ? w : d, width = horizontal ? d : w;
                const wood = buffet === "minimal" || t.label === "Ivory Garden";
                const top = o.type === "bar" ? 1.1 : wood ? 1.02 : .93;
                const P = (u, y, v) => horizontal ? [u, y, v] : [v, y, u];
                const S = (u, y, v) => horizontal ? [u, y, v] : [v, y, u];
                // Reference Venue only. Staging reads across both faces without
                // changing serving footprint or making the counter a destination.
                if(referenceVenue && span>=2.60 && width>=.88){
                    const bar=o.type==="bar", skin=wood?"#72533e":"#c8b193", trim=wood?"#b59872":"#a7875b";
                    const dressed=aasanServicePassEnabled(), cloth=dressed&&!bar&&!wood;
                    const serviceStationDetail=dressed&&aasanWeddingServiceDetail(aasanOwnerFeatureSearch());
                    const bfRound=aasanBfCounterRounded(o,cloth,serviceStationDetail,w,d,aasanOwnerFeatureSearch());
                    const bfQuiet=bfRound&&new URLSearchParams(aasanOwnerFeatureSearch()).get("bf1-quiet-materials")==="1";
                    const slab=(u,y,v,a,h,b,c,tex)=>{box(P(u,y,v),S(a,h,b),c);if(tex)result.at(-1).texture=tex;};
                    const round=(u,y,v,diam,h,c)=>cyl(P(u,y,v),[diam,h,diam],c);
                    const bronze="#ad936b", pale="#e8dcc6", steelLight="#bfb9ae", dark="#615b53";
                    const section=(tag,u,y,v,L,h,W,c,finish)=>{
                        add(aasanBfMetricTag(tag,L,W),P(u,y,v),[L,h,W],c,false,horizontal?0:Math.PI/2);
                        result.at(-1).texture=finish;
                    };
                    if(bfRound)section("bf1ToeBevel",0,.080,0,span*.956,.145,width*.86,"#8d765c","bf1-timber");
                    else slab(0,.080,0,span*.956,.145,width*.86,wood?"#594336":"#8f7658","recovered-timber");
                    slab(0,(top+.07)*.50,0,span*(cloth?.861:.948),top-.13,width*(cloth?.758:.87),skin,wood?"recovered-timber":"linen");
                    if(bfRound){
                        // The curved underside replaces, rather than hides behind,
                        // both of the parent's hard visual slabs and filler sheet.
                        section("bf1CounterBevel",0,top+.011,0,span*.997,.068,width*.994,"#c4ad8d",bfQuiet?"bf1-long-grain":"bf1-timber");
                    }else{
                        slab(0,top-.033,0,span*.982,.022,width*.945,trim);
                        slab(0,top+.012,0,span*.997,.066,width*.994,wood?"#b49d82":"#d4bfa3","recovered-timber");
                    }
                    if(cloth){
                        // Conceal the apron in a continuous folded skirt, under an opaque fitted serving top.
                        // The pleats and hem are geometry. No extra studs, enlargement or separate side rail.
                        for(const [shape,color] of [["serviceLinenDrop","#f5eee1"],["serviceLinenHem","#dcd0bb"]]){
                            add(bfRound&&shape==="serviceLinenDrop"?"bf1CornerTuck":shape,P(0,top*.485,0),[span,top,width],color,false,horizontal?0:Math.PI/2);
                            result.at(-1).texture="service-neutral-weave";
                        }
                        if(!bfRound)slab(0,top+.035,0,span*.989,.018,width*.989,"#faf3e5","service-neutral-weave");
                    }
                    // Distinct guest and service faces. Insets sit behind top lip.
                    if(!cloth) for(const face of [-1,1]){
                        const n=Math.max(7,Math.min(32,Math.ceil(span/.16))), rail=face*width*.449;
                        for(let j=0;j<n;j++){
                            const u=((j+.5)/n-.5)*span*.904;
                            slab(u,top*.46,rail,span*.64/n,top*.71,.027,
                                 wood?(j%4===2?"#7e614b":"#8a6c53"):(j%4===1?"#beb093":"#d7c0a1"),wood?"recovered-timber":"linen");
                        }
                        slab(0,.186,rail,span*.92,.043,.024,trim);
                        slab(0,top-.147,rail,span*.92,.028,.024,trim);
                    }
                    if(bar){
                        // Back stock in small groups; lower guest face has empty
                        // glasses and a garnishing/service board, not a picket line.
                        const stock=-width*.224;
                        if(serviceStationDetail){
                            // Fixed champagne and stone finishes. Remain under each existing
                            // countertop lip; no new furniture, position *or* room light.
                            for(const side of [-1,1]){
                                slab(0,top-.064,side*width*.463,span*.954,.018,.014,"#947a61","station-brushed");
                                slab(0,.197,side*width*.464,span*.908,.019,.014,"#a88967","station-brushed");
                                for(const edge of [-1,1])slab(edge*span*.447,.58,side*width*.463,.038,.73,.016,"#998465","station-brushed");
                            }
                        }
                        const glassDia=Math.min(.077,width*.095);
                        for(const [index,u] of [-.383,-.320,-.247,-.128,-.065,.096,.154,.316,.380].entries()){
                            const x=u*span, dBottle=Math.min(.084,span*.030), y=top+.044;
                            const body=[.175,.221,.150,.206][index%4];
                            const color=["#4d6556","#7e6747","#636f66","#907258"][index%4];
                            round(x,y+body*.5,stock,dBottle,body,color);
                            add("cone",P(x,y+body+.019,stock),[dBottle,.042,dBottle],color);
                            round(x,y+body+.051,stock,dBottle*.41,.066,color);
                            round(x,y+body+.088,stock,dBottle*.44,.018,bronze);
                            slab(x,y+body*.48,stock+dBottle*.47,dBottle*.69,.049,.006,index%2?"#c8b08b":"#abb19a");
                            if(dressed){
                                slab(x,y+body*.48+.016,stock+dBottle*.502,dBottle*.46,.005,.003,index%2?"#735f4b":"#677469");
                                slab(x,y+body*.48-.008,stock+dBottle*.502,dBottle*.30,.003,.003,"#e3d8c6");
                            }
                        }
                        for(let j=0;j<8;j++){
                            const u=span*([-.36,-.295,-.18,-.118,.12,.182,.30,.363][j]),v=width*.183-(j%2)*.061;
                            if(serviceStationDetail){
                                const short=j%3===0, h=short?.113:.180,wGlass=Math.min(short?.103:.099,width*.112),v0=v-(short?.022:0);
                                for(const isRim of [false,true]){
                                    const kind=(short?"serviceTumbler":"serviceStem")+(isRim?"Rim":"Wall");
                                    add(kind,P(u,top+.045+h/2,v0),[wGlass,h,wGlass],isRim?"#f0ede2":"#e2ede9");
                                    result.at(-1).texture=isRim?"station-clear-rim":"station-clear-wall";
                                }
                            }else if(dressed){
                                const v0=v-(j%3===0?.022:0),h=j%3===0?.121:.151;
                                // Hollow bowls in usable stations, a centered garnish board stays separate.
                                add("serviceGlassGoblet",P(u,top+.045+h/2,v0),[glassDia,h,glassDia],j%3===0?"#d6e5e3":"#e1e8e3");
                                result.at(-1).texture="service-clear-optic";
                            }else{
                                round(u,top+.051,v,glassDia*.78,.015,"#aab2a8");
                                round(u,top+.079,v,glassDia*.175,.047,"#aab2a8");
                                round(u,top+.120,v,glassDia*.74,.039,"#bbc4b6");
                                round(u,top+.141,v,glassDia*.80,.012,"#d4d7c7");
                            }
                        }
                        slab(span*.002,top+.054,width*.24,span*.17,.024,width*.26,"#75614b","recovered-timber");
                        for(const u of [-.046,0,.045])round(span*u,top+.080,width*.24,.045,.025,"#9e925d");
                    } else if(serviceStationDetail){
                        const shape=(kind,u,y,v,l,h,b,c,tex)=>{
                            if(bfRound&&kind==="serviceSilverPan"){section("bf1ChefPan",u,y,v,l,h,b,c,tex);return;}
                            if(bfRound&&kind==="serviceWeddingLid"){section("bf1ChefLid",u,y,v,l,h,b,c,tex);return;}
                            add(kind,P(u,y,v),[l,h,b],c,false,horizontal?0:Math.PI/2);
                            result.at(-1).texture=tex;
                        };
                        const stone=(u,y,v,d,h,c,tex)=>{
                            round(u,y,v,d,h,c);result.at(-1).texture=tex;
                        };
                        const hardware=(u,y,v,L,h,W,c,tex)=>{
                            if(bfRound&&tex==="station-brushed"){
                                add("bf1SoftHardware",P(u,y,v),[L,h,W],c,false,horizontal?0:Math.PI/2);result.at(-1).texture=tex;
                            }else slab(u,y,v,L,h,W,c,tex);
                        };
                        aasanWeddingTableware({span,width,top,shape,block:hardware,round:stone,quietFinish:bfQuiet});
                    } else {
                        // Plate start, main courses in matching chafers, then
                        // a separate finishing bowl/napkin area.
                        const pitch=Math.min(.58,span*.158), v=-width*.115;
                        for(const u of [-.401,-.326])for(let j=0;j<5;j++)
                            round(span*u,top+.053+j*.014,width*.15,Math.min(.205,span*.060),.012,j%2?pale:"#d2c7b2");
                        const centers=[-.174,.001,.176];
                        for(const [i,u] of centers.entries()){
                            const x=span*u, deep=Math.min(.323,width*.44);
                            slab(x,top+.079,v,pitch,.066,deep,dark);
                            slab(x,top+.119,v,pitch*.94,.037,deep*.96,steelLight);
                            if(dressed&&i<2){
                              add("serviceChaferLid",P(x,top+.167,v),[pitch*.91,.069,deep*.89],"#b9b6ae",false,horizontal?0:Math.PI/2);
                              result.at(-1).texture="service-alloy";
                            }else if(i<2){
                              slab(x,top+.153,v,pitch*.88,.048,deep*.86,"#a8a6a1");
                              slab(x,top+.188,v,pitch*.69,.029,deep*.67,"#c8c5bc");
                            }else{
                              round(x,top+.16,v,Math.min(deep,pitch)*.88,.080,"#9f9686");
                              round(x,top+.205,v,Math.min(deep,pitch)*.70,.028,"#c1b7a6");
                            }
                            slab(x,top+.221,v,pitch*.23,.021,.035,bronze);
                            for(const side of [-1,1])slab(x,top+.118,v+side*deep*.48,pitch*.32,.030,.017,bronze);
                            slab(x,top+.053,width*.323,pitch*.62,.015,.048,"#aa9277");
                        }
                        round(span*.355,top+.067,width*.032,Math.min(.24,span*.083),.046,"#b8ab90");
                        round(span*.355,top+.108,width*.032,Math.min(.21,span*.073),.048,"#827860");
                        for(let i=0;i<5;i++)slab(span*.358,top+.055+i*.010,width*.255,span*.095,.008,width*.115,i%2?"#c7b08f":pale,"linen");
                    }
                    break;
                }
                if (wood) {
                    box([0, top * .41, 0], [w * .95, top * .83, d * .92], "#5e4339");
                    for (let i = 0; i < Math.min(55, Math.ceil(span / .13)); i++) {
                        const n = Math.min(55, Math.ceil(span / .13)), u = ((i + .5) / n - .5) * span * .95;
                        for (const sign of [-1, 1])
                            box(P(u, top * .43, sign * width * .46), S(span * .68 / n, top * .82, .036), i % 2 ? "#89624b" : "#74513d");
                    }
                    box([0, top + .03, 0], [w, .07, d], "#b49d87");
                    if (o.type === "buffet") {
                        for (const side of [-1, 1])
                            cyl(P(side * span * .41, top + .37, -width * .33), [.072, .67, .072], steel);
                        box(P(0, top + .69, -width * .33), S(span * .88, .11, .13), steel);
                        for (const side of [-1, 1])
                            ball(P(side * span * .25, top + .58, -width * .33), [.20, .16, .20], "#f1d5a8", true);
                    }
                }
                else {
                    box([0, top * .51, 0], [w * .98, top, d * .98], "#d6c1a6");
                    for (let i = 0; i < Math.min(48, Math.ceil(span / .16)); i++) {
                        const n = Math.min(48, Math.ceil(span / .16)), u = ((i + .5) / n - .5) * span * .97;
                        for (const sign of [-1, 1])
                            box(P(u, top * .49, sign * width * .49), S(span * .64 / n, top * .92, .028), i % 2 ? "#e5d6c0" : "#cdb397");
                    }
                    box([0, top + .035, 0], [w, .07, d], t.cloth);
                }
                const count = Math.max(1, Math.min(12, Math.floor(span / .56)));
                for (let i = 0; i < count; i++) {
                    const u = ((i + .5) / count - .5) * span;
                    if (referenceVenue && o.type === "bar" && width>=.42 && span>=.58) {
                        const dia=Math.min(.097,width*.20,span/count*.35), tall=.175+((i*7)%3)*.040;
                        const c=["#62583b","#466355","#8c634a","#68796b"][i%4], v=-width*.11;
                        cyl(P(u,top+.069+tall/2,v),[dia,tall,dia],c);
                        const shoulder=[dia*.93,.048,dia*.93];add("cone",P(u,top+.069+tall+.021,v),shoulder,c);
                        cyl(P(u,top+.069+tall+.055,v),[dia*.39,.070,dia*.39],c);
                        cyl(P(u,top+.069+tall+.093,v),[dia*.42,.016,dia*.42],"#b4a279");
                        box(P(u,top+.13,v+dia*.47),S(dia*.73,.044,dia*.05),"#ceb38b");
                        if(i%3===0){
                            const g=u+dia*.90, gz=width*.15;
                            cyl(P(g,top+.079,gz),[dia*.64,.017,dia*.64],"#a9b6ad");
                            cyl(P(g,top+.113,gz),[dia*.13,.060,dia*.13],"#bdc9c0");
                            cyl(P(g,top+.167,gz),[dia*.48,.049,dia*.48],"#a6b4aa");
                        }
                    } else if (referenceVenue && o.type==="buffet" && width>=.65 && span>=1.1) {
                        const tw=Math.min(span/count*.73,.50), td=Math.min(width*.56,.40);
                        box(P(u,top+.105,0),S(tw,.066,td),"#626265");
                        box(P(u,top+.145,0),S(tw*.94,.043,td*.92),"#aea8a0");
                        box(P(u,top+.178,0),S(tw*.72,.027,td*.73),"#bcb8b0");
                        box(P(u,top+.202,0),S(tw*.26,.028,.044),"#695a50");
                    } else if (o.type === "bar") {
                        cyl(P(u, top + .2, 0), [.115, .26, .115], i % 2 ? "#785947" : "#526857");
                        cyl(P(u, top + .366, 0), [.05, .08, .05], t.gold);
                    }
                    else {
                        const tw = Math.min(span / count * .75, .54), td = Math.min(width * .59, .45);
                        box(P(u, top + .11, .05), S(tw, .08, td), steel);
                        if (wood && i % 3 === 0) {
                            cyl(P(u, top + .17, .05), [td * .91, .16, td * .91], "#353338");
                            box(P(u, top + .19, -td * .49), S(tw * .20, .037, .13), t.gold);
                        }
                        else {
                            ball(P(u, top + .155, .05), S(tw * .88, .16, td * .87), steel);
                            box(P(u, top + .24, .05), S(tw * .29, .037, .037), "#5c5450");
                        }
                    }
                }
                if (floral && o.type === "buffet" && span >= 1.8 && width >= .8) {
                    for (const [i, u] of [-.433, .421].entries()) {
                        const x = horizontal ? u * span : -.282 * width, z = horizontal ? -.282 * width : u * span;
                        leaves(x, top + .08, z, .105, i);
                        rosette(x, top + .102, z, .075, i, "#c39882");
                    }
                }
                break;
            }
            const referenceVenue = typeof window !== 'undefined' && new URLSearchParams(aasanOwnerFeatureSearch()).get('reference-venue') === '1';
            const horizontal = w >= d, span = horizontal ? w : d, width = horizontal ? d : w;
            const wood = buffet === "minimal" || t.label === "Ivory Garden";
            const top = o.type === "bar" ? 1.1 : wood ? 1.02 : .93;
            const P = (u, y, v) => horizontal ? [u, y, v] : [v, y, u];
            const S = (u, y, v) => horizontal ? [u, y, v] : [v, y, u];
            // Reference Venue only. Staging reads across both faces without
            // changing serving footprint or making the counter a destination.
            if(referenceVenue && span>=2.60 && width>=.88){
                const bar=o.type==="bar", skin=wood?"#72533e":"#c8b193", trim=wood?"#b59872":"#a7875b";
                const slab=(u,y,v,a,h,b,c,tex)=>{box(P(u,y,v),S(a,h,b),c);if(tex)result.at(-1).texture=tex;};
                const round=(u,y,v,diam,h,c)=>cyl(P(u,y,v),[diam,h,diam],c);
                const bronze="#ad936b", pale="#e8dcc6", steelLight="#bfb9ae", dark="#615b53";
                slab(0,.080,0,span*.956,.145,width*.86,wood?"#594336":"#8f7658","recovered-timber");
                slab(0,(top+.07)*.50,0,span*.948,top-.13,width*.87,skin,wood?"recovered-timber":"linen");
                slab(0,top-.033,0,span*.982,.022,width*.945,trim);
                slab(0,top+.012,0,span*.997,.066,width*.994,wood?"#b49d82":"#d4bfa3","recovered-timber");
                // Distinct guest and service faces. Insets sit behind top lip.
                for(const face of [-1,1]){
                    const n=Math.max(7,Math.min(32,Math.ceil(span/.16))), rail=face*width*.449;
                    for(let j=0;j<n;j++){
                        const u=((j+.5)/n-.5)*span*.904;
                        slab(u,top*.46,rail,span*.64/n,top*.71,.027,
                             wood?(j%4===2?"#7e614b":"#8a6c53"):(j%4===1?"#beb093":"#d7c0a1"),wood?"recovered-timber":"linen");
                    }
                    slab(0,.186,rail,span*.92,.043,.024,trim);
                    slab(0,top-.147,rail,span*.92,.028,.024,trim);
                }
                if(bar){
                    // Back stock in small groups; lower guest face has empty
                    // glasses and a garnishing/service board, not a picket line.
                    const stock=-width*.224;
                    const glassDia=Math.min(.077,width*.095);
                    for(const [index,u] of [-.383,-.320,-.247,-.128,-.065,.096,.154,.316,.380].entries()){
                        const x=u*span, dBottle=Math.min(.084,span*.030), y=top+.044;
                        const body=[.175,.221,.150,.206][index%4];
                        const color=["#4d6556","#7e6747","#636f66","#907258"][index%4];
                        round(x,y+body*.5,stock,dBottle,body,color);
                        add("cone",P(x,y+body+.019,stock),[dBottle,.042,dBottle],color);
                        round(x,y+body+.051,stock,dBottle*.41,.066,color);
                        round(x,y+body+.088,stock,dBottle*.44,.018,bronze);
                        slab(x,y+body*.48,stock+dBottle*.47,dBottle*.69,.049,.006,index%2?"#c8b08b":"#abb19a");
                    }
                    for(let j=0;j<8;j++){
                        const u=span*([-.36,-.295,-.18,-.118,.12,.182,.30,.363][j]),v=width*.183-(j%2)*.061;
                        round(u,top+.051,v,glassDia*.78,.015,"#aab2a8");
                        round(u,top+.079,v,glassDia*.175,.047,"#aab2a8");
                        round(u,top+.120,v,glassDia*.74,.039,"#bbc4b6");
                        round(u,top+.141,v,glassDia*.80,.012,"#d4d7c7");
                    }
                    slab(span*.002,top+.054,width*.24,span*.17,.024,width*.26,"#75614b","recovered-timber");
                    for(const u of [-.046,0,.045])round(span*u,top+.080,width*.24,.045,.025,"#9e925d");
                } else {
                    // Plate start, main courses in matching chafers, then
                    // a separate finishing bowl/napkin area.
                    const pitch=Math.min(.58,span*.158), v=-width*.115;
                    for(const u of [-.401,-.326])for(let j=0;j<5;j++)
                        round(span*u,top+.053+j*.014,width*.15,Math.min(.205,span*.060),.012,j%2?pale:"#d2c7b2");
                    const centers=[-.174,.001,.176];
                    for(const [i,u] of centers.entries()){
                        const x=span*u, deep=Math.min(.323,width*.44);
                        slab(x,top+.079,v,pitch,.066,deep,dark);
                        slab(x,top+.119,v,pitch*.94,.037,deep*.96,steelLight);
                        if(i<2){
                          slab(x,top+.153,v,pitch*.88,.048,deep*.86,"#a8a6a1");
                          slab(x,top+.188,v,pitch*.69,.029,deep*.67,"#c8c5bc");
                        }else{
                          round(x,top+.16,v,Math.min(deep,pitch)*.88,.080,"#9f9686");
                          round(x,top+.205,v,Math.min(deep,pitch)*.70,.028,"#c1b7a6");
                        }
                        slab(x,top+.221,v,pitch*.23,.021,.035,bronze);
                        for(const side of [-1,1])slab(x,top+.118,v+side*deep*.48,pitch*.32,.030,.017,bronze);
                        slab(x,top+.053,width*.323,pitch*.62,.015,.048,"#aa9277");
                    }
                    round(span*.355,top+.067,width*.032,Math.min(.24,span*.083),.046,"#b8ab90");
                    round(span*.355,top+.108,width*.032,Math.min(.21,span*.073),.048,"#827860");
                    for(let i=0;i<5;i++)slab(span*.358,top+.055+i*.010,width*.255,span*.095,.008,width*.115,i%2?"#c7b08f":pale,"linen");
                }
                break;
            }
            if (wood) {
                box([0, top * .41, 0], [w * .95, top * .83, d * .92], "#5e4339");
                for (let i = 0; i < Math.min(55, Math.ceil(span / .13)); i++) {
                    const n = Math.min(55, Math.ceil(span / .13)), u = ((i + .5) / n - .5) * span * .95;
                    for (const sign of [-1, 1])
                        box(P(u, top * .43, sign * width * .46), S(span * .68 / n, top * .82, .036), i % 2 ? "#89624b" : "#74513d");
                }
                box([0, top + .03, 0], [w, .07, d], "#b49d87");
                if (o.type === "buffet") {
                    for (const side of [-1, 1])
                        cyl(P(side * span * .41, top + .37, -width * .33), [.072, .67, .072], steel);
                    box(P(0, top + .69, -width * .33), S(span * .88, .11, .13), steel);
                    for (const side of [-1, 1])
                        ball(P(side * span * .25, top + .58, -width * .33), [.20, .16, .20], "#f1d5a8", true);
                }
            }
            else {
                box([0, top * .51, 0], [w * .98, top, d * .98], "#d6c1a6");
                for (let i = 0; i < Math.min(48, Math.ceil(span / .16)); i++) {
                    const n = Math.min(48, Math.ceil(span / .16)), u = ((i + .5) / n - .5) * span * .97;
                    for (const sign of [-1, 1])
                        box(P(u, top * .49, sign * width * .49), S(span * .64 / n, top * .92, .028), i % 2 ? "#e5d6c0" : "#cdb397");
                }
                box([0, top + .035, 0], [w, .07, d], t.cloth);
            }
            const count = Math.max(1, Math.min(12, Math.floor(span / .56)));
            for (let i = 0; i < count; i++) {
                const u = ((i + .5) / count - .5) * span;
                if (referenceVenue && o.type === "bar" && width>=.42 && span>=.58) {
                    const dia=Math.min(.097,width*.20,span/count*.35), tall=.175+((i*7)%3)*.040;
                    const c=["#62583b","#466355","#8c634a","#68796b"][i%4], v=-width*.11;
                    cyl(P(u,top+.069+tall/2,v),[dia,tall,dia],c);
                    const shoulder=[dia*.93,.048,dia*.93];add("cone",P(u,top+.069+tall+.021,v),shoulder,c);
                    cyl(P(u,top+.069+tall+.055,v),[dia*.39,.070,dia*.39],c);
                    cyl(P(u,top+.069+tall+.093,v),[dia*.42,.016,dia*.42],"#b4a279");
                    box(P(u,top+.13,v+dia*.47),S(dia*.73,.044,dia*.05),"#ceb38b");
                    if(i%3===0){
                        const g=u+dia*.90, gz=width*.15;
                        cyl(P(g,top+.079,gz),[dia*.64,.017,dia*.64],"#a9b6ad");
                        cyl(P(g,top+.113,gz),[dia*.13,.060,dia*.13],"#bdc9c0");
                        cyl(P(g,top+.167,gz),[dia*.48,.049,dia*.48],"#a6b4aa");
                    }
                } else if (referenceVenue && o.type==="buffet" && width>=.65 && span>=1.1) {
                    const tw=Math.min(span/count*.73,.50), td=Math.min(width*.56,.40);
                    box(P(u,top+.105,0),S(tw,.066,td),"#626265");
                    box(P(u,top+.145,0),S(tw*.94,.043,td*.92),"#aea8a0");
                    box(P(u,top+.178,0),S(tw*.72,.027,td*.73),"#bcb8b0");
                    box(P(u,top+.202,0),S(tw*.26,.028,.044),"#695a50");
                } else if (o.type === "bar") {
                    cyl(P(u, top + .2, 0), [.115, .26, .115], i % 2 ? "#785947" : "#526857");
                    cyl(P(u, top + .366, 0), [.05, .08, .05], t.gold);
                }
                else {
                    const tw = Math.min(span / count * .75, .54), td = Math.min(width * .59, .45);
                    box(P(u, top + .11, .05), S(tw, .08, td), steel);
                    if (wood && i % 3 === 0) {
                        cyl(P(u, top + .17, .05), [td * .91, .16, td * .91], "#353338");
                        box(P(u, top + .19, -td * .49), S(tw * .20, .037, .13), t.gold);
                    }
                    else {
                        ball(P(u, top + .155, .05), S(tw * .88, .16, td * .87), steel);
                        box(P(u, top + .24, .05), S(tw * .29, .037, .037), "#5c5450");
                    }
                }
            }
            if (floral && o.type === "buffet" && span >= 1.8 && width >= .8) {
                for (const [i, u] of [-.433, .421].entries()) {
                    const x = horizontal ? u * span : -.282 * width, z = horizontal ? -.282 * width : u * span;
                    leaves(x, top + .08, z, .105, i);
                    rosette(x, top + .102, z, .075, i, "#c39882");
                }
            }
            break;
        }
        case "gate":
        case "open_side": {
            const gate = o.type === "gate", height = gate ? 2.7 : 2.4, col = gate ? t.gold : "#6e9db3";
            const horiz = w >= d, span = horiz ? w : d, thick = Math.min(w, d), post = Math.min(.18, thick * .45, span * .33);
            for (const sign of [-1, 1]) {
                const a = sign * (span / 2 - post / 2);
                box([horiz ? a : 0, height / 2, horiz ? 0 : a], [post, height, post], col);
            }
            box([0, height, 0], horiz ? [span, .18, Math.min(thick, .24)] : [Math.min(thick, .24), .18, span], gate ? col : t.cloth);
            const referenceVenue = typeof window !== 'undefined' && new URLSearchParams(aasanOwnerFeatureSearch()).get('reference-venue') === '1';
            if(referenceVenue && gate && span>=2.8 && thick>=.4){
                const P=(u,y,z)=>horiz?[u,y,z]:[z,y,u], S=(u,y,z)=>horiz?[u,y,z]:[z,y,u];
                const silk="#e3ceb0", shade="#c6aa82", tie="#8a6344";
                const woven=(p,s,c)=>{box(p,s,c);result.at(-1).texture="linen";};
                for(const face of [-1,1]){
                    const z=face*Math.min(.121,thick*.28);
                    for(const edge of [-1,1]){
                        const x=edge*(span*.5-post*.5);
                        for(const split of [-1,0,1])woven(P(x+split*post*.25,1.410,z+face*.017*Math.cos(split)),S(post*.235,2.43,.036),split===0?shade:silk);
                        for(const y of [.52,1.42,2.29])box(P(x,y,z+face*.02),S(post*.90,.043,.032),tie);
                    }
                    const cells=34, rail=span-.11;
                    box(P(0,2.785,z),S(rail,.062,.062),tie);
                    for(let i=0;i<cells;i++){
                        const u=(i+.5)/cells, x=(u-.5)*rail;
                        const h=.039+.103*Math.sin(u*Math.PI*2)**2;
                        woven(P(x,2.799-h*.50,z+face*.016*Math.sin(i*2.15)),S(rail/cells*.975,h,.044),i%4===2?shade:silk);
                    }
                    for(let k=0;k<33;k++){
                        const u=(k+.5)/33, cluster=u<.33||u>.76;
                        if(!cluster&&k%4!==0)continue;
                        const x=(u-.5)*(rail-.21),y=2.752+.039*Math.sin(k*2.18);
                        for(let j=0;j<5;j++){
                            const a=j*1.256+k*.45;
                            add("petal",P(x+.014*Math.cos(a),y+.012*Math.sin(a),z+face*.039),S(.061,.036,.055),k%7===0?"#a65d50":k%3===0?"#e2c69a":"#d69652",false,a,1.05,.10);
                        }
                    }
                }
            } else if (gate && floral) {
                for (const [j, start, count] of [[0, -.37, 7], [1, .26, 5]]) {
                    for (let i = 0; i < count; i++) {
                        const a = (start + i * .032) * span;
                        const x = horiz ? a : 0, z = horiz ? 0 : a;
                        const y = height - .11 - .08 * Math.sin(i * .9 + j);
                        leaves(x, y + .019, z, .121, j + i * .68);
                        rosette(x, y, z, .084 + .016 * (i % 3), i + j, .26 + i * .04 > .44 ? "#ac746d" : "#d2ab91");
                    }
                }
            }
            else if (gate)
                for (let i = 0; i < Math.ceil(span / .27); i++) {
                    const a = -span / 2 + (i + .5) * span / Math.ceil(span / .27);
                    rosette(horiz ? a : 0, height - .18, horiz ? 0 : a, Math.min(.12, post * .83), i, i % 3 === 0 ? "#c48753" : "#d6aa68");
                }
            if (!gate)
                for (let i = 0; i < 7; i++) {
                    const a = ((i + .5) / 7 - .5) * span;
                    box([horiz ? a : 0, .035, horiz ? 0 : a], horiz ? [span / 14, .025, thick * .64] : [thick * .64, .025, span / 14], "#9bc5da", true);
                }
            break;
        }
        case "washroom":
            if(restoredOpenService){
              box([0,.093,0],[w*.96,.186,d*.962],"#594e42");
              box([0,1.19,0],[w*.91,2.19,d*.916],"#504035");
              box([0,2.346,0],[w*.994,.13,d*.997],"#443832");
              for(const sign of [-1,1]){
                for(let j=0;j<8;j++)box([sign*w*.476,1.208,(j-3.5)*d*.105],[w*.026,1.96,d*.087],j%4===0?"#786351":"#6a5747");
                for(let j=0;j<6;j++)box([(j-2.5)*w*.135,1.208,sign*d*.478],[w*.112,1.96,d*.025],j%3===0?"#796453":"#695647");
              }
              box([0,1.01,d*.485],[w*.36,1.75,d*.018],"#4b3c36");
              box([w*.122,1.03,d*.498],[w*.025,.11,d*.004],"#bd996a");
              box([-w*.490,1.84,d*.14],[w*.017,.24,d*.25],"#c4a87c");
              box([-w*.499,1.84,d*.105],[w*.002,.120,d*.036],"#53453b");
              box([-w*.499,1.84,d*.175],[w*.002,.120,d*.036],"#53453b");
              box([0,2.062,d*.495],[w*.34,.17,d*.008],"#c7af86");
              break;
            }
            box([0, 1.2, 0], [w, 2.4, d], t.cloth);
            box([0, 2.46, 0], [w, .12, d], t.gold);
            box([0, .89, d / 2 + .012], [w * .32, 1.78, .036], t.upholstery);
            box([0, 2.06, d / 2 + .026], [w * .58, .25, .04], "#63898e", true);
            break;
        case "heater":
            cyl([0, .07, 0], [r * 1.2, .14, r * 1.2], t.gold);
            cyl([0, 1, 0], [.10, 1.85, .10], steel);
            cyl([0, 1.79, 0], [r * .47, .38, r * .47], "#ff9b45", true);
            add("cone", [0, 2.06, 0], [r * 2, .20, r * 2], t.gold);
            break;
        case "speaker": {
            const tower = t.label === "Winter Sangeet", compact = t.label === "Ivory Garden";
            cyl([0, .055, 0], [r * 1.53, .11, r * 1.53], "#312e35");
            if (!tower)
                cyl([0, .52, 0], [.087, .96, .087], "#6f6c71");
            const height = compact ? .53 : tower ? 1.30 : .74, center = tower ? height / 2 + .11 : 1.23;
            box([0, center, 0], [r * (tower ? 1.32 : 1.17), height, r * .87], "#2f2d35");
            box([0, center, r * .445], [r * 1.10, height * .9, .024], "#46434a");
            for (const y of (tower ? [.30, .63, .94] : [center - height * .22, center + height * .22])) {
                ball([0, y, r * .46], [r * .68, height * .24, .035], "#29272e");
                ball([0, y, r * .485], [r * .24, height * .083, .014], "#59565e");
            }
            if (/dj|vj|av\b/i.test(o.label ?? "") || tower) {
                box([0, .29, -r * .37], [r * 1.22, .57, r * .43], t.upholstery);
                box([0, .595, -r * .37], [r * 1.25, .053, r * .45], "#6e6970");
                for (const sign of [-1, 1])
                    cyl([sign * r * .33, .632, -r * .37], [r * .31, .024, r * .31], "#282730");
                for (let i = 0; i < 5; i++)
                    box([(i - 2) * r * .079, .635, -r * .40], [.014, .021, .06], t.accent, true);
                if (tower)
                    for (let i = 0; i < 6; i++)
                        box([(i - 2.5) * r * .17, .32, -r * .598], [r * .12, .14, .016], t.accent, true);
            }
            break;
        }
        case "parking": {
            box([0, .039, 0], [w, .078, d], "#56545b");
            for (let i = 0; i < 5; i++) {
                const x = ((i + .5) / 5 - .5) * w;
                box([x - w * .096, .083, 0], [.035, .012, d * .88], "#e6d7b5");
                if (i % 2 === 0) {
                    box([x, .25, 0], [w * .125, .33, d * .58], i === 0 ? t.upholstery : t.gold);
                    box([x, .50, 0], [w * .104, .23, d * .28], "#a3a5aa");
                    for (const sx of [-1, 1])
                        for (const sz of [-1, 1])
                            box([x + sx * w * .063, .15, sz * d * .19], [w * .025, .17, d * .12], dark);
                }
            }
            break;
        }
        case "path": {
            const main = /main/i.test(o.label ?? "");
            const zBias = (o.id.length + o.id.charCodeAt(o.id.length - 1) % 13) * .000034;
            const y = (main ? .008 : .003) + zBias;
            const textured = (p, size, color, texture) => {
                box(p, size, color);
                result[result.length - 1].texture = texture;
            };
            if (outdoorAisle) {
                const base = obstructed ? "#a96d72" : "#8d8573";
                textured([0, y, 0], [w, .010, d], base, "paver");
                const cols = Math.max(1, Math.min(7, Math.ceil(w / .47))), rows = Math.max(1, Math.min(65, Math.ceil(d / .57)));
                const stones = obstructed ? ["#a36f75", "#ad7f82"] : ["#b0a38b", "#9e937f", "#b8ac96", "#a69e8b"];
                for (let i = 0; i < cols; i++)
                    for (let j = 0; j < rows; j++) {
                        textured([((i + .5) / cols - .5) * w, y + .010, ((j + .5) / rows - .5) * d], [w / cols * .976, .016, d / rows * .976], stones[(i * 3 + j * 7 + Math.floor(j / 3)) % stones.length], "paver");
                    }
            }
            else {
                const material = obstructed ? "#a86975" : main ? (gilded ? "#8d4248" : "#9a635d") : "#aa8171";
                const edge = obstructed ? "#dda0a5" : main ? (gilded ? "#e5d2b2" : "#cfa67f") : "#c6a58c";
                textured([0, y, 0], [w, .007, d], material, "runner");
                if (main)
                    for (const sign of [-1, 1]) {
                        textured([sign * w * .449, y + .005, 0], [Math.min(gilded ? .075 : .039, w * .065), .005, d * .99], edge, "runner");
                    }
                if (main && gilded)
                    for (let j = 0; j < Math.min(180, Math.ceil(d * 7)); j++) {
                        const x = Math.sin(j * 2.231) * w * .366, z = ((j + .5) / Math.ceil(d * 7) - .5) * d * .985;
                        add("sphere", [x, y + .009, z], [.061, .012, .036], j % 5 === 0 ? "#b16062" : j % 3 ? "#742f39" : "#9e5459", false, j * 2.41);
                    }
            }
            break;
        }
    }
    if (objInspectable(o.type))
        for (const part of result)
            part.inspectId = o.id;
    return result;
}

function objInspectable(type) {
    return type === "stage" || type === "dance_floor" || type === "speaker";
}

function aasanGardenStockChairRoundover(theme,diningRoom,reference,gardenDay,search){
    const q=new URLSearchParams(search);
    return diningRoom==="lawn"&&reference==="evening-lawn"&&q.get("reference-venue")==="1"&&q.get("garden-stock-chair-round-v6")==="1"&&
        (gardenDay?theme.label==="Royal Marigold":theme.label!=="Floral Decor"&&theme.label!=="Winter Sangeet");
}

function aasanGardenReferenceChairParts(parts,each,link,day,selected,theme,cloth,fullBack=false){
    const oldTop=Math.max(...parts.map(p=>p.p[1]+.5*(Math.abs(Math.cos(p.roll||0))*p.s[1]+Math.abs(Math.sin(p.roll||0))*p.s[0])));
    const pad=parts.find(p=>p.p[1]>=.452&&p.p[1]<=.506&&p.s[0]>.30&&p.s[2]>.281);
    const solidBack=parts.find(p=>p.p[1]>.65&&p.s[1]>.275&&p.s[0]>.30);
    const cap=parts.filter(p=>p.p[1]>.86&&p.s[0]>.29&&p.s[2]<.09).sort((a,b)=>b.p[1]-a.p[1])[0];
    const legs=parts.filter(p=>p.p[1]<.28&&p.s[1]>.32&&p.s[0]<.087&&p.s[2]<.085);
    if(!pad||legs.length!==4||!Number.isFinite(oldTop)||oldTop<.87||oldTop>1.01)return null;
    const feet=legs.map(p=>({...p,shape:"garden-chair-v7-leg"}));
    const rails=parts.filter(p=>p.p[1]>.15&&p.p[1]<.32&&p.s[1]<.07&&p.s[2]>.22);
    const seatBox=parts.find(p=>p.p[1]<pad.p[1]&&p.p[1]>.36&&p.s[0]>.35&&p.s[2]>.32);
    const finish=cap?.color??(selected?"#d8b377":theme.gold), padY=pad.p[1]+pad.s[1]/2;
    const backWidth=cap?.s[0]??solidBack?.s[0]??(theme.label==="Ivory Garden"?.38:.405),z=.162;
    const keep=[...feet,...rails.map(p=>({...p,shape:"garden-stock-chair-chamfer"})),
      ...(seatBox?[{...seatBox,shape:"garden-stock-chair-chamfer"}]:[]),{...pad,shape:"garden-chair-v7-pad"}];
    const inset=Math.min(.171,backWidth*.5-.012),joint=.048;
    const crestH=day?.066:.070;
    each([0,oldTop-crestH*.5,z],[backWidth,crestH,Math.min(.056,cap?.s[2]??.054)],finish,"garden-chair-v7-crest");
    const upper=oldTop-.033,lower=padY-.047;
    for(const sign of [-1,1])link([sign*inset,lower,z],[sign*(inset-.005),upper,z+.012],finish,.035);
    const shell=Boolean(cloth&&fullBack);
    if(!shell&&day){
        for(const sign of [-1,1])link([sign*(inset-.014),padY+.036,z+sign*.010],
            [-sign*(inset-.012),oldTop-.069,z+sign*.010],finish,.025);
    }else if(!day){
        if(!shell)for(const t of [.258,.496,.733])each([0,padY+(oldTop-padY)*t,z+.006],
            [2*inset+.016,.019,.026],finish,"garden-chair-v7-rail");
        if(!seatBox){
            each([0,pad.p[1]-pad.s[1]*.5+.009,0],[pad.s[0]*.897,.024,pad.s[2]*.908],finish,"garden-stock-chair-chamfer");
        }
    }
    if(shell)aasanGardenFullBackFixture(aasanGardenFittedBackSpec(inset,oldTop,padY),pad,inset,finish,each,cloth);
    else if(cloth)aasanGardenChairFittedBackCloth(day,pad,inset,oldTop,padY,cloth);
    return {...{keep:keep},oldTop,padY};
}

function aasanGardenQuadFieldPole(x,z,sx,sz,w,d){
    return {p:[x+sx*.31,6.66,z+sz*.31],target:[x+sx*(w*.43+1.10),.68,z+sz*(d*.50+.95)],
        distance:Math.min(50,Math.max(36,Math.hypot(w,d)*.89)),angle:.725,height:6.92,
        fieldPower:2480,fieldPenumbra:.78,stadiumField:true,stadiumQuad:true};
}

function aasanGardenFittedBackSpec(inset,crest,seat){
    const base=seat+.047,lim=crest-.046, y=(base+lim)*.5,height=Math.min(.345,lim-base);
    const width=Math.min(.296,2*inset-.043);
    return {width,height,y,bottom:y-height*.5,top:y+height*.5,depth:.041,z:.150};
}

function aasanGardenFullBackFixture(spec,pad,inset,wood,each,cloth){
    const {y,width,height,z,depth,bottom}=spec;
    // Continuous cloth closes the opening on both sides. Four perimeter
    // hinge/tie loops meet the wooden uprights; no slat crosses its face.
    cloth([0,y,z],[width,height,depth],pad.color,"garden-chair-v9-fitted-shell");
    for(const s of [-1,1]){
        const x=s*(width*.5+inset)*.5,dx=inset-width*.5+.020;
        for(const t of [.25,.74]){
            const h=bottom+height*t;
            each([x,h,.173],[dx,.020,.028],wood,"garden-stock-chair-chamfer");
            cloth([s*(width*.5+.002),h,.164],[.018,.024,.033],pad.color,"garden-chair-v8-back-tie");
        }
    }
    // A separate little lower joining member is visibly below the shell,
    // not hidden inside or painted over the upholstery.
    each([0,bottom-.019,.168],[2*inset+.012,.018,.025],wood,"garden-chair-v7-rail");
}

function aasanGardenChairFittedBackCloth(day,pad,inset,oldTop,seatY,place){
    // Miniature fitted upholstery with stitched-edge curvature. The ties
    // coincide with the low X members by day, and the middle slat by night.
    const railY=seatY+(oldTop-seatY)*(day?.32:.496), y=railY-(day?.008:.012);
    const w=Math.min(day?.222:.258,2*inset-.058),h=day?.128:.174;
    place([0,y,.141],[w,h,.043],pad.color,"garden-chair-v8-back-cushion");
    const ratio=Math.min(1,Math.max(0,(railY-(seatY+.036))/(oldTop-.069-(seatY+.036))));
    const knot=day?Math.max(.042,Math.abs((inset-.014)*(1-2*ratio))):Math.min(.109,w*.417);
    for(const sign of [-1,1]){
        place([sign*knot,railY,.171],[.029,.025,.030],pad.color,"garden-chair-v8-back-tie");
        if(day)place([sign*knot,railY-.023,.169],[.024,.029,.012],pad.color,"garden-chair-v8-back-tie");
    }
}

function aasanOpenStadiumFromCorners(venue,corners,read){
    const w=venue.width,d=venue.depth;
    if(!Number.isFinite(w+d)||Math.min(w,d)<15)return [];
    const protectedObjects=venue.objects.filter(o=>o.type==="gate"||o.type==="open_side"||o.type==="path");
    const touching=(x,z,o)=>{
        const a=(o.rotation??0)*Math.PI/180,C=Math.cos(a),S=Math.sin(a),dx=x-o.x,dz=z-o.y;
        return Math.abs(dx*C-dz*S)<(o.w??3)*.5+.40&&Math.abs(dz*C+dx*S)<(o.d??.5)*.5+.40;
    };
    return corners.filter(c=>!protectedObjects.some(o=>touching(c.post[0],c.post[2],o))).map(c=>{
        const [x,,z]=c.post,sx=c.key<2?1:-1,sz=c.key%2? -1:1;
        const p=aasanGardenQuadFieldPole(x,z,sx,sz,w,d);
        const span=Math.hypot(w,d),A=p.target.map((n,k)=>n-p.p[k]),len=Math.hypot(...A);
        // Keep corner axis aligned with its own array. Side rows lie on each
        // beam shoulder; opposite banks overlap in dining without extra fills.
        const yawSide=Math.asin(Math.min(Math.abs(A[0]),Math.abs(A[2]))/len);
        return {...c,...p,stadium:true,openStadium:true,lamp:true,on:read("open-stadium-bank-"+(c.key+1))!=="0",
            angle:Math.min(.725,Math.max(.53,yawSide+.038)),
            distance:Math.min(p.distance,span*.80+2.8),fieldPower:Math.min(2480,Math.max(1150,span*span*.792))};
    });
}

function gardenBentwoodBack(full,frame,rail){
    const out=[];
    function link(a,b,c,width=.026){
        const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        out.push([[ (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2 ],[width,Math.hypot(dx,dy,dz)+.010,.030],c,"garden-weighted-joint",-Math.atan2(dx,dy)]);
    }
    const bottom=full?.555:.565, top=full?.899:.923;
    for(const s of [-1,1]){
        const z=s>0?.172:.152;
        const p=[[s*.146,bottom,z],[s*.071,bottom+.111,z],[-s*.074,top-.109,z],[-s*.147,top,z]];
        for(let j=0;j<p.length-1;j++)link(p[j],p[j+1],j===1?rail:frame);
    }
    out.push([[0,(bottom+top)/2,.174],[.050,.047,.030],rail,"garden-soft-trim",0]);
    return out;
}

function gardenSoftDining(t){
    if(t.label!=="Ivory Garden" || typeof location==="undefined")return false;
    const q=new URLSearchParams(aasanOwnerFeatureSearch());
    return q.get("reference-venue")==="1" && q.get("square-guest-linen")==="1" && q.get("garden-soft-dining")==="1";
}

function gardenContactDetail(t){return gardenSoftDining(t)&&gardenWeightedDetail()&&new URLSearchParams(aasanOwnerFeatureSearch()).get("garden-contact-detail")==="1";}

function gardenWeightedDetail(){return typeof location!=="undefined"&&new URLSearchParams(aasanOwnerFeatureSearch()).get("garden-weighted-detail")==="1";}

function squareGuestLinenSpec(t) {
    const swatches={
        "Floral Decor":["crepe","#faeee8"],
        "Royal Marigold":["gathered","#fff6e5"],
        "Ivory Garden":["plain","#fcf9f0"],
        "Winter Sangeet":["sateen","#f8f2fa"],
    };
    return swatches[t.label] ?? swatches["Ivory Garden"];
}

function roundGuestLinenRequested(){
    if(typeof window==="undefined")return false;
    const q=new URLSearchParams(aasanOwnerFeatureSearch());
    return q.get("reference-venue")==="1"&&q.get("round-wedding-drape")==="1"&&q.get("round-wedding-drape-v2")==="1";
}

function wingBotanyParts(w,d,day,side) {
    const fit=Math.min(1,w/5,d/3), deck=day?.278:.246, out=[], tau=2*Math.PI;
    const push=(shape,p,s,color,yaw=0,pitch=0,roll=0)=>out.push({shape,p,s,color,yaw,pitch,roll,glow:false});
    const green=["#39513a","#546944","#687854","#748660"];
    const pink=["#b76467","#c88178","#d6a19c","#e5c2b3","#ead7c4"];
    const pale=["#d4a88f","#e1c0a9","#ede0c5","#ece5d6","#e9d6ba"];
    const genda=["#c67b35","#d99b4a","#e0aa56","#bc702d"];
    const r=(n)=>.5+.5*Math.sin(n*7.157+.39);
    const point=(A,B,u)=>A.map((x,i)=>x+(B[i]-x)*u);
    const vector=(a,b)=>b.map((x,i)=>x-a[i]);
    const angles=([x,y,z])=>[Math.atan2(x,z),Math.atan2(Math.hypot(x,z),y)];
    function axis(shape,p,s,tint,v,roll=0){
        push(shape,p,s,tint,...angles(v),roll);
    }
    function stem(a,b,th,tint){
        const v=vector(a,b);
        axis("studyStem",point(a,b,.5),[th,Math.hypot(...v)+fit*.006,th],tint,v);
    }
    const groups=side<0?[[.302,.208,false,12],[.404,.137,true,7]]:[[.314,.214,false,9],[.411,.147,true,14]];
    for(let group=0;group<groups.length;group++){
        const [xp,zp,tall,count]=groups[group],x=side*w*xp,z=d*zp, h=fit*(tall?.302:.191);
        const shapes=tall?[.254,.241]:[.352,.319], radius=fit*(tall?.066:.113);
        push(tall?"wing-bot-brass":"wing-bot-ceramic",[x,deck,z],[shapes[0]*fit,h,shapes[1]*fit],
            tall?(day?"#a87850":"#b68959"):(day?"#8b7161":"#8e7269"),tall?side*.22:0);
        const soil=deck+h*(tall?.78:.75);
        push("wing-bot-soil",[x,soil,z],[radius*1.93,.034*fit,radius*1.79],"#564537");
        const seed=(side>0?7.81:14.36)+group*12.53, palette=day?pink:pale;
        // Grown low foliage: leaves hide the mechanics, keep irregular gaps for the pot rim.
        for(let i=0;i<10+(tall?1:3);i++){
            const a=seed+i*2.3999,spread=.76+.27*r(seed+i+.3),scale=fit*(.143+.10*r(i+seed+3));
            const dx=Math.cos(a)*spread,dz=Math.sin(a)*spread;
            const base=[x+dx*radius*.67,soil+.002*fit,z+dz*radius*.67];
            axis("wing-bot-leaf",base,[scale,scale,scale],green[i%4],[dx,.32+.41*r(i+.55),dz],.35*Math.sin(i*.91));
        }
        for(let i=0;i<(tall?8:7);i++){
            const a=seed+i*1.98, dx=Math.sin(a),dz=Math.cos(a),scale=fit*(.227+.13*r(seed+i));
            const base=[x+radius*.65*dx,soil+.002*fit,z+radius*.65*dz];
            axis("wing-bot-grass",base,[scale*.46,scale,scale*.43],green[(i+2)%4],[dx,.82+.48*r(i+1),dz]);
        }
        // Unequal downstage fullness and a higher back focal group. Each petal head has a rooted, bent stem.
        for(let i=0;i<count;i++){
            const a=seed+i*2.3999, dx=Math.cos(a), dz=Math.sin(a), n0=r(seed+i+.73),n1=r(seed+i+2.87);
            const outside=i%4===0, rr=(outside?.183:.085+.073*n0)*fit;
            const root=[x+radius*(.24+.52*n1)*dx,soil-.006*fit,z+radius*(.24+.52*n1)*dz];
            const tip=[x+rr*dx*.81+.014*fit*side,soil+fit*((tall?.18:.12)+.17*n1-.059*(outside?1:0)),z+rr*dz*.68];
            const bend=point(root,tip,.57).map((p,i)=>p+[fit*.021*Math.sin(a),0,fit*.012*side][i]);
            stem(root,bend,.009*fit,green[0]);stem(bend,tip,.0063*fit,green[1]);
            const leaf=[.72*dx,.24+.21*n0,.72*dz],l=fit*(.095+.067*n1);
            axis("wing-bot-leaf",bend,[l,l,l],green[i%4],leaf,.17*Math.cos(i));
            const isGenda=i%5===2||i%5===4;
            const tag="wing-bot-"+(isGenda?"genda-":"rose-")+((i+group+(side<0?1:0))%2?"a":"b");
            const shade=isGenda?genda[(i+group)%4]:palette[(i+(side<0?2:0)+group)%5];
            const head=fit*(isGenda?.079+.036*n0:.107+.057*n0);
            axis(tag,tip,[head,head*(.89+.20*n1),head],shade,[dx*.39,.91,dz*.32+.22],a*.19);
        }
        // Two branched, small ivory star-flower sprays. No unsupported scatter/dots.
        for(let j=0;j<2;j++){
            const lean=side*(j===0?-.11:.083)*fit, zp0=z+(j===0?.073:-.082)*fit;
            const start=[x+lean*.35,soil,zp0*.41+z*.59];
            const middle=[x+lean*.72,soil+(tall?.15:.11)*fit,zp0];
            const tip=[x+lean,soil+(tall?.333:.28)*fit,zp0+.031*fit];
            stem(start,middle,.0061*fit,green[0]);stem(middle,tip,.0043*fit,green[2]);
            for(let k=0;k<4;k++){
                const a=seed+j*.49+k*2.75, xx=Math.cos(a),zz=Math.sin(a),y=.38+.20*k;
                const branch=point(middle,tip,y), target=branch.map((v,i)=>v+[.047*fit*xx,.014*fit,.042*fit*zz][i]);
                stem(branch,target,.0037*fit,green[2]);
                const s=fit*(.041+.013*r(a));
                axis("wing-bot-jasmine",target,[s,s,s],k%2?"#ede2be":"#eee6d6",[xx*.47,1,zz*.56],a);
            }
        }
    }
    return out;
}

function aasanDiningTableFinish(p,style){
    if(!style)return;
    const y=p.p[1],shape=p.shape,body=
       /^(hall(Garment|Layered|Round)|ivory-round-|round-banquet-|square-guest-linen-)/.test(shape);
    if(body){p.color=/(Drop|Skirt|Fall|hanging-gather)/.test(shape)?style.skirt:style.top;return;}
    if(p.texture==="runner"){p.color=style.top;return;}
    if(p.texture==="square-soft-linen"){
        p.color=shape==="squareHangingHem"?style.skirt:style.top;return;
    }
    if(p.texture==="recovered-timber")return;
    if(y===.84&&p.s[0]>=.7&&p.s[2]>=.7){p.color=style.top;return;}
    if((y===.44||y===.42||y===.802||y===.787||y===.093)&&p.s[0]>=.65&&p.s[2]>=.65){
        p.color=style.skirt;return;
    }
    if((y===.445||y===.45)&&p.s[1]>=.68&&p.s[0]<.04&&p.s[2]<.04)p.color=style.skirt;
}

function aasanDiningChairFinish(p,style){
    if(!style)return;
    const y=p.p[1],shape=p.shape;
    if(shape.includes("back-tie")||shape.includes("sash")||shape==="planner-welt"){p.color=style.trim;return;}
    const fitted=/(pad|fitted|back-pad|back-wrap)/.test(shape)||shape==="planner-upholstered";
    const stockSeat=y>=.438&&y<=.51&&p.s[0]>.28&&p.s[1]>.030&&p.s[2]>.27;
    const stockSoftBack=y>.64&&y<.79&&p.s[0]>.29&&p.s[1]>.24&&p.s[2]>.075;
    if(fitted||stockSeat||stockSoftBack||p.texture==="linen")p.color=style.chair;
}

export { makeParts, THEMES, referenceStageParts, aasanOpenStadiumFromCorners };
