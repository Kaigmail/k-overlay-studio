import assert from "node:assert/strict";
import {namedTourStops,tourRoutePatch,parseStops} from "../../src/effects/hud/demoTourRoute.ts";

const stops=namedTourStops(" 10，0，1.5 \n\n -5 3 2\r\n0,8,1","第一站\n\n第三站\n多余名称");
assert.deepEqual(stops.map(({name})=>name),["第一站","","第三站"]);
const route=[stops[2],{...stops[0],z:2.4}];
const patch=tourRoutePatch(route);
assert.deepEqual(patch,{stops:"0,8,1\n10,0,2.4",stopNames:"第三站\n第一站"});
assert.deepEqual(namedTourStops(patch.stops,patch.stopNames),route);
assert.deepEqual(tourRoutePatch([]),{stops:"",stopNames:""});
assert.deepEqual(parseStops(""),[{x:0,y:0,z:1}]); // Keep rendering fallback for old drafts.
assert.equal(namedTourStops("1,NaN,2","不覆盖原站点"),null);
assert.equal(namedTourStops("1,2,0",""),null);
assert.deepEqual(namedTourStops("0,0,2",""),[{x:0,y:0,z:2,name:""}]);
const precise=namedTourStops("-16.08,-6.05,1.55\n0,8,1","Precise\nSecond");
assert.deepEqual(namedTourStops(tourRoutePatch(precise.toReversed()).stops,"Second\nPrecise"),precise.toReversed());
console.log("Tour route keeps names with reordered/deleted stops, preserves legacy defaults, and rejects malformed editing input");
