import assert from "node:assert/strict";
import { describeTable, buildVenueView } from "./venueData";
import { metricFootprint, project } from "./projection";
import type { VenueData } from "../../types/venue";
import type { SolvePlan } from "../../engine/models";

const venue: VenueData = { width: 28, depth: 36, objects: [
  { id:"T1",type:"table",shape:"rect",x:7,y:9,w:4,d:2,rotation:90,seats:8,wheelchairSpots:1 },
  { id:"T2",type:"table",shape:"round",x:15,y:11,r:.2,rotation:0,seats:8 },
  { id:"G",type:"gate",x:6,y:0,w:3,d:.4,rotation:90,anchor:{ wall:"top", from:"start", offset:6 } },
  { id:"P",type:"path",kind:"aisle",auto:true,x:4,y:9,rotation:0,w:1.3,points:[{x:4,y:10},{x:3,y:6}] },
]};
const untouched = JSON.stringify(venue);
const view = buildVenueView(venue);
assert.equal(view.width,28);
assert.equal(view.depth,36);
const [rect,round,gate,path] = view.objects;
assert.deepEqual(rect.center,[7,0,9]);
assert.equal(rect.yaw,-Math.PI/2);
assert.equal(rect.capacity,8);
assert.equal(rect.wheelchairSpots,1);
const northWest=metricFootprint(rect,0)[0];
assert.ok(Math.abs(northWest[0]-8)<1e-10);
assert.ok(Math.abs(northWest[2]-7)<1e-10);
assert.ok(round.radius > .2);
assert.equal(Math.abs(gate.facing),0);
assert.equal(gate.yaw,-Math.PI/2);
assert.deepEqual(path.route,{ points:[[4,.012,10],[3,.012,6]],width:1.3 });
assert.equal(path.capacity,0);
assert.equal(JSON.stringify(venue),untouched);
assert.equal(buildVenueView({...venue,objects:venue.objects.filter(o=>o.type!=="path")}).objects.length,3);
const future = {...venue.objects[0],type:"future_type"} as unknown as VenueData["objects"][number];
assert.equal(buildVenueView({...venue,objects:[future]}).objects.length,0);
const top=project({ angle:0,pitch:Math.PI/2,scale:10,x:5,z:6 },[7,0,9]);
assert.equal(top.x,20); assert.equal(top.y,30);
const below=project({ angle:0,pitch:.6,scale:10,x:0,z:0 },[7,0,9]);
const above=project({ angle:0,pitch:.6,scale:10,x:0,z:0 },[7,2,9]);
assert.ok(above.y<below.y);
const plan = { groups:[{groupId:"group-A",householdId:"HH-A",members:[{},{}],hasWheelchair:true,hasVip:true,hasSenior:false}],
 tableAssignments:{T1:["group-A"]},reasonCodes:{"HH-A":["WHEELCHAIR_SPACE"]},tableFeatures:{T1:{warmth:.44,wheelchairRouteClear:true}} } as unknown as SolvePlan;
assert.deepEqual(describeTable(plan,"T1"),{groups:[{groupId:"group-A",householdId:"HH-A",size:2,labels:["Wheelchair","VIP"],reasons:["WHEELCHAIR_SPACE"]}],count:2,warmth:.44,wheelchairRouteClear:true});
assert.deepEqual(describeTable(null,"T1"),{groups:[],count:0,warmth:undefined,wheelchairRouteClear:undefined});
console.log("Venue adapter/parity, paths, camera and read-only plan joins PASS.");
