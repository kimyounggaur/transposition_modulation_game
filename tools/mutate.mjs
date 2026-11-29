import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { engine, compose, read } from "./lib.mjs";
import { checkEngine } from "./test-engine.mjs";

// Each pair replaces one unique site. Numbered examples retain the IDs of §12.5.
const theory = [
 ["[2, 2, 1, 2, 2, 2, 1]","[2, 2, 2, 1, 2, 2, 1]"],
 ["(m - 69)","(m - 60)"],
 ["440 *","442 *"],
 ["+ s), [0]","+ s), [1]"],
 ['"-1": "♭"','"-1": "♯"'],
 ["7 * n.o + n.L","7 * n.o + n.L + 1"],
 ["(n.o + 1) + NAT","(n.o + 2) + NAT"],
 ["const tonicL = (k) => mod(4 * k, 7)","const tonicL = (k) => mod(3 * k, 7)"],
 ["mod(7 * k, 12)","mod(5 * k, 12)"],
 ["mod(7 * pc + 5, 12) - 5","mod(7 * pc + 6, 12) - 6"],
 ["tonicL(i + 1) + 6","tonicL(i + 1) + 5"],
 ["tonicL(-(i + 1)) + 3","tonicL(-(i + 1)) + 2"],
 ["+ 6, 7), a: 1","+ 6, 7), a: -1"],
 ["NAT.indexOf(mod(m - tonicPc(k), 12))","NAT.indexOf(mod(m + tonicPc(k), 12))"],
 ["degOfPc(k, m) >= 0","degOfPc(k, m) > 0"],
 ["n.a === keyAlt(k, n.L) ? null : n.a","n.a !== keyAlt(k, n.L) ? null : n.a"],
 ["filter((k) => midis.every","filter((k) => midis.some"],
 ["k, n) => ({ num: mod(n.L - tonicL(k), 7) + 1","k, n) => ({ num: mod(n.L - tonicL(k), 7)"],
 ["alt: n.a - keyAlt(k, n.L)","alt: n.a + keyAlt(k, n.L)"],
 ["1 + m[4].length","1 + 2 * m[4].length"],
 ['c === "\'" ? 1 : -1','c === "\'" ? -1 : 1'],
 ['m[1] === "#" ? 1','m[1] === "#" ? -1'],
 ['m[1] === "b" ? -1','m[1] === "b" ? 1'],
 ["(num - 1) + 7 * oct","(num - 1) + 7 * Math.abs(oct)"],
 ["x.a = midiOf(n) + s - midiOf(x)","x.a = midiOf(n) - s - midiOf(x)"],
 ["tonicL(k2) - tonicL(k1)","tonicL(k1) - tonicL(k2)"],
 ["Math.round((s - refSemis(d0)) / 12)","Math.floor((s - refSemis(d0)) / 12)"],
 ["shiftNote(n, mv.d, s)","shiftNote(n, mv.d, -s)"],
 ["dstep(n) + t","dstep(n) - t"],
 ["STAFF_BASE = N(2, 0, 4)","STAFF_BASE = N(3, 0, 4)"],
 ["p = -2; p >= pos","p = -2; p > pos"],
 ["p = 10; p <= pos","p = 10; p < pos"],
 ['"1": N(5, 0, 4)','"1": N(4, 0, 4)'],
 ['"-1": N(3, 0, 4)','"-1": N(2, 0, 4)'],
 ["mod(x.L - SIG_FROM[x.a].L, 7)","mod(SIG_FROM[x.a].L - x.L, 7)"],
 ["sign: signOf(k, n)","sign: n.a"],
 ["x.sign === null ? keyAlt(k, x.L) : x.sign","x.sign === null ? 0 : x.sign"],
 ["keyAlt(k, L), pc: mod(tonicPc(k) + st, 12)","keyAlt(k, L), pc: mod(tonicPc(k) - st, 12)"],
 ["12 * Math.floor(d / 7) + NAT","12 * Math.ceil(d / 7) + NAT"],
 ["N(mod(d, 7), 0, Math.floor(d / 7))","N(mod(d, 7), 0, Math.ceil(d / 7))"],
 ["LETTERS[n.L] + ACC_TEXT[n.a]","LETTERS[n.L] + ACC_TEXT[0]"],
 ["return i < 0 ? \"\" : noteName(scaleOf(k)[i])","return i < 0 ? \"\" : noteName(scaleOf(k)[(i+1)%7])"],
 ["B.filter((y) => !A.some((x) => x.pc === y.pc))","B.filter((y) => A.some((x) => x.pc === y.pc))"],
 ["A.filter((x) => !B.some((y) => y.pc === x.pc))","A.filter((x) => B.some((y) => y.pc === x.pc))"],
 ["(m - 69) / 12","(m - 69) / 24"],
 ["12 * (x.o + 1) + NAT[x.L]","12 * x.o + NAT[x.L]"]
];
const flow = [
 ["const ROWS = 16","const ROWS = 13"],
 ["const ROWS_S = 10","const ROWS_S = 9"],
 ["MAXCOLS = 8","MAXCOLS = 7"],
 ["KMAX = 5","KMAX = 6"],
 ["m >= M.inst.lo","m > M.inst.lo"],
 ["M.inst.k, m) && m >= M.inst.lo && m <= M.inst.hi","M.inst.k, m) && m >= M.inst.lo && m <= M.inst.hi-11"],
 ["sigKey = (M, c) => ({ ok: M.k2","sigKey = (M, c) => ({ ok: M.k"],
 ["if (st.kd === M.k2) return { ok: true }","if (st.kd !== M.k) return { ok: true }"],
 ["if (st.f === M.by) return { ok: true }","if (st.f !== 0) return { ok: true }"],
 ["M.valid.includes(st.s)","M.valid[0] === st.s"],
 ["Math.sign(st.s) !== Math.sign(M.by)","Math.sign(st.s) === Math.sign(M.by)"],
 ["st.tries >= 1","st.tries >= 2"],
 ["st.s === 0 ? \"by.stay\"","st.s === 0 ? \"by.count\""],
 ["Math.max(...ms) - M.band[1]","Math.max(...ms) - M.band[1] + 1"],
 ["M.band[0] - Math.min(...ms)","M.band[0] - Math.min(...ms) + 1"],
 ["n: ms.filter((m) => !onInst(M, m)).length","n: ms.filter((m) => onInst(M, m)).length"],
 ["M.picks.includes(st.c)","M.picks[0] === st.c"],
 ["code: \"fix.same\"","code: \"pick.in\""],
 ["? \"pick.in\" : \"pick.later\"","? \"pick.later\" : \"pick.in\""],
 ["? \"sig.still\" : \"sig.off\"","? \"sig.off\" : \"sig.still\""],
 ["op.a === M.accWas ?","op.a !== M.accWas ?"],
 ["op.a > M.accSign ?","op.a < M.accSign ?"],
 ["n: Math.abs(op.a - M.accSign)","n: Math.abs(op.a - M.accSign) + 1"],
 ["Math.abs(a - st.s) - Math.abs(b - st.s)","Math.abs(b - st.s) - Math.abs(a - st.s)"],
 ["Math.abs(a - st.c) - Math.abs(b - st.c)","Math.abs(b - st.c) - Math.abs(a - st.c)"],
 ["|| a - b)[0]","|| b - a)[0]"],
 ["if (st.phase !== \"play\")","if (st.phase === \"fixed\")"],
 ["tries: 1, cause: g, note: null, clean: false","tries: 1, cause: g, note: null, clean: true"],
 ["note: g.code }), ev: null","note: g.code, tries: 1 }), ev: null"],
 ["cause: null, note: null, clean: false }), ev: \"fix\"","cause: null, note: null, clean: true }), ev: \"fix\""],
 ['cause: null, note: null }), ev: "ok" };\n  const g = F.grade','cause: null, note: null }), ev: "step" };\n  const g = F.grade'],
 ["st.step + 1, phase: \"play\", c: null, o: null, tries: 0","st.step + 1, phase: \"play\", c: null, o: null, tries: 1"],
 ["{ st, ev: \"done\" }","{ st, ev: \"step\" }"],
 ["proofAt: 0, valid","proofAt: 1, valid"],
 ['M.proofAt = M.steps.length - 1;\n    need = M.bars.map((b) => b.m);\n  } else if (seed.ask === "lift")','M.proofAt = 0;\n    need = M.bars.map((b) => b.m);\n  } else if (seed.ask === "lift")'],
 ["return { pc, name: rowName(M.k, bar.m), was: sp.of, now, other: rest[0] }","return { pc, name: rowName(M.k, bar.m), was: sp.of, now: sp.of, other: rest[0] }"],
 ['ok: c === "ok" })); }\n  if (sp.what === "same")','ok: c === "still" })); }\n  if (sp.what === "same")'],
 ["st.step > ki || (st.step === ki && ok)","st.step >= ki || (st.step === ki && ok)"],
 ["V.barShift = st.s","V.barShift = 0"],
 ["if (st.s !== 0) V.ghosts","if (st.s === 0) V.ghosts"],
 ["k: M.k, shift: st.s, edge: \"L\"","k: M.k, shift: 0, edge: \"L\""],
 ["(code === \"band.high\" && m > M.band[1])","(code === \"band.high\" && m >= M.band[1])"],
 ["(code === \"band.low\" && m < M.band[0])","(code === \"band.low\" && m <= M.band[0])"],
 ["(code === \"inst.off\" && !onInst(M, m))","(code === \"inst.off\" && onInst(M, m))"],
 ["const found = sp.kind !== \"pick\" || ok","const found = true"],
 ["const numsOn = done, q","const numsOn = true, q"],
 ["V.divider = null","V.divider = M.split"],
 ["k: kd, shift: 0, edge: \"R\"","k: M.k, shift: 0, edge: \"R\""],
 ["V.gutR = gut(kd, numsOn)","V.gutR = gut(M.k, numsOn)"],
 ["V.gutR = asking ? [] : gut(kf, numsOn)","V.gutR = gut(kf, numsOn)"],
 ["k: M.k, shift: st.f, edge: \"R\"","k: M.k, shift: 0, edge: \"R\""],
 ["label: done ? String(b.num) : hit","label: done ? \"\" : hit"],
 ["n.o, sign: null }));","n.o, sign: n.a }));"],
 ["V.staff = { sig: done ? M.k2 : pk ? pk.k : M.k","V.staff = { sig: done ? M.k : pk ? pk.k : M.k"],
 ["sp.what === \"sig\" && pk ? pk.k : null","sp.what === \"sig\" && pk ? pk.k : M.k"],
 ["sp.what === \"acc\" && pk ? pk.a : \"box\"","sp.what === \"acc\" && pk ? pk.a : M.accSign"],
 ["const ACC = { sharp: 1, natural: 0, flat: -1 }","const ACC = { sharp: -1, natural: 0, flat: 1 }"],
 ["isAcc ? mv.k2 : sp.what","isAcc ? M.k : sp.what"],
 ["M.accAt = M.bars.findIndex((b) => b.alt !== 0)","M.accAt = M.bars.findIndex((b) => b.alt === 0)"],
 ["moved(); M.steps = [ch];","moved(); M.s0 = 0; M.steps = [ch];"],
 ["M.pickAt = M.bars.findIndex((b) => !inFrame(M.k, b.m))","M.pickAt = M.bars.findIndex((b) => inFrame(M.k, b.m))"],
 ["M.fMin = -FR","M.fMin = -1"],
 ["M.picks = [M.pickAt]","M.picks = [M.pickAt, 0]"],
 ["M.ask === \"told\" ? \"move\" : \"turn\"","M.ask === \"told\" ? \"turn\" : \"move\""],
 ["ok: c === \"rigid\"","ok: c === \"step\""],
 ["flip: -M.k2","flip: M.k2"],
 ["still: M.k, dir: moveOf(M.k, -st.s).k2","still: M.k, dir: moveOf(M.k, st.s).k2"],
 ["scoreOf(M).map((x, i) => (readNote(k, x) === M.bars[i].m + M.by","scoreOf(M).map((x, i) => (readNote(k, x) === M.bars[i].m"],
 ["STAFF_LO = -2","STAFF_LO = -1"],
 ["STAFF_HI = 10","STAFF_HI = 9"],
 ["staffPos(n) >= STAFF_LO","staffPos(n) > STAFF_LO"],
 ["M.kMin = Math.max(-5, M.k - FR)","M.kMin = Math.max(-5, M.k)"],
 ["ns = spell(seed.key, seed.base, toks)","ns = spell(seed.key, seed.base + 12, toks)"],
 ["M.band[0] && m <= M.band[1]","M.band[0] && m < M.band[1]"],
 ["m >= M.band[0] && m <= M.band[1]","m > M.band[0] && m <= M.band[1]"],
 ["mk(t2, spell(seed.to, seed.base2, t2), 1)","mk(t2, spell(seed.to, seed.base2+12, t2), 1)"],
 ["Math.floor((M.rows - M.needRows) / 2)","Math.ceil((M.rows - M.needRows) / 2)"],
 ['const UNIT = 0.34','const UNIT = 0.25'],
 ["if (M.valid.includes(0))","if (false && M.valid.includes(0))"],
 ["if (moveOf(M.k, M.by).d !== M.lines)","if (false && moveOf(M.k, M.by).d !== M.lines)"],
 ["if (!M.picks.length || M.picks.length === M.bars.length)","if (false && (!M.picks.length || M.picks.length === M.bars.length))"],
 ["!o.ok && !misread(M, o.k).length","false && !o.ok && !misread(M, o.k).length"],
 ["M.bars.filter((b) => b.alt !== 0).length !== 1","M.bars.filter((b) => b.alt !== 0).length < 1"],
 ["![1, 0, -1].includes(M.accSign)","![2, 1, 0, -1, -2].includes(M.accSign)"],
 ["if (M.ask !== \"acc\" && M.bars.some","if (false && M.ask !== \"acc\" && M.bars.some"],
 ['const after = M.cand ? M.cand.rigid.map(midiOf)','const after = M.cand ? M.cand.step.map(midiOf)'],
 ["at + b.col * UNIT","at + (b.col+1) * UNIT"],
 ["later = M.cols * UNIT + GAP","later = M.cols * UNIT"],
 ["if (M.split !== null) return seq(M.bars, 0, orig)","if (M.split !== null) return seq(M.bars, GAP, orig)"],
 ["F.done(M, st) ? M.cand.rigid : M.cand.step","F.done(M, st) ? M.cand.step : M.cand.rigid"]
];
const manifest=[...theory.map((pair,i)=>({id:"T"+String(i+1).padStart(2,"0"),file:"theory.js",pair})),...flow.map((pair,i)=>({id:"F"+String(i+1).padStart(2,"0"),file:"flow.js",pair}))];

