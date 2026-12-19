import assert from "node:assert/strict";
import { PALETTE_ITEMS } from "../../lib/venue-utils";
import { useEventStore } from "../../store/useEventStore";
import { buildVenueView } from "./venueData";
import { metricFootprint } from "./projection";

// Mirrors palette visibility, canvas onAdd/onUpdate and properties panel callbacks.
// These writes are confined to the synthetic unit test store (never the 3D component).
const pathItem = PALETTE_ITEMS.find(i => !i.hidden && i.group === "Access" && i.type === "path");
assert.ok(pathItem);
assert.equal(pathItem.name,"Path / sidewalk");
const alreadySaved = {
  id:"PT_known",type:"path" as const, kind:"aisle" as const,auto:true,
  x:2,y:6,rotation:0,w:1.5,points:[{x:2,y:6},{x:18,y:6}],
};
const state = useEventStore.getState();
useEventStore.setState({venue:{width:50,depth:42,objects:[alreadySaved]}});
state.addVenueObject(pathItem,8,14);
const added = useEventStore.getState().venue.objects.find(o=>o.id!==alreadySaved.id);
assert.ok(added);
assert.deepEqual([added.x,added.y,added.w,added.d,added.kind,added.auto],[8,14,1.5,8,undefined,undefined]);
state.updateVenueObject({...added,x:13,y:20,rotation:90});
const moved=useEventStore.getState().venue.objects.find(o=>o.id===added.id);
assert.ok(moved);
state.updateVenueObject({...moved,w:2.25,d:10});
const saved = useEventStore.getState().venue;
const three = buildVenueView(saved);
const sidewalk=three.objects.find(o=>o.id===added.id);
assert.ok(sidewalk);
assert.deepEqual(sidewalk.center,[13,0,20]);
assert.equal(sidewalk.yaw,-Math.PI/2);
assert.deepEqual([sidewalk.width,sidewalk.depth,sidewalk.capacity,sidewalk.route],[2.25,10,0,null]);
const xs=metricFootprint(sidewalk,0).map(p=>p[0]);
assert.equal(Math.max(...xs)-Math.min(...xs),10);
assert.deepEqual(saved.objects[0],alreadySaved);
assert.deepEqual(three.objects[0].route,{width:1.5,points:[[2,.012,6],[18,.012,6]]});
console.log("Tracked palette and actual store add/move/resize ↔ 3D metric parity PASS; persisted auto aisle unchanged.");
