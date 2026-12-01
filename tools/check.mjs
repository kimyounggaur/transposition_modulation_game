// Real Chromium input and DOM measurements. Run `node tools/build.mjs && node tools/check.mjs`.
// The headless test deliberately keeps device observations and listening tests separate.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { root, sha256 } from "./lib.mjs";

const require = createRequire(import.meta.url);
let playwright;
for (const name of [process.env.PLAYWRIGHT_MODULE, "playwright-core", "playwright", "/opt/codex/cua_node/lib/node_modules/playwright-core"].filter(Boolean)) {
  try { playwright = require(name); break; } catch (problem) { if (problem.code !== "MODULE_NOT_FOUND") throw problem; }
}
if (!playwright) throw Error("Install playwright-core or set PLAYWRIGHT_MODULE");
const bytes = readFileSync(join(root, "out/index.html"));
assert.ok(bytes.length <= 250000);
const assetDirectory = resolve(root, "out/assets");
const mediaTypes = {
  webp: "image/webp", png: "image/png", glb: "model/gltf-binary", js: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8", txt: "text/plain; charset=utf-8", md: "text/markdown; charset=utf-8"
};
const server = createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { res.writeHead(400); res.end(); return; }
  if (pathname === "/favicon.ico") { res.writeHead(204); res.end(); return; }
  if (pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(bytes); return;
  }
  if (pathname.startsWith("/assets/")) {
    const file = resolve(root, "out", "." + pathname);
    if (!file.startsWith(assetDirectory + sep)) { res.writeHead(403); res.end(); return; }
    try {
      const content = readFileSync(file);
      const extension = file.slice(file.lastIndexOf(".") + 1);
      res.writeHead(200, { "Content-Type": mediaTypes[extension] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(content); return;
    } catch (error) {
      if (!["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) throw error;
    }
  }
  res.writeHead(404); res.end();
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port + "/";
const viewports = [[320,545],[320,568],[360,640],[390,664],[390,844],[430,932],[800,600]];
const errors = [], unexpectedRequests = [];
const report = { bytes: bytes.length, sha256: sha256(bytes), browser: "", pageTests: 0, layout: [], paths: [] };
const candidates = process.env.CHROMIUM ? [process.env.CHROMIUM] :
  [playwright.chromium.executablePath(), "/usr/bin/chromium", "/tmp/chromium"].filter(existsSync);
let browser, launchError;
for(const executablePath of candidates.length ? candidates : [undefined]){
  try {
    browser = await playwright.chromium.launch({executablePath, args:["--no-sandbox","--disable-dev-shm-usage"]});
    break;
  } catch(error) { launchError=error; }
}
if(!browser) throw launchError;
report.browser = browser.version();
async function createPage(size, suffix = "", opts = {}) {
  const context = await browser.newContext({ viewport:{width:size[0],height:size[1]}, hasTouch:true, deviceScaleFactor:2 });
  if (opts.storageBlocked) await context.addInitScript(() => {
    for (const key of ["getItem", "setItem", "removeItem"]) Storage.prototype[key] = () => { throw new DOMException("unavailable", "SecurityError"); };
  });
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(String(e) + " @ " + page.url()));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text() + " @ " + page.url()); });
  page.on("request", request => {
    if (request.isNavigationRequest()) return;
    const requested = new URL(request.url());
    const localAsset = requested.origin === new URL(url).origin && requested.pathname.startsWith("/assets/");
    if (!["data:", "blob:"].includes(requested.protocol) && !localAsset) unexpectedRequests.push(request.url());
  });
  await page.goto(url+suffix); await page.waitForFunction(() => !!window.__kmn, undefined, {timeout:10000});
  return page;
}
const readScreen = page => page.evaluate(() => __kmn.App.screen);
async function tap(page, selector, screenshot) {
  const loc = page.locator(selector).first();
  if (!await loc.isVisible()) throw Error("Hidden control " + selector + " @ " + await readScreen(page));
  const box = await loc.boundingBox();
  await page.touchscreen.tap(box.x+box.width/2, box.y+box.height/2);
  if (screenshot) await shot(page, screenshot);
}
const action = (page,name) => tap(page,'[data-action="'+name+'"]');
async function shot(page, name) {
  if (!process.env.KMN_SCREENSHOTS) return;
  mkdirSync(process.env.KMN_SCREENSHOTS,{recursive:true});
  await page.screenshot({path:join(process.env.KMN_SCREENSHOTS,name+".png")});
}
async function geometry(page, label) {
  const issue = await page.evaluate(() => {
    const doc = document.documentElement;
    if (doc.scrollWidth>innerWidth || doc.scrollHeight>innerHeight) return "document scroll "+doc.scrollWidth+"×"+doc.scrollHeight;
    const root = document.querySelector("#app").hidden ? document.querySelector("#screen-view") : document.querySelector("#app");
    const buttons = Array.from(root.querySelectorAll("button")).filter(el=>el.getClientRects().length && !el.closest(".km-book-scroll"));
    for (const el of buttons) {
      const r = el.getBoundingClientRect();
      if(r.width < 43.8 || r.height < 43.8 || r.x < -0.6 || r.y < -0.6 || r.right > innerWidth+0.6 || r.bottom > innerHeight+0.6)
        return "button "+el.textContent.trim()+" "+JSON.stringify(r.toJSON());
    }
    return null;
  });
  assert.equal(issue, null, label + " " + issue);
}
async function exhaustive(size) {
  const page = await createPage(size,"?dev#sp-1");
  try {
    const output = await page.evaluate(() => {
      const {ALL,F,setState,G} = __kmn;
      const issues=[], stage=document.querySelector("#stage"), wrap=document.querySelector("#stage-wrap");
      const rowIds = ["hud","card","stage-wrap","read","ctl"];
      let rendered=0, staff=0, discoveryLines=0, maximumDiscoveryLines=0, minimumRow=100, minimumFont=100, minimumButton=100;
      const ref = id => document.getElementById(id);
      const offsets = range => [...range.getClientRects()].filter(r=>r.width>0 && r.height>0);
      const EPS=.8;
      const range = document.createRange();
      function textBounds(container, area, twoLines) {
        range.selectNodeContents(container);
        const rects=offsets(range);
        if (!rects.length) return;
        if (rects.some(r=>r.left<area.left-EPS || r.right>area.right+EPS || r.top<area.top-EPS || r.bottom>area.bottom+EPS)) return container.id+" text clip";
        if (twoLines && new Set(rects.map(r=>Math.round(r.bottom))).size>2) return container.id+" more than two lines";
      }
      for(const M of ALL.flat()) for(const st of F.scenes(M)) {
        setState({screen:"room",devModel:M,st}); rendered++;
        if(M.staff) staff++;
        let issue;
        const rows = rowIds.map(id=>ref(id).getBoundingClientRect());
        if(rows.some((r,i)=>r.left < -EPS || r.right>innerWidth+EPS || r.bottom>innerHeight+EPS || (i && r.top < rows[i-1].bottom-EPS))) issue="overlapping or clipped rows";
        if (!issue && (document.documentElement.scrollWidth>innerWidth || document.documentElement.scrollHeight>innerHeight)) issue="scroll";
        minimumRow=Math.min(minimumRow,G.rh);
        if (!issue && G.rh<15) issue="grid row "+G.rh;
        for(const id of ["ask-t","msg"]) {
          const el=ref(id), r=id==="msg"?el.getBoundingClientRect():ref("card").getBoundingClientRect();
          minimumFont=Math.min(minimumFont,parseFloat(getComputedStyle(el).fontSize));
          issue ||= textBounds(el,r,true);
        }
        const visible = [...ref("app").querySelectorAll("button")].filter(b=>b.getClientRects().length);
        for(const el of visible) {
          const b=el.getBoundingClientRect(), font=parseFloat(getComputedStyle(el).fontSize);
          minimumButton=Math.min(minimumButton,b.width,b.height); minimumFont=Math.min(minimumFont,font);
          if (b.width<44-EPS || b.height<44-EPS || font<12-EPS) issue ||= "button budget "+el.id;
          issue ||= textBounds(el,b,false);
        }
        for(const glyph of stage.querySelectorAll("text")) minimumFont=Math.min(minimumFont,parseFloat(getComputedStyle(glyph).fontSize));
        if (minimumFont<12-EPS) issue ||= "font budget "+minimumFont;
        if (M.staff) {
          const sr=stage.getBoundingClientRect(), bounds=wrap.getBoundingClientRect(), els=[...stage.querySelectorAll("#l-staff .s-note")];
          const notePos=F.view(M,st,false).staff.notes;
          const noteBoxes=els.map(el=>el.getBoundingClientRect());
          const staffPaper=stage.querySelector("#l-staff .s-paper").getBoundingClientRect();
          const left=stage.querySelector("#l-staff .s-clef").getBoundingClientRect();
          if(left.top<staffPaper.top-EPS || left.bottom>staffPaper.bottom+EPS) issue ||= "clef clipped";
          const rightmostSignature=[...stage.querySelectorAll("#l-staff .s-sig,#l-staff .s-sigbox")].map(el=>el.getBoundingClientRect().right);
          if(rightmostSignature.length && Math.max(...rightmostSignature)>=noteBoxes[0].left) issue ||= "signature touches first note";
          for(let i=1;i<noteBoxes.length;i++) if(noteBoxes[i-1].right>=noteBoxes[i].left) issue ||= "adjacent notes overlap";
          for(let i=0; i<els.length; i++){
            const b=els[i].getBoundingClientRect();
            const x=els[i].getCTM().e + sr.x;
            if (Math.abs(x-(sr.x+G.x0+(notePos[i].col+.5)*G.cw))>EPS || b.left<bounds.left-EPS || b.right>bounds.right+EPS || b.top<bounds.top-EPS || b.bottom>sr.y+G.y0+EPS) issue ||= "staff position or clipping";
          }
        }
        if(issue && issues.length<12) issues.push({id:M.id,step:st.step,phase:st.phase,issue});
      }
      for(const id of __kmn.Scenes.ids) for(let line=0;line<4;line++) {
        setState({screen:"scene",sceneReplay:false,sceneId:id,sceneAt:line});
        const node=ref("msg");const box=node.getBoundingClientRect();
        range.selectNodeContents(node);
        maximumDiscoveryLines=Math.max(maximumDiscoveryLines,new Set(offsets(range).map(r=>Math.round(r.bottom))).size);
        const problem=textBounds(node,box,true); discoveryLines++;
        if(problem) issues.push({scene:id,line:line+1,issue:problem});
      }
      return { rendered,staff,discoveryLines,maximumDiscoveryLines,minimumRow,minimumFont,minimumButton,issues };
    });
    output.viewport=size.join("×"); return output;
  } finally {await page.context().close();}
}
async function play(page,strategy,method,opts={}) {
  const count = {judgments:0,cleanAnswers:0,corrections:0,songs:0,reviewSongs:0,rooms:0,discoveries:0};
  const keyboard = method==="keyboard";
  async function command(id) {
    if (!keyboard) return tap(page,"#"+id);
    if (id === "main") {
      if(await page.evaluate(()=> document.activeElement?.tagName === "BUTTON" && document.activeElement.id!=="main")) {
        // Move focus to the actual button with the keyboard; native Enter must activate it exactly once.
        for(let i=0;i<16 && await page.evaluate(()=>document.activeElement?.id!=="main");i++) await page.keyboard.press("Tab");
      }
      await page.keyboard.press("Enter"); return;
    }
    const key=await page.evaluate(id => {
      if (id.startsWith("opt-")) return String(Number(id.slice(4))+1);
      const sp=__kmn.cur().steps[__kmn.App.st.step], h=sp.kind==="pick"||sp.kind==="frame5";
      return id==="op-a" ? (h?"ArrowLeft":"ArrowDown") : (h?"ArrowRight":"ArrowUp");
    },id);
    await page.keyboard.press(key);
  }
  async function snapshot() {
    return page.evaluate(strategy=>{
      const {App,F,cur}=__kmn;
      if(App.screen!=="room") return {screen:App.screen,room:App.room};
      const M=cur(), st=App.st, sp=M.steps[st.step], again=App.queue[App.at]?.again||false;
      const field={shift:"s",frame1:"f",frame5:"kd",pick:"c",choose:"o"}[sp.kind];
      let target=F.answer(M,st)[field];
      if(strategy==="assisted" && st.phase==="play") {
        const values=sp.kind==="choose" ? sp.opts.map((_,i)=>i) : sp.kind==="pick" ? M.bars.map((_,i)=>i) :
          sp.kind==="shift" ? Array.from({length:M.sMax-M.sMin+1},(_,i)=>M.sMin+i) :
          sp.kind==="frame1" ? Array.from({length:M.fMax-M.fMin+1},(_,i)=>M.fMin+i) :
          Array.from({length:M.kMax-M.kMin+1},(_,i)=>M.kMin+i);
        target=values.filter(v=>F.grade(M,{...st,[field]:v}).ok===false).sort((a,b)=>Math.abs(a-(st[field]??0))-Math.abs(b-(st[field]??0)))[0];
      }
      return {screen:App.screen,room:App.room,id:M.id,step:st.step,phase:st.phase,kind:sp.kind,
        current:st[field],target,tries:st.tries,again,last:st.step===M.steps.length-1,bars:M.bars.length};
    },strategy);
  }
  let loop=0;
  while(++loop<650) {
    const s=await snapshot();
    if(s.screen==="scene"){count.discoveries++; for(let i=0;i<4;i++) {
      if(keyboard) await page.keyboard.press("ArrowRight"); else await tap(page,"#main");
    } continue;}
    if(s.screen==="result"){
      count.rooms++;
      if(s.room===7 || opts.firstRoomOnly) break;
      const selector='[data-action="room"][data-room="'+(s.room+1)+'"]';
      if(keyboard) {
        for(let i=0;i<12 && await page.evaluate(sel=>!document.activeElement?.matches(sel),selector);i++) await page.keyboard.press("Tab");
        await page.keyboard.press("Enter");
      } else await tap(page,selector);
      continue;
    }
    assert.equal(s.screen,"room");
    if(s.phase==="ok"){
      if(s.last) {count.songs++; if(s.again) count.reviewSongs++; if(opts.fixture) break;}
      await command("main"); continue;
    }
    assert.equal(s.phase,"play"); assert.notEqual(s.target,undefined,s.id+" lacks wrong or right choice");
    if (s.kind==="choose") await command("opt-"+s.target);
    else {
      const from = s.current===null ? -1 : s.current;
      for(let n=0;n<Math.abs(s.target-from);n++) await command(s.target>from?"op-b":"op-a");
    }
    await command("main");
    if(strategy==="assisted"){
      let after=await snapshot();
      assert.equal(after.phase,"play",s.id+" first incorrect response"); assert.equal(after.tries,1);
      await command("main"); after=await snapshot(); assert.equal(after.phase,"fixed",s.id+" second incorrect response");
      await command("main"); count.corrections++;
    } else count.cleanAnswers++;
    const after=await snapshot(); assert.equal(after.phase,"ok",s.id+" confirmation"); count.judgments++;
  }
  assert.ok(loop<650,"product completion loop");
  return count;
}
async function intro(page,method="touch") {
  async function press(selector) {
    if(method==="touch") return tap(page,selector);
    for(let i=0;i<25 && await page.evaluate(sel=>!document.activeElement?.matches(sel),selector);i++) await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(sel=>document.activeElement?.matches(sel),selector),true,selector+" Tab");
    await page.keyboard.press("Enter");
  }
  await press('[data-action="start"]');
  for(let i=0;i<3;i++) await press('[data-action="next-howto"]');
  assert.equal(await readScreen(page),"map");
  await press('[data-action="room"][data-room="0"]');
}
async function path(size,strategy,method,opts={}) {
  const page=await createPage(size,"",opts);
  try {
    await intro(page,method);
    const counts=await play(page,strategy,method,opts);
    const save=await page.evaluate(()=>__kmn.App.save);
    assert.equal(save.cardFirst[0],"d0-01"); assert.equal(save.cardFirst[2],"d0-01");
    assert.equal(save.resume,null); assert.equal(save.scenes.length,counts.rooms);
    for(let room=0;room<counts.rooms;room++){
      const n=[7,7,7,8,7,8,7,7][room];
      assert.deepEqual(save.rooms["d"+room],{done:true,stamp:strategy==="clean",best:strategy==="clean"?n:0,plays:1});
    }
    if(!opts.firstRoomOnly) {assert.deepEqual(save.cards.toSorted((a,b)=>a-b),[-5,-4,-3,-2,-1,0,1,2,3,4,5]);assert.equal(counts.rooms,8);}
    if(strategy==="clean") {assert.equal(counts.songs,opts.firstRoomOnly?7:58);assert.equal(counts.judgments,opts.firstRoomOnly?7:97);}
    else {assert.equal(counts.reviewSongs,opts.firstRoomOnly?6:50);const sum=Object.values(save.causes).reduce((a,b)=>a+b,0);assert.equal(sum,counts.judgments*2);}
    const spike = { songs:0, judgments:0 };
    if(!opts.firstRoomOnly) {
      for(let i=1;i<=10;i++) {
        await page.goto(url+"?dev="+i+"#sp-"+i);
        const played=await play(page,strategy,method,{fixture:true});
        spike.songs+=played.songs; spike.judgments+=played.judgments;
      }
      assert.deepEqual(spike,{songs:10,judgments:16});
    }
    return { viewport:size.join("×"),strategy,method,storage:opts.storageBlocked?"blocked":"available",...counts,spike };
  } finally { await page.context().close(); }
}
async function smoke() {
  const page=await createPage(viewports[0],"#test");
  try {
    const results=await page.evaluate(()=>__kmn.tests);
    assert.ok(results.length>=64); assert.deepEqual(results.filter(r=>!r.ok),[]); report.pageTests=results.length;
    await page.goto(url+"#d7"); assert.equal(await readScreen(page),"map","locked deep link");
    await page.goto(url); await shot(page,"title");
    await action(page,"start"); await geometry(page,"howto");
    for(let i=0;i<3;i++) await action(page,"next-howto");
    await shot(page,"map"); await geometry(page,"map"); await action(page,"settings"); await geometry(page,"settings");
    await action(page,"reset-ask"); await action(page,"reset-cancel");
    await action(page,"map"); await action(page,"free"); await geometry(page,"free setup");
    const beforeFree=await page.evaluate(()=>JSON.stringify(__kmn.App.save));
    await page.locator('[data-free="back"]').check(); await action(page,"free-start"); await tap(page,"#opt-1"); await tap(page,"#op-b"); await tap(page,"#main");
    assert.equal(await page.evaluate(()=>JSON.stringify(__kmn.App.save)),beforeFree);
    await tap(page,"#hud-test"); await action(page,"map"); await tap(page,'[data-room="0"]');
    await shot(page,"room"); await geometry(page,"room");
    await page.goBack(); await page.waitForFunction(()=>__kmn.App.screen==="map",undefined,{timeout:4000});
    await action(page,"settings"); await page.goBack(); await page.waitForFunction(()=>__kmn.App.screen==="map",undefined,{timeout:4000});
    await action(page,"resume"); await tap(page,"#op-b"); await page.reload();
    assert.equal(await page.evaluate(()=>__kmn.App.st.s),0,"resume current song at its beginning");
    await tap(page,"#op-b"); await tap(page,"#op-b"); await tap(page,"#main"); await page.reload();
    assert.equal(await page.evaluate(()=>__kmn.cur().id),"d0-02","completed song checkpoint");
    await page.goto(url+"?dev#sp-8");
    const target=await page.evaluate(()=>{
      const {G,cur}=__kmn;const box=document.querySelector("#stage").getBoundingClientRect();
      const M=cur(),i=M.picks[0], x=box.x+G.x0+(M.bars[i].col+.5)*G.cw;
      return { i,x,y:box.y+G.yt+G.g*2 };
    });
    await page.touchscreen.tap(target.x,target.y);
    assert.deepEqual(await page.evaluate(()=>[__kmn.App.st.c,__kmn.App.st.phase]),[target.i,"play"]);
    await tap(page,"#main"); await page.focus("#op-a"); await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(()=>__kmn.App.st.step),0,"focused Enter activates only that button");
    for(const size of viewports){
      await page.setViewportSize({width:size[0],height:size[1]});
      for(const hash of ["#map","#book","#settings","#free","?dev#sp-7"]){
        await page.goto(url+hash); await geometry(page,size+" "+hash);
      }
    }
    await page.setViewportSize({width:640,height:400});
    assert.equal(await page.locator("#low").isVisible(),true,"portrait orientation hint");
    await page.goto(url+"?unknown#invalid"); assert.equal(await readScreen(page),"title");
    const deep=await createPage(viewports[0],"#d0");
    try{
      assert.equal(await readScreen(deep),"room");
      await deep.goBack(); await deep.waitForFunction(()=>__kmn.App.screen==="map",undefined,{timeout:3000});
    } finally {await deep.context().close();}
  } finally {await page.context().close();}
}

