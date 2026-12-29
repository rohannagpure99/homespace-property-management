import test from "node:test";
import assert from "node:assert/strict";
import {locations,missingState} from "./locations.mjs";
const offices=[{id:1,state:" Maharashtra "},{id:2},{id:3}];
const rows=[{kind:"Property",branch:1,region:"Karnataka"},{kind:"Property",branch:2,legacy:{state:"maharashtra"}},{kind:"Property",branch:2,region:"Goa",demo:true},{kind:"Property",branch:4,region:"Delhi"}];
test("branch state and listing state are independent",()=>{
  const directory=locations(offices,rows,false,true,"maharashtra");
  assert.deepEqual(directory.choices,offices.slice(0,2));
  assert.equal(directory.states.has("delhi"),false);
  const listings=locations(offices,rows,true,true,"karnataka");
  assert.deepEqual(listings.choices,[offices[0]]);
  assert.deepEqual(rows.filter(listings.matchesState),[rows[0]]);
});
test("ambiguous states stay unset and clearing restores every office",()=>{
  assert.deepEqual(locations(offices,rows,false,false,missingState).choices,offices.slice(1));
  assert.deepEqual(locations(offices,rows,false,true,missingState).choices,[offices[2]]);
  assert.deepEqual(locations(offices,rows,false,true,"").choices,offices);
});
