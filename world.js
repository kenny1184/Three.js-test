"use strict";
function createLayout(seed = 20260510) {
  let s = seed >>> 0;
  const random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({length:5}, (_,i) => {
    const angle = 2*Math.PI*i/5 + (random()-.5)*.24;
    const r = 23 + random()*5;
    const round = n => Math.round(n*100)/100;
    return { id:i+1, x:round(Math.sin(angle)*r), z:round(Math.cos(angle)*r),
      y:round(5+random()*6), size:round(7+random()*1.5),
      crystals:Array.from({length:i===0?5:4}, (_,j) => {
        const a=2*Math.PI*j/(i===0?5:4);
        return {id:`${i+1}-${j+1}`, x:round(Math.sin(a)*2.1), z:round(Math.cos(a)*2.1)};
      }) };
  });
}

async function buildWorld(BS, scene, report = () => {}) {
  const V = (x,y,z) => new BS.Vector3(x,y,z);
  const C = (r,g,b) => new BS.Vector4(r,g,b,1);
  const component = (name, args) => {
    const Type = BS["Banter"+name] || BS[name];
    if (typeof Type !== "function") throw new Error("Missing SDK component: "+name);
    return new Type(args);
  };
  if (!BS.GameObject || !BS.L || BS.L.UI == null) throw new Error("Banter GameObject/UI layer unavailable");
  const layout = createLayout();
  const total = layout.reduce((n,i)=>n+i.crystals.length,0);
  const collected = new Set(), labels = [], objects = [];
  const palette = { rock:C(.17,.13,.29), deck:C(.29,.25,.48), hub:C(.19,.28,.40),
    floor:C(.09,.10,.18), cyan:C(.13,.85,.98), violet:C(.95,.20,.75), gold:C(1,.79,.24), done:C(.13,.70,.38), white:C(.92,.97,1) };
  function object(name,x,y,z,clickable=false) {
    const opts={name:"SkyIslands/"+name, localPosition:V(x,y,z)};
    if(clickable) opts.layer=BS.L.UI;
    const o=new BS.GameObject(opts);
    objects.push(o);
    return o;
  }
  async function add(o,name,args) {
    const c=component(name,args);
    await o.AddComponent(c);
    return c;
  }
  async function shape(name,pos,kind,geometry,color,collider=null,action=null) {
    const o=object(name,...pos,!!action);
    await add(o,kind,geometry);
    const mat=await add(o,"Material",{color,shaderName:"Unlit/Diffuse"});
    if(collider) await add(o,collider.kind,collider.args);
    if(action) o.On("click",()=>Promise.resolve().then(()=>action(o,mat)).catch(e=>report("ERROR interaction: "+e.message)));
    return {o,mat};
  }
  function box(name,pos,size,color,solid=true,action=null) {
    return shape(name,pos,"Box",{width:size[0],height:size[1],depth:size[2]},color,
      solid||action?{kind:"BoxCollider",args:{size:V(...size),isTrigger:false}}:null,action);
  }
  async function textAt(name,pos,text,fontSize=2) {
    const o=object(name,...pos);
    const t=await add(o,"Text",{text,fontSize,color:palette.white,
      horizontalAlignment:1,verticalAlignment:1,enableWordWrapping:true,rectTransformSizeDelta:new BS.Vector2(10,3)});
    if (typeof (BS.BanterBillboard || BS.Billboard)==="function") {
      await add(o,"Billboard",{enableXAxis:false,enableYAxis:true,enableZAxis:false});
    }
    return t;
  }
  function scoreText(){return collected.size===total?"ALL 21 CRYSTALS FOUND!":`CRYSTALS ${collected.size} / ${total}`;}
  function updateScore(){for(const t of labels) t.text=scoreText(); report(scoreText());}
  const destinations = new Map();
  async function destination(id,x,y,z) {
    if(typeof scene.TeleportTo==="function") {
      destinations.set(id,()=>scene.TeleportTo(V(x,y,z),0,true,false));
    } else {
      const o=object("spawn-"+id,x,y,z);
      const sp=await add(o,"Spawn",{radius:0});
      if(typeof sp.Spawn!=="function") throw new Error("No supported player teleport API");
      destinations.set(id,()=>sp.Spawn());
    }
  }
  async function travel(id) {
    const fn=destinations.get(id);
    if(!fn) throw new Error("Destination not built: "+id);
    await fn();
  }
  async function button(name,pos,label,id) {
    await box(name,pos,[1.15,.85,.65],palette.cyan,true,()=>travel(id));
    await textAt(name+"-label",[pos[0],pos[1]+.9,pos[2]],label,1.8);
  }
  report("Building safe floor and hub");
  await box("catch-floor",[0,-2.25,0],[90,1,90],palette.floor);
  await box("hub",[0,-.25,0],[13,.5,13],palette.hub);
  await destination(0,0,.2,0);
  await travel(0);
  labels.push(await textAt("hub-score",[0,3.8,4.7],scoreText(),3));
  await textAt("instructions",[0,2.65,4.7],"SKY ISLANDS\nClick an island button. Click the pink crystals.\nBlue buttons return you to the hub.",2);
  await button("recovery-hub",[0,-.9,8],"RETURN TO HUB",0);
  for(const i of layout) {
    report("Building island "+i.id+" / "+layout.length);
    await shape("rock-"+i.id,[i.x,i.y-2.2,i.z],"Cylinder",
      {radiusTop:i.size*.65,radiusBottom:.8,height:4,radialSegments:6},palette.rock);
    await box("deck-"+i.id,[i.x,i.y-.25,i.z],[i.size,.5,i.size],palette.deck);
    await destination(i.id,i.x,i.y+.2,i.z);
    await button("island-return-"+i.id,[i.x,i.y+.7,i.z+3],"HUB",0);
    labels.push(await textAt("score-"+i.id,[i.x,i.y+3,i.z+3],scoreText(),2.3));
    await button("catch-return-"+i.id,[i.x,-.9,i.z],"RETURN TO HUB",0);
    for(const c of i.crystals) {
      await shape("crystal-"+c.id,[i.x+c.x,i.y+1.25,i.z+c.z],"Icosahedron",
        {radius:.38,detail:0},palette.violet,{kind:"SphereCollider",args:{radius:.42,isTrigger:false}},
        async (o,mat)=>{
          if(collected.has(c.id)) return;
          collected.add(c.id);
          mat.color=palette.done;
          updateScore();
        });
    }
    await button("hub-island-"+i.id,[(i.id-3)*2.1,.7,3.3],"ISLAND "+i.id,i.id);
  }
  report(`READY — ${layout.length} islands, ${total} crystals`);
  return {layout,total,collected,objects};
}