async function freeLayout() {
  const page=await createPage([320,545],"#free");
  try {
    return await page.evaluate(()=>{
      const { setState,makeFree,freeView,G }=__kmn;
      const count=document.querySelector('[data-free="mel"]').options.length;
      const issues=[], seen=new Set(); let draws=0, sixSharps=0, minBar=Infinity, minSigGap=Infinity;
      const note = (name, f, detail) => {
        if(!seen.has(name)) issues.push({name, config:f, detail}); seen.add(name);
      };
      const keep = o=>Math.round(o*10)/10;
      for(let mel=0;mel<count;mel++) for(let key=-5;key<=5;key++) {
        const base={mel,key,staff:true,back:true,started:true,s:0,kd:key};
        const check=makeFree(base); if(!check.valid) continue;
        for(const s of check.choices) for(let kd=-5;kd<=6;kd++) {
          const f={...base,s,kd}; setState({screen:"free",free:f});
          const {V}=freeView(), scene=document.getElementById("stage"), bound=scene.getBoundingClientRect();
          draws++; if(V.staff.sig===6) sixSharps++;
          minBar=Math.min(minBar,G.cw-3);
          for(const el of scene.querySelectorAll("#l-gut text,#l-deco text")) {
            const r=el.getBoundingClientRect();
            if(r.right>bound.right+.6 || r.left<bound.left-.6)
              note("grid label clipped",f,{label:el.textContent,left:keep(r.left-bound.left),right:keep(r.right-bound.left),stageWidth:bound.width});
          }
          const sig=[...scene.querySelectorAll("#l-staff .s-sig")].map(el=>el.getBoundingClientRect());
          const first=scene.querySelector("#l-staff .s-note").getBoundingClientRect();
          if(sig.length){
            const gap=first.left-Math.max(...sig.map(r=>r.right));
            minSigGap=Math.min(minSigGap,gap);
            if(gap<=0) note("signature touches first note",f,{gap:keep(gap)});
          }
          if(V.frames[1].k!==kd) note("wrong independent rear frame",f,V.frames[1]);
        }
      }
      return {draws,sixSharps,minBar:keep(minBar),minSigGap:keep(minSigGap),issues};
    });
  }finally{await page.context().close();}
}

