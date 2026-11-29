import { pathToFileURL } from "node:url";
import { engine, read, referenceFiles } from "./lib.mjs";

const natural = [0, 2, 4, 5, 7, 9, 11];
const keyNames = ["C♭", "G♭", "D♭", "A♭", "E♭", "B♭", "F", "C", "G", "D", "A", "E", "B", "F♯", "C♯"];
const mod = (n, by) => ((n % by) + by) % by;
const numbers = (a, b) => Array.from({length:b-a+1}, (_, i) => a+i);
const pc = (k) => mod(7*k,12);
const degree = (k, m) => natural.indexOf(mod(m-pc(k),12))+1;
const distance = (s) => Math.abs(s)+"칸 "+(s>0?"위":"아래");
const deriveSteps = {shift:"옮기기", frame1:"틀 밀기", frame5:"틀 걸음"};
const chooseSteps = {key:"조 읽기",same:"고르기",which:"가르기",sig:"조표",acc:"표",num:"번호"};
const answerRows = new Map([...read("docs/design.md").matchAll(/^\| ((?:d\d-\d\d|sp-\d+)) \| ([^\n]+?) \|$/gm)]
  .filter((line) => line[2].split(" | ").length === 6)
  .map(([,id,rest]) => [id,rest.split(" | ")]));
const plain = (v) => JSON.stringify(v);

function independentAnswer(e,m,st) {
  const step=m.steps[st.step], pitches=m.bars.map(b=>b.m+st.s);
  if(step.kind==="shift"){
    if(step.goal==="by") return st.s===m.by;
    if(step.goal==="band") return pitches.every(p=>p>=m.band[0] && p<=m.band[1]);
    return pitches.every(p=>degree(m.inst.k,p)>0 && p>=m.inst.lo && p<=m.inst.hi);
  }
  const back=m.bars.filter(b=>b.seg===1);
  if(step.kind==="frame5") return back.every(b=>degree(st.kd,b.m)>0);
  if(step.kind==="frame1") return back.every((b,i)=>degree(m.k,b.m-st.f)===m.bars[i].num);
  if(step.kind==="pick") {
    if(st.c===null) return null;
    if(step.what==="out") return st.c===m.bars.findIndex(b=>!degree(m.k,b.m));
    const n=m.cand.step[st.c];
    return 12*(n.o+1)+natural[n.L]+n.a!==m.bars[st.c].m+m.by;
  }
  if(st.o===null) return null;
  const o=e.F.options(m,st)[st.o];
  if(step.what==="sig") {
    return o.k===m.k2 && m.bars.every((b,i)=>{
      const target=m.ask==="fix"?m.cand.step[i]:e.moveNotes([b.n],m.k,m.by).notes[0];
      const scale=e.scaleOf(o.k).find(n=>n.L===target.L);
      return 12*(target.o+1)+natural[target.L]+scale.a===b.m+m.by;
    });
  }
  if(step.what==="acc") {
    const bar=m.bars.find(b=>b.alt!==0), n=e.moveNotes([bar.n],m.k,m.by).notes[0];
    return 12*(n.o+1)+natural[n.L]+o.a===bar.m+m.by;
  }
  if(step.what==="which") return o.label===(m.split===null?"조옮김":"조바꿈");
  if(step.what==="num") return o.label===degree(m.k2,m.bars.find(b=>b.seg===0&&b.num===step.of).m)+"번";
  if(step.what==="key") return o.label===keyNames[e.moveOf(m.k,st.s).k2+7]+"장조";
  return m.cand[o.code].every((n,i)=>e.midiOf(n)-m.bars[i].m===m.by);
}

function answerText(e,m,st,step) {
  const inKey = (s) => distance(s)+"("+e.keyName(e.moveOf(m.k,s).k2)+")";
  if (step.kind==="shift") return m.valid.map(inKey).join(" 또는 ");
  if (step.kind==="frame1") return inKey(m.by);
  if (step.kind==="frame5") return (m.k2>m.k?"♯":"♭")+" 쪽 "+Math.abs(m.k2-m.k)+"걸음("+e.keyName(m.k2)+")";
  if (step.kind==="pick") {
    const notes=m.picks.map(i=>step.what==="fix"?m.cand.step[i]:m.bars[i].n);
    return m.picks.map(i=>i+1).join("·")+"번째 막대("+notes.map(e.noteName).join(", ")+")";
  }
  const op=e.F.options(m,st).find(o=>o.ok);
  if (step.what==="same") return op.label+"("+m.cand[op.code].map(e.noteName).join(" ")+")";
  if (step.what==="key" && m.valid.length>1) return "옮긴 자리의 조("+m.valid.map(s=>e.keyName(e.moveOf(m.k,s).k2)).join(", ")+")";
  return op.label;
}

