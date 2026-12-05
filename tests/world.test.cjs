"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createLayout,buildWorld,boot} = require("../world.js");

function mock(legacy){
  const created=[], teleports=[];
  class Vector{constructor(...v){this.values=v;}}
  class GameObject{constructor(opts){this.opts=opts;this.components=[];this.events={};created.push(this);}async AddComponent(c){this.components.push(c);return c;}On(event,fn){this.events[event]=fn;}}
  const BS={GameObject,Vector2:Vector,Vector3:Vector,Vector4:Vector,L:{UI:5}};
  for(const kind of ["Box","Cylinder","Material","Text","Billboard","Icosahedron","BoxCollider","SphereCollider","Spawn"]){
    const type=["BoxCollider","SphereCollider","Spawn"].includes(kind)?kind:(legacy?"Banter":"")+kind;
    BS[type]=class{constructor(args){Object.assign(this,args);this.kind=kind;}Spawn(){teleports.push("spawn");}};
  }
  const scene={unityLoaded:false,events:{},On(event,fn){this.events[event]=fn;}};
  if(legacy)scene.TeleportTo=(...args)=>{teleports.push(args);};
  BS[legacy?"BanterScene":"Scene"]={GetInstance:()=>scene};
  return {BS,scene,created,teleports};
}

test("fixed seeded layout, bounded geometry and 21 distinct crystals",()=>{
  const a=createLayout();
  assert.deepEqual(a,createLayout());
  assert.notDeepEqual(a,createLayout(123));
  assert.equal(a.length,5);
  assert.equal(new Set(a.flatMap(i=>i.crystals.map(c=>c.id))).size,21);
  for(const i of a){
    assert.ok(Math.abs(i.x)+i.size/2<45 && Math.abs(i.z)+i.size/2<45);
    for(const c of i.crystals)assert.ok(Math.abs(c.x)<i.size/2 && Math.abs(c.z)<i.size/2);
    for(const j of a.filter(j=>j.id!==i.id))assert.ok(Math.hypot(i.x-j.x,i.z-j.z)>i.size+j.size);
  }
});
for(const legacy of [true,false]){
  test("native world mock: "+(legacy?"Banter":"Creator SDK"),async()=>{
    const {BS,scene,created,teleports}=mock(legacy);
    const world=await buildWorld(BS,scene);
    const named=pattern=>created.filter(o=>pattern.test(o.opts.name));
    assert.equal(world.total,21);
    assert.equal(named(/\/deck-/).length,5);
    assert.ok(named(/\/deck-|\/catch-floor$|\/hub$/).every(o=>o.components.some(c=>c.kind==="BoxCollider")));
    assert.equal(teleports.length,1);
    const crystals=named(/\/crystal-/);
    assert.equal(crystals.length,21);
    for(const o of crystals){
      assert.equal(o.opts.layer,5);
      assert.ok(o.components.some(c=>c.kind==="SphereCollider"));
      await o.events.click();await o.events.click();
    }
    assert.equal(world.collected.size,21);
    assert.ok(named(/score/).every(o=>o.components.find(c=>c.kind==="Text").text.includes("ALL 21")));
    for(const o of named(/\/hub-island-\d+$|\/island-return-\d+$|\/catch-return-\d+$|\/recovery-hub$/)) await o.events.click();
    assert.equal(teleports.length,17);
  });
}
test("boot waits for Unity, handles duplicate readiness without rebuilding",async()=>{
  const {BS,scene,created}=mock(true);
  const win={events:{},addEventListener(e,fn){this.events[e]=fn;},setTimeout(){}};
  boot(win,{getElementById:()=>({})});
  win.BS=BS;win.events["bs-loaded"]();win.events["bs-loaded"]();
  assert.equal(created.length,0);
  await scene.events["unity-loaded"]();await scene.events["unity-loaded"]();
  assert.equal(win.skyIslands.total,21);
  assert.equal(created.filter(o=>o.opts.name.endsWith("/hub")).length,1);
});
test("both published URLs use the same local script and no external renderer",()=>{
  const entry=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
  assert.equal(entry,fs.readFileSync(path.join(__dirname,"..","Index.html"),"utf8"));
  assert.match(entry,/src="\.\/world\.js"/);
  assert.doesNotMatch(entry,/WebGLRenderer|cdn\.jsdelivr/);
});