async function runSuite(){
  if(process.argv.includes("--free")) {
    report.free=await freeLayout(); assert.deepEqual(report.free.issues,[]); return;
  }
  await smoke();
  const quick=process.argv.includes("--smoke");
  if(!quick) {
    async function cases(args,limit,fn){
      const queue=args.slice();
      await Promise.all(Array.from({length:limit},async()=>{
        while(queue.length){const item=queue.shift();const result=await fn(item);if(result) console.log(JSON.stringify(result));}
      }));
    }
    if(!process.argv.includes("--paths")) await cases(viewports,2,async size=>{
      const outcome=await exhaustive(size);
      report.layout.push(outcome);return outcome;
    });
    if(!process.argv.includes("--paths")) report.free=await freeLayout();
    const combos=[
      [[320,545],"clean","touch"], [[320,545],"assisted","touch"],
      [[360,640],"clean","touch"], [[360,640],"assisted","touch"],
      [[360,640],"clean","keyboard"], [[360,640],"assisted","keyboard"],
      [[320,545],"assisted","touch",{storageBlocked:true}]
    ];
    if(!process.argv.includes("--layout")) await cases(combos,2,async tuple=>{
      const outcome=await path(...tuple);report.paths.push(outcome);return outcome;
    });
  }
  if(report.free) assert.deepEqual(report.free.issues,[]);
  assert.deepEqual(errors,[],"browser exceptions");
  assert.deepEqual(unexpectedRequests,[],"subresource requests");
  for(const item of report.layout){
    assert.equal(item.rendered,3214); assert.equal(item.staff,546);
    assert.deepEqual(item.issues,[],item.viewport+" layout regressions");
  }
}
try{
  await runSuite(); report.status="pass";
} catch(error) {
  report.status="fail"; report.failure=String(error); process.exitCode=1; console.error(error);
} finally {
  report.errors=errors;report.requests=unexpectedRequests;
  if(process.env.KMN_CHECK_REPORT) writeFileSync(process.env.KMN_CHECK_REPORT,JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  await browser.close(); await new Promise(resolve=>server.close(resolve));
}