function boot(win, doc) {
  const status=doc.getElementById("status");
  const report=msg=>{if(status)status.textContent=msg; console.log("[Sky Islands] "+msg);};
  let bound=false, started=false;
  async function ready(BS,scene) {
    if(started)return;
    started=true;
    try {
      win.skyIslands=await buildWorld(BS,scene,report);
    } catch(e) {report("ERROR building world: "+(e.stack||e.message||e));console.error(e);}
  }
  function connect() {
    if(bound)return;
    const BS=win.BS;
    if(!BS)return;
    bound=true;
    try {
      const Scene=BS.BanterScene||BS.Scene;
      const scene=Scene.GetInstance();
      report("SDK connected — waiting for Unity");
      scene.On("unity-loaded",()=>ready(BS,scene));
      if(scene.unityLoaded)ready(BS,scene);
    } catch(e){report("ERROR initializing SDK: "+(e.message||e));console.error(e);}
  }
  win.addEventListener("bs-loaded",connect);
  if(win.BS)connect();
  win.setTimeout(()=>{if(!bound)report("Waiting for Banter SDK. Open this URL as a space in Banter, not a normal web browser.");else if(!started)report("SDK connected, still waiting for unity-loaded.");},15000);
  win.addEventListener("error",e=>report("ERROR: "+e.message));
  win.addEventListener("unhandledrejection",e=>report("ERROR: "+String(e.reason)));
}

if (typeof module !== "undefined" && module.exports) module.exports={createLayout,buildWorld,boot};
if (typeof window !== "undefined") boot(window,document);