// A locked Appendix C model is used for regression comparisons. The separate
// natural-note oracle above and the printed A/B tables cover the rules independently.
let baseline;
function regressionFixture() {
  if (baseline) return baseline;
  const ref = engine(referenceFiles());
  const collect=(m,st)=>[ref.F.grade(m,st),ref.F.confirm(m,st),ref.F.answer(m,st),
    ref.F.view(m,st,false),ref.F.sched(m,st,"now"),ref.F.sched(m,st,"proof"),
    ref.F.input(m,st,{t:"a"}),ref.F.input(m,st,{t:"b"})];
  baseline = new Map(ref.ALL.flat().map(m=>[m.id,{
    model:plain(m), scenes:ref.F.scenes(m).map(st=>({st,expected:plain(collect(m,st))}))
  }]));
  return baseline;
}

export function checkEngine(e, {quick=false}={}) {
  const counts={};
  let group="A 공식";
  const expect=(condition,caseId)=> {
    counts[group]=(counts[group]??0)+1;
    if(!condition) {const error=new Error(group+" · "+caseId); error.name="KmnAssertionError"; throw error;}
  };
  const eq=(actual,expected,id)=>expect(plain(actual)===plain(expected),id+" "+plain(actual)+" ≠ "+plain(expected));
  group="A 공식";
  eq(e.scaleOf(0).map(x=>x.pc),natural,"장음계");
  expect(Math.abs(e.hz(60)-261.625565300599)<1e-7 && e.hz(69)===440,"기준음");
  group="B 열다섯 조";
  for(const k of numbers(-7,7)){
    eq(e.keyName(k),keyNames[k+7]+"장조","조"+k);
    eq(e.scaleOf(k).map(n=>n.pc),natural.map(x=>mod(x+pc(k),12)),"음계"+k);
    eq(new Set(e.scaleOf(k).map(n=>n.L)).size,7,"일곱 글자"+k);
  }
  group="C 조표";
  for(const k of numbers(-7,7)){
    const order=k>=0?"FCGDAEB":"BEADGCF";
    eq(e.sigOf(k).map(n=>"CDEFGAB"[n.L]).join(""),order.slice(0,Math.abs(k)),"붙는 차례"+k);
    eq(e.sigOf(k).map(n=>n.a),Array(Math.abs(k)).fill(Math.sign(k)),"변화 방향"+k);
    eq(e.sigPos(k).map(n=>n.pos),(k>=0?[8,5,9,6,3,7,4]:[4,7,3,6,2,5,1]).slice(0,Math.abs(k)),"오선 자리"+k);
  }
  group="D 칸과 걸음";
  eq(numbers(0,11).map(e.stepsOf),[0,-5,2,-3,4,-1,6,1,-4,3,-2,5],"B.1");
  group="E 틀";
  for(const k of numbers(-5,6))for(const s of numbers(0,11)){
    const other=e.moveOf(k,s).k2;
    eq(e.diffRows(k,other).came.length,[0,5,2,3,4,1,5,1,4,3,2,5][s],k+" "+s);
    eq(e.diffRows(k,other).gone.map(x=>x.pc),natural.map(x=>mod(x+pc(k),12)).filter(x=>!degree(other,x)),"사라진 줄");
    for(const m of numbers(48,84)) eq(e.inFrame(other,m+s),degree(k,m)>0,"음집합"+k+"/"+s+"/"+m);
  }
  group="F 조옮김";
  const shifts=quick?[-2,1,5]:numbers(-12,12), octaves=quick?[0]:[-1,0,1];
  for(const k of numbers(-5,6))for(const s of shifts)for(const num of numbers(1,7))for(const alt of [-1,0,1])for(const oct of octaves){
    const n=e.noteAt(k,60+pc(k),num,alt,oct);
    const transposed=e.moveNotes([n],k,s), t=transposed.notes[0], r=e.roleOf(transposed.k2,t);
    eq(e.midiOf(t)-e.midiOf(n),s,"반음 거리");
    eq([r.num,r.alt],[num,alt],"철자와 역할");
    eq(e.dstep(t)-e.dstep(n),transposed.d,"글자 거리");
  }
  group="G 임시표";
  for(const k of numbers(-5,5))for(const num of numbers(1,7))for(const alt of [-1,0,1]){
    const n=e.noteAt(k,60+pc(k),num,alt,0), written=e.writeNote(k,n);
    eq(e.readNote(k,written),e.midiOf(n),"쓰기/읽기 "+k+"/"+num);
    eq(written.sign,alt?n.a:null,"표시");
  }
  group="H 가락 씨앗";
  eq(e.parseMel("1 #4' b7,-"),[{num:1,alt:0,oct:0,len:1},{num:4,alt:1,oct:1,len:1},{num:7,alt:-1,oct:-1,len:2}],"가락 문법");
  group="I 틀이 정해지는 음";
  for(const k of numbers(-5,6))for(const mask of numbers(1,127)){
    const selected=natural.filter((_,i)=>mask&(1<<i)).map(n=>pc(k)+n);
    const keys=numbers(-5,6);
    eq(e.fitFrames(selected,keys),keys.filter(x=>selected.every(m=>degree(x,m)>0)),"후보"+k+"/"+mask);
  }
  const models=e.ALL.flat(), rooms=e.ALL.slice(2);
  group="J 스파이크·방 고정 정답";
  eq(models.length,68,"68곡"); eq(rooms.flat().length,58,"58곡");
  eq(rooms.map(r=>r.reduce((a,m)=>a+m.steps.length,0)),[7,14,8,14,9,11,21,13],"방 판단 수");
  eq(new Set(models.map(m=>m.id)).size,68,"중복 ID");
  for(const m of models){
    const row=answerRows.get(m.id),st=e.F.start(m), seed=e.SETS.flatMap(s=>s.jobs).find(s=>s.id===m.id);
    expect(!!row,m.id+"의 원본 행");
    expect(plain(m)===regressionFixture().get(m.id).model,m.id+" 부록 C 모델 구조");
    eq(e.keyName(m.k),row[1],m.id+" 조");
    eq(m.bars.filter(b=>b.seg===0).map(b=>e.noteName(b.n)).join(" "),row[2].split("` ").at(-1),m.id+" 철자");
    eq(seed.mel,row[2].split("`")[1],m.id+" 선율");
    eq(m.steps.map(s=>deriveSteps[s.kind]??(s.kind==="pick"?(s.what==="fix"?"음 찾기":"자리 찾기"):chooseSteps[s.what])).join(" → "),row[4],m.id+" 단계");
    const rendered=[];
    let state=st;
    for(const step of m.steps){
      rendered.push(answerText(e,m,state,step));
      const accepted=e.F.confirm(m,{...state,...e.F.answer(m,state)});
      eq(accepted.ev,"ok",m.id+" 올바른 입력");
      state=e.F.confirm(m,accepted.st).st;
    }
    eq(rendered.join(" → "),row[5],m.id+" 부록 A.2/B.5");
  }
  group="K 흐름 및 소리 전수";
  let scenes=0, wrong=0;
  for(const m of models){
    eq(e.F.check(m),[],m.id+" 출제");
    for(const st of e.F.scenes(m)){
      scenes++;
      const before=plain(st), step=m.steps[st.step],g=e.F.grade(m,st), result=e.F.confirm(m,st);
      eq(plain(st),before,m.id+" 입력 불변");
      if(st.phase==="play"){
        const right=independentAnswer(e,m,st);
        eq(g.none?null:!!g.ok,right,m.id+" 독립 채점");
        eq(result.ev,right===null?null:right?"ok":st.tries?"fix":"no",m.id+" 전이");
        if(st.tries===0 && result.ev==="no") wrong++;
      }
      const view=e.F.view(m,st,false);
      expect(view.bars.every(b=>b.m+view.barShift>=m.lo&&b.m+view.barShift<=m.hi),m.id+" 범위");
      if(m.split!==null && !e.F.done(m,st)) expect(view.gutR.every(b=>b.num===""),m.id+" 번호 가림");
      if(m.staff) expect(view.staff.notes.every(n=>n.pos>=-2&&n.pos<=10),m.id+" 오선 범위");
      expect(typeof view.msg==="string" && view.msg.length>0,m.id+" 판독");
      if(step.kind==="choose" && st.phase==="play") eq(e.F.options(m,st).filter(o=>o.ok).length,1,m.id+" 유일 보기");
      const events=e.F.sched(m,st,"now");
      expect(events.every((b,i)=>Number.isFinite(b.m)&&b.dur>0&&(!i||b.t>events[i-1].t)),m.id+" 재생 이벤트");
    }
  }
  eq(scenes,3214,"장면 수");eq(wrong,630,"잘못된 입력 수");
  group="L 출제 반례";
  // Inject a single boundary violation into a known model when no valid authoring
  // path produces it directly. Each case checks its own rejection reason.
  const rejects=(id,reason,edit)=>{
    const m=structuredClone(models.find(x=>x.id===id));
    edit(m);
    expect(e.F.check(m).some(x=>x.includes(reason)),id+" 출제 거절 "+reason);
  };
  rejects("sp-1","들어오지 않는다",m=>m.needRows=m.rows+1);
  rejects("sp-1","개를 넘는다",m=>m.cols=9);
  rejects("sp-1","철자할 수 없는 음",m=>m.bars[0].n.o=4.5);
  rejects("sp-1","창 밖의 음",m=>m.bars[0].m=m.lo-1);
  rejects("sp-1","5개를 넘는",m=>m.k=6);
  rejects("sp-10","옮긴 가락이 창 밖",m=>m.s0=30);
  rejects("sp-10","옮긴 거리가 0",m=>m.by=0);
  rejects("sp-1","옮겨서 맞출 수 있는 자리가 없다",m=>m.valid=[]);
  rejects("sp-2","이미 맞다",m=>m.valid.push(0));
  rejects("sp-2","음역이 가락보다 좁다",m=>m.band=[60,60]);
  rejects("sp-8","오선 창을 벗어나는",m=>m.cand.step[0].o=2);
  rejects("sp-8","임시표가 있다",m=>m.bars[0].alt=1);
  rejects("sp-8","줄 수가",m=>m.lines=4);
  rejects("sp-8","없거나 전부",m=>m.picks=[]);
  rejects("sp-9","임시표가 붙는 음이 하나",m=>m.bars[0].alt=1);
  rejects("sp-9","겹표",m=>m.accSign=2);
  rejects("sp-7","없는 조표",m=>m.k2=8);
  rejects("sp-8","바른 조표로 읽어도 가락이 다르다",m=>m.by=5);
  rejects("sp-7","가락이 같다",m=>m.k=m.k2);
  rejects("sp-7","바른 보기가 하나",m=>m.steps[1].opts=["still","flip"]);
  rejects("sp-7","낱말이 겹치거나",m=>m.steps[1].opts=["ok","ok","still"]);
  rejects("sp-3","두 보기가 같은 가락",m=>m.cand.step=m.cand.rigid);
  rejects("sp-5","번호가 바뀌지 않는다",m=>m.k2=m.k);
  rejects("sp-5","앞쪽 가락에 틀 밖",m=>m.bars[0].m=61);
  rejects("sp-5","앞뒤의 틀이 같다",m=>m.k2=m.k);
  rejects("sp-5","첫 음이 뒤쪽에 없다",m=>m.pickAt=0);
  rejects("sp-5","옮길 수 있는 폭 밖",m=>m.kMax=0);
  rejects("sp-6","번호가 앞과 같아지는 틀이 하나",m=>m.fMax=0);
  rejects("sp-6","옮긴 거리가 0",m=>m.by=0);
  rejects("sp-5","뒤쪽 가락에 맞는 틀이 하나",m=>m.bars.filter(b=>b.seg===1).forEach(b=>b.m=67));
  const invalid=(s,reason)=>expect(e.F.check(e.buildModel({id:"fixture",key:0,base:60,...s})).some(x=>x.includes(reason)),reason);
  invalid({ask:"sig",mel:"1 1 5 5 6 6 5-",by:2,opts:["ok","still","flip"]},"가락이 같다");
  invalid({ask:"fix",mel:"1 1 5 5",by:2,steps:1,opts:["ok","still","flip"]},"없거나 전부");
  invalid({ask:"sig",mel:"1 #4 5",by:2,opts:["ok","still","flip"]},"임시표가 있다");
  invalid({ask:"acc",mel:"5 #4 #5",by:5,moved:true},"임시표가 붙는 음");
  invalid({ask:"acc",mel:"2 #3 2",by:2,moved:true},"겹표");
  invalid({ask:"fix",mel:"1 2 3 1",by:3,steps:1,opts:["ok","still","flip"]},"줄 수");
  invalid({ask:"fit",mel:"1 2 3 1",band:[60,64]},"이미 맞다");
  invalid({ask:"turn",mel:"1 3 2 5",to:1,base2:67,mel2:"1 7, 1 3",do:"pick"},"하나가 아니다");
  const tie=e.buildModel({id:"tie",key:0,base:60,ask:"fix",mel:"1 3 5 3",by:2,steps:1,opts:["still","ok","flip"]});
  eq(e.F.answer(tie,{...e.F.start(tie),c:2}).c,1,"악보 수리 등거리일 때 앞 음");
  const later=e.buildModel({id:"later",key:0,base:60,ask:"turn",mel:"1 3 2 5",to:1,base2:67,mel2:"4 7, 7, 1",do:"pick"});
  eq(e.F.grade(later,{...e.F.start(later),c:6}).code,"pick.later","뒤의 두 번째 증거음");
  group="M 오선";
  for(const o of numbers(2,6))for(const L of numbers(0,6)){
    const n={L,o,a:0},p=7*(o-4)+L-2;
    eq(e.staffPos(n),p,"줄/칸");
    eq(e.inStaff(n),p>=-2&&p<=10,"오선 창 C4~A5");
    const led=[]; if(p<0){for(let i=-2;i>=p;i-=2)led.push(i);} else{for(let i=10;i<=p;i+=2)led.push(i);}
    eq(e.ledgersOf(p),led,"덧줄");
  }
  const generatedGroups={sig:"N 조표 고르기",fix:"O 악보 수리",acc:"P 표 고르기",told:"Q 가르기"};
  for(const ask of ["sig","fix","acc","told"])for(const k of numbers(-5,5))for(const by of [-3,-2,-1,1,2,3]) {
    group=generatedGroups[ask];
    const seed={id:"generated",ask,key:k,base:60+pc(k),by,mel:ask==="acc"?"5 #4 5":"1 2 3 1",
      opts:ask==="acc"?undefined:["still","ok","flip"],steps:by>0?1:-1,which:["move","turn"]};
    const m=e.buildModel(seed);
    if(e.F.check(m).length) continue;
    expect(m.valid.every(s=>Math.abs(e.moveOf(k,s).k2)<=5),ask+" 허용 조");
    for(const st of e.F.scenes(m).filter(s=>s.phase==="play"&&!s.tries)){
      const g=e.F.grade(m,st);
      eq(g.none?null:!!g.ok,independentAnswer(e,m,st),ask+" 생성 사례");
    }
  }
  // Reconstruct a documented, deterministic authoring corpus. Sampling is
  // stratified by all ten question modes and preserves alternate answers.
  let generated=null;
  if(!quick) {
    group="L 출제 반례";
    const buckets=new Map(), seen=new Set();
    let attempted=0;
    const offer=seed=>{
      const signature=plain(seed);
      if(seen.has(signature))return;
      seen.add(signature);
      const m=e.buildModel({id:"generated-"+(++attempted),...seed});
      if(e.F.check(m).length)return;
      if(!buckets.has(m.ask))buckets.set(m.ask,[]);
      buckets.get(m.ask).push(m);
    };
    for(const k of numbers(-5,5)){
      const base=60+pc(k), tones=["1 2 3 1","1 3 5 3","3 2 1 2","1 2 3 4","4 3 2 1"];
      for(const mel of tones)for(const by of [-5,-3,-2,-1,1,2,3,5]){
        const common={key:k,base,mel};
        const ms=e.spell(k,base,e.parseMel(mel)).map(e.midiOf);
        offer({...common,ask:"move",by});
        offer({...common,ask:"fit",band:[Math.min(...ms)+by,Math.max(...ms)+by+1]});
        offer({...common,ask:"inst",inst:{key:0,lo:60,hi:72+by}});
        offer({...common,ask:"same",by,steps:Math.sign(by),opts:["step","rigid"]});
        offer({...common,ask:"sig",by,opts:["still","ok","flip"]});
        offer({...common,ask:"fix",by,steps:Math.sign(by),opts:["still","ok","flip"]});
        offer({...common,ask:"told",by,which:["turn","move"]});
        if(by>0 && by<=3)offer({...common,ask:"lift",by,which:["move","turn"]});
      }
      for(const mel of ["5 #4 5","6 b7 6","2 #1 2"])for(const by of [-5,-3,-2,-1,1,2,3,5]){
        offer({key:k,base,ask:"acc",mel,by,moved:true});
      }
      for(const to of [k-1,k+1].filter(x=>Math.abs(x)<=5))for(const mel2 of ["4 3 7, 1","1 7, 4 3"]){
        offer({key:k,base,ask:"turn",mel:"1 3 2 5",to,base2:60+pc(to),mel2,do:"pick"});
        offer({key:k,base,ask:"turn",mel:"1 3 2 5",to,base2:60+pc(to),mel2,do:"pick which",which:["move","turn"]});
      }
    }
    eq(buckets.size,10,"생성 열 방식");
    const quota=new Map([...buckets.keys()].map(k=>[k,0]));
    for(let n=0;n<507;){
      let progress=false;
      for(const [ask,list] of buckets){const used=quota.get(ask);if(n<507&&used<list.length){quota.set(ask,used+1);n++;progress=true;}}
      expect(progress,"507종 표본 확보");
    }
    let generatedScenes=0,generatedWrong=0;
    for(const [ask,list] of buckets){
      const take=quota.get(ask);
      for(let j=0;j<take;j++){
        const m=list[Math.floor(j*list.length/take)];
        for(const st of e.F.scenes(m)){
          generatedScenes++;
          const result=e.F.confirm(m,st), view=e.F.view(m,st,false);
          if(st.phase==="play"){
            const answer=independentAnswer(e,m,st);
            eq(result.ev,answer===null?null:answer?"ok":st.tries?"fix":"no",m.id+" "+ask);
            if(!st.tries&&result.ev==="no"){generatedWrong++;expect(!!result.st.cause?.code,m.id+" 까닭");}
          }
          expect(typeof view.msg==="string" && !!view.msg.length,m.id+" 안내");
        }
      }
    }
    generated={attempted,accepted:[...buckets.values()].reduce((a,b)=>a+b.length,0),sample:507,
      byMode:Object.fromEntries(quota),scenes:generatedScenes,incorrectChoices:generatedWrong};
  }
  group="R 방과 키 카드";
  eq(rooms.map(r=>r.length),[7,7,7,8,7,8,7,7],"방 곡 수");
  rooms.forEach((room,d)=>room.forEach((m,i)=>eq(m.id,"d"+d+"-"+String(i+1).padStart(2,"0"),"곡 ID")));
  const fixture=regressionFixture();
  group="K 흐름 및 소리 전수";
  for(const m of models){
    const ref=fixture.get(m.id);
    expect(plain(m)===ref.model,m.id+" 부록 C 모델 회귀");
    for(const {st,expected} of ref.scenes){
      const data=[e.F.grade(m,st),e.F.confirm(m,st),e.F.answer(m,st),e.F.view(m,st,false),
        e.F.sched(m,st,"now"),e.F.sched(m,st,"proof"),e.F.input(m,st,{t:"a"}),e.F.input(m,st,{t:"b"})];
      expect(plain(data)===expected,m.id+" 부록 C 입력·채점·가리기·재생 회귀 "+plain(st));
    }
  }
  return {counts,total:Object.values(counts).reduce((a,b)=>a+b,0),scenes,wrong,generated};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const e=engine(), report=checkEngine(e), page=e.runTests();
  const fail=page.filter(x=>!x.ok);
  if(fail.length) throw new Error(plain(fail));
  console.log(JSON.stringify({...report,pageChecksInNode:page.length,node:process.version},null,2));
}