const originals={ "theory.js":read("src/theory.js"), "flow.js":read("src/flow.js") };
function apply(m) {
  const [before,after]=m.pair,src=originals[m.file];
  if(src.split(before).length!==2) throw new Error("replacement is not unique: "+m.id+" "+before);
  return {[m.file]:src.replace(before,()=>after)};
}
{
  const require = createRequire(import.meta.url);
  let chromium;
  for (const name of [process.env.PLAYWRIGHT_MODULE,"playwright-core","playwright"].filter(Boolean)) {
    try { ({chromium}=require(name)); break; }
    catch(err) { if(err.code!=="MODULE_NOT_FOUND") throw err; }
  }
  if(!chromium) throw new Error("Install playwright-core or set PLAYWRIGHT_MODULE");
  const executablePath=process.env.CHROMIUM_PATH || ["/tmp/chromium","/usr/bin/chromium"].find(existsSync);
  const browser=await chromium.launch({headless:true,executablePath,args:["--no-sandbox","--disable-dev-shm-usage"]});
  try {
    const baseHTML=compose(), page=await browser.newPage(), runtimeErrors=[];
    let activeHTML=baseHTML;
    page.on("pageerror",err=>runtimeErrors.push(err.message));
    await page.route("http://localhost:8042/**",route=>route.fulfill({status:200,contentType:"text/html; charset=utf-8",body:activeHTML}));
    async function browserCheck(id,html) {
      activeHTML=html;
      runtimeErrors.length=0;
      await page.goto("http://localhost:8042/"+id+"#test",{waitUntil:"load"});
      const checks=await page.evaluate(()=>window.__kmn?.tests);
      if(!Array.isArray(checks) || checks.length<64 || runtimeErrors.length) throw new Error("browser failed to return its suite: "+runtimeErrors.join(" | "));
      return checks;
    }
    checkEngine(engine());
    const start=await browserCheck("baseline",baseHTML);
    if(start.some(t=>!t.ok)) throw new Error("Unmodified browser suite failed: "+start.filter(t=>!t.ok).map(t=>t.name));
    const selected=process.argv.slice(2).length ? manifest.filter(m=>process.argv.slice(2).includes(m.id)) : manifest;
    let nodeKilled=0, browserKilled=0, both=0;
    for(const m of selected) {
      let nodeReason="", browserReason="", issue="";
      try {
        const overrides=apply(m);
        const mutant=engine(overrides);
        try{checkEngine(mutant,{quick:true});}
        catch(err) {if(err.name==="KmnAssertionError") nodeReason=err.message; else issue="Node 실행 오류 "+err.message;}
        const changed=baseHTML.replace(originals[m.file].trimEnd(),()=>overrides[m.file].trimEnd());
        if(changed===baseHTML) throw new Error("browser source did not change");
        const failed=(await browserCheck(m.id,changed)).filter(t=>!t.ok);
        // A failed semantic assertion is required. Browser/parse failures never count.
        browserReason=failed.map(t=>t.name.split(" ")[0]).join(",");
      } catch(err){issue+=" "+err.message;}
      nodeKilled+=Number(!!nodeReason);browserKilled+=Number(!!browserReason);both+=Number(!!nodeReason && !!browserReason);
      console.log(m.id,JSON.stringify({node:nodeReason||null,browser:browserReason||null,issue:issue||undefined}));
    }
    console.log(JSON.stringify({reconstructed:true,theory:theory.length,flow:flow.length,ran:selected.length,nodeKilled,browserKilled,both},null,2));
    if(both!==selected.length || theory.length!==46 || flow.length!==90) process.exitCode=1;
  } finally {await browser.close();}
}
