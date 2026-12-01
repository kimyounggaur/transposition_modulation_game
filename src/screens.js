// SCREENS — 판 사이의 화면과 노래방 그림. 게임 상태는 입력 담당자가 변경한다.
const Lobby = (() => {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const svg = (viewBox, content, cls = "") =>
    '<svg aria-hidden="true" focusable="false" class="' + cls + '" viewBox="' + viewBox + '" xmlns="http://www.w3.org/2000/svg">' + content + '</svg>';
  const glyphs = {
    sound:'<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
    muted:'<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="m16 9 6 6m0-6-6 6"/>',
    door:'<path d="M4 21h16M6 21V4h12v17M9 5l6 2v13l-6-1z"/>',
    arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
    back:'<path d="M20 12H5m6-6-6 6 6 6"/>',
    book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',
    sliders:'<path d="M5 4v16m7-16v16m7-16v16"/><path stroke-width="4.5" d="M5 9v2m7 2v2m7-9v2"/>',
    free:'<path d="M3 5h18v14H3zM8 6v13m4-13v13m5-13v13"/><path stroke-width="2.7" d="M7 6v5m4-5v5m5-5v5"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    tick:'<path d="m4 12 5 5L20 6"/>',
    stars:'<path d="m12 2 2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/>',
    mic:'<rect x="8.7" y="3" width="6.6" height="12" rx="3.3"/><path d="M5.5 10a6.5 6.5 0 0 0 13 0M12 17v4m-3 0h6"/>'
  };
  function icon(name) {
    return svg("0 0 24 24", '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + glyphs[name] + '</g>', "km-icon");
  }
  function button(label, action, cls = "", ico = "", extra = "") {
    return '<button type="button" class="km-button ' + cls + '" data-action="' + action + '" ' + extra + '>' + (ico ? icon(ico) : "") + '<span>' + esc(label) + '</span></button>';
  }
  const back = () => button("방 지도","map","km-back","back");
  const heading = (name, trailing = "") => '<header class="km-bar"><h1>' + esc(name) + '</h1>' + trailing + '</header>';
  function frame(content, cls = "") {
    return '<div class="km-page ' + cls + '">' + content + '</div>';
  }
  const tones = ["#9ce3c1","#ffcd88","#c9b5f6","#94d5ef","#f4a9af","#a6dfd6","#e7bce2","#e9cf84"];
  function stageArt() { return Art.image("stage_diorama", "km-stage-art", "마이크와 음높이 모니터가 놓인 노래방 무대", true); }
  function doorArt(i) { return Art.image("door_" + String(i).padStart(2, "0"), "km-door"); }
  function guestArt(i) { return Art.image("guest_" + String(i).padStart(2, "0"), "km-guest"); }
  function stampArt() { return Art.image("reward_stamp", "km-stamp"); }
  function modelButton(id, label, cls = "") {
    return button(label, "model-preview", cls, "", 'data-model="' + id + '"');
  }
  function cardFrame() {
    return svg("0 0 80 50",'<rect x="2" y="2" width="76" height="46" rx="5" fill="none" stroke="currentColor" stroke-opacity=".5"/><path d="M9 14v-5h7m48 32h7v-5" stroke="currentColor" fill="none"/><g fill="currentColor"><circle cx="68" cy="11" r="2"/><circle cx="62" cy="11" r="1"/></g>',"km-card-frame");
  }
  function title() {
    const snd = App.save.settings.sound && App.sound === "on";
    const resume = App.save.resume;
    return frame('<header class="km-marquee"><span class="km-brand">'+icon("mic")+'</span>'+
      button(snd ? "소리 끄기" : "소리 켜기","sound","km-sound",snd ? "sound":"muted")+
      '</header><div class="km-title-body"><div class="km-art-window">'+stageArt()+modelButton("stage_diorama","무대 둘러보기","km-hero-model")+'</div>'+
      '<h1>키 맞춤 <em>노래방</em></h1><p>가락을 옮기고 조의 변화를 발견해요.</p></div>'+
      '<footer class="km-title-actions">'+(resume ? button("이어 하기","resume","km-primary","arrow") : "")+
      button("시작","start",resume ? "km-secondary":"km-primary","arrow")+'</footer>',"km-title");
  }
  const guide = [
    ["격자를 읽어요","세로는 음높이, 가로는 시간이에요. 막대가 높을수록 높은 음이에요."],
    ["이름과 번호를 봐요","밝은 일곱 줄이 틀이에요. 줄 옆의 글자는 음이름이고, 숫자는 틀 안의 번호예요."],
    ["옮긴 뒤 확정해요","[키 올리기]와 [키 내리기]로 원하는 자리를 찾고 [확정]을 눌러요."]
  ];
  function guideArt(i) {
    const palette = { line:"#64718b",lit:"#586999", bar:"#ffd866",ink:"#dbe1f1", bg:"#242834" };
    let rows="";
    for(let row=0;row<6;row++){
      const y = 21 + 13*row, midi = 65 - row;
      rows+='<rect x="48" y="'+y+'" width="172" height="12" fill="'+(degOfPc(0,midi)===0?"#267a70":inFrame(0,midi)?palette.lit:palette.bg)+'"/>';
    }
    const labels = i===1 ? '<g fill="#e2e5f1" font-size="12" text-anchor="end"><text x="42" y="95">C 1</text><text x="42" y="70">D 2</text><text x="42" y="43">E 3</text></g>' : "";
    const arrow = i===0 ? '<g fill="none" stroke="#a8dfcc" stroke-width="2" stroke-linejoin="round"><path d="M36 92V26m-5 6 5-6 5 6M52 105h159m-6-5 6 5-6 5"/></g><g fill="#d4f6e5" font-size="14"><text x="12" y="17">음높이</text><text x="216" y="110">시간</text></g>' : "";
    const bars = [[61,86,1],[97,60,2],[133,34,3],[169,60,2]].map(([x,y,n])=>'<g><rect x="'+x+'" y="'+y+'" width="31" height="12" rx="3" fill="'+palette.bar+'"/><text x="'+(x+15)+'" y="'+(y+10)+'" fill="#202231" font-size="12" text-anchor="middle">'+n+'</text></g>').join("");
    if(i===2) return '<div class="km-remote-guide">'+Art.image("prop_remote","km-guide-remote","키를 올리고 내린 뒤 확정하는 리모컨")+modelButton("prop_remote","리모컨 살펴보기")+'</div>';
    return svg("0 0 268 120",rows+bars+labels+arrow,"km-guide-art");
  }
  function howto() {
    const i = App.howtoAt || 0;
    return frame(heading("처음 안내",'<span class="km-counter">'+(i+1)+' / 3</span>')+
      '<div class="km-guide-body"><div class="km-guide-figure">'+guideArt(i)+'</div><h2>'+guide[i][0]+'</h2><p>'+guide[i][1]+'</p></div><div class="km-actions">'+
      (i ? button("이전","prev-howto","km-secondary","back") : "")+button(i===2?(App.returnScreen==="settings"?"설정으로":"시작"):"다음","next-howto","km-primary","arrow")+'</div>',"km-guide");
  }
  function map() {
    const completed = Object.values(App.save.rooms).filter(room=>room.done).length;
    const tiles = ROOMS.map((room,i) => {
      const open = i===0 || App.save.rooms[ROOMS[i-1].id]?.done;
      const record = App.save.rooms[room.id];
      const label = room.name.replace(/^\d+단\s*/, "");
      return '<button type="button" class="km-room '+(open ? "km-room-open":"km-room-lock")+'" data-action="room" data-room="'+i+'" '+(open ? "" : "disabled")+
        ' style="--room-tone:'+tones[i]+'"><span class="km-room-visual">'+doorArt(i)+guestArt(i)+(record?.stamp ? stampArt() : "")+'</span>'+
        '<span class="km-room-text"><small>'+i+'단</small><strong>'+esc(label)+'</strong></span><span class="km-room-status">'+
        (open ? (record?.stamp ? "도장 받음":record?.done?"마감 · 다시 하기":"신청곡 "+room.jobs.length+"곡") : icon("lock")+"앞 방을 끝내면 열려요")+'</span></button>';
    }).join("");
    return frame(heading("방 지도",'<span class="km-map-header"><span class="km-counter">'+completed+' / 8 방 마감</span>'+modelButton("stage_diorama","입체로 보기")+'</span>')+
      (App.save.resume ? '<div class="km-resume">'+button("이어 하기 · "+ROOMS[App.save.resume.room].name,"resume","km-secondary","arrow")+'</div>' : "")+
      '<div class="km-rooms">'+tiles+'</div><nav aria-label="방 지도 메뉴" class="km-map-nav">'+button("기록","book","","book")+button("자유 화면","free","","free")+button("설정","settings","","sliders")+'</nav>',"km-map");
  }
  function marks() {
    return ROOMS[App.room].jobs.map((job,i)=>{
      const mark=App.marks[job.id] || "○";
      return '<div class="km-mark"><small>'+(i+1)+'곡</small><b aria-label="'+(mark==="●"?"한 번에":mark==="◐"?"도움 받음":"아직 끝내지 않음")+'">'+mark+'</b></div>';
    }).join("");
  }
  function result() {
    const room=ROOMS[App.room], result=App.result||{}, fresh=result.newCards||[];
    return frame(heading("방 마감",back())+'<div class="km-result-head">'+guestArt(App.room)+'<div><h2>'+esc(room.name)+'</h2><p>신청곡 '+room.jobs.length+'곡을 마쳤어요.</p></div>'+
      (result.stamp ? stampArt() : "")+'</div><div class="km-marks">'+marks()+'</div><div class="km-result-info"><p><b>한 번에</b> '+(result.count||0)+' / '+room.jobs.length+'곡</p>'+
      '<p><b>도장</b> '+(result.stamp?"도장을 받았어요.":"한 번에 "+Math.ceil(room.jobs.length*.8)+"곡을 마치면 받아요.")+'</p>'+
      '<p><b>새 키 카드</b> '+(fresh.length ? fresh.map(keyName).join(" · ") : "이번 판에 새로 받은 카드가 없어요.")+'</p>'+
      '<p><b>자주 걸린 까닭</b> '+esc(result.topCause || "도움 없이 마쳤어요.")+'</p></div><footer class="km-actions">'+button("다시 하기","room","km-secondary","","data-room="+App.room)+
      (App.room<7?button("다음 방","room","km-primary","arrow","data-room="+(App.room+1)):button("방 지도","map","km-primary","arrow"))+'</footer>',"km-result");
  }
  const sceneTitles = ["같은 노래","조의 이름","칠 수 있는 자리","음표와 조표","올린 4번","틀 밖의 음","한 걸음","한 칸과 한 걸음"];
  const terms = [["키","조"],["틀","음계(장음계)"],["밝은 줄","음계의 음"],["1번 줄","으뜸음"],["번호","음계의 몇째 음"],["칸","반음"],["걸음","5도권의 한 걸음"],["통째로 옮기기","조옮김"],["곡 안에서 틀이 바뀜","조바꿈"],["올림표 쪽 한 걸음의 조","딸림조"],["내림표 쪽 한 걸음의 조","버금딸림조"],["표","임시표"]];
  function keyCard(k) {
    const owned = App.save.cards.includes(k);
    if(!owned) return '<li class="km-key km-key-locked">'+cardFrame()+icon("lock")+'<span>아직 만나지 않은 조</span></li>';
    const scale=scaleOf(k), tonic=scale[0], first=App.save.cardFirst?.[k] || Session.firstJob(k);
    const korean=(tonic.a<0?"내림":tonic.a>0?"올림":"")+["다","라","마","바","사","가","나"][tonic.L]+"장조";
    const signs=sigOf(k);
    const readNames = notes => notes.map(n=>LETTERS[n.L]+(n.a>0 ? " 올림표".repeat(n.a) : " 내림표".repeat(-n.a))).join(", ");
    const sigText = signs.length ? (k>0?"올림표":"내림표")+" "+signs.length+"개 · "+signs.map(noteName).join(" ") : "없음";
    return '<li class="km-key">'+'<button type="button" class="km-key-art" data-action="model-preview" data-model="'+Art.key(k)+'" aria-label="'+esc(keyName(k))+' 키 카드 입체로 보기">'+Art.image(Art.key(k))+'</button><h3>'+esc(keyName(k))+' <small>'+esc(korean)+'</small></h3>'+
      '<span><span aria-hidden="true">조표 '+sigText+'</span><span class="km-sr">조표 '+(signs.length?readNames(signs):"없음")+'</span></span>'+
      '<span><span aria-hidden="true">'+scale.map(noteName).join(" · ")+'</span><span class="km-sr">일곱 음 '+readNames(scale)+'</span></span><small>'+(App.save.cardFirst?.[k]?"처음 만난 곡":"처음 만날 수 있는 곡")+' '+esc(first||"")+'</small><details class="km-key-study" data-card="'+k+'"><summary>카드 뒷면 · 음계 보기</summary><img class="km-key-back" src="assets/images/'+Art.key(k)+'_back.webp" width="1024" height="1024" loading="lazy" decoding="async" alt="'+esc(keyName(k))+'의 1도부터 7도까지 음이름"></details></li>';
  }
  function book() {
    const cards=Array.from({length:11}, (_,i)=>keyCard(i-5)).join("");
    const scenes=sceneTitles.map((name,i)=>{
      const id="S"+(i+1), unlocked=App.save.scenes.includes(id);
      return button(name,"scene-replay","km-discovery",unlocked?"arrow":"lock",'data-id="'+id+'" '+(unlocked ? "":'disabled aria-label="'+esc(name)+' 아직 열리지 않았어요"'));
    }).join("");
    const causes=Object.entries(App.save.causes).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).slice(0,3);
    return frame(heading("기록",back())+'<section class="km-book-scroll"><h2>키 카드 <small>'+App.save.cards.length+' / 11</small></h2><ul class="km-keys">'+cards+'</ul>'+
      '<h2>발견 장면 <small>'+App.save.scenes.length+' / 8</small></h2><div class="km-discoveries">'+scenes+'</div><h2>자주 걸린 까닭</h2>'+
      (causes.length?'<ol class="km-causes">'+causes.map(([name,n])=>'<li>'+esc(name)+' <b>'+n+'번</b></li>').join("")+'</ol>':'<p>아직 기록된 까닭이 없어요.</p>')+
      '<h2>화면의 말과 음악 용어</h2><dl class="km-terms">'+terms.map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join("")+'</dl></section>',"km-book");
  }
  function settings() {
    if(App.confirmReset) return frame(heading("기록 지우기")+'<div class="km-reset" role="alertdialog" aria-labelledby="km-reset-title" aria-describedby="km-reset-hint"><h2 id="km-reset-title">모든 기록을 지울까요?</h2><p id="km-reset-hint">방 도장과 키 카드, 발견 장면, 이어 하기와 설정이 지워져요. 지운 뒤에는 되돌릴 수 없어요.</p><div class="km-actions">'+button("취소","reset-cancel","km-secondary")+button("기록 지우기","reset-confirm","km-danger")+'</div></div>',"km-settings");
    const items=[["sound","소리","무대의 가락과 조작음을 들어요."],["slow","느리게","가락을 한 자리마다 0.5초로 들어요."],["help","살아 있는 표시","방의 앞 두 곡에서 도움 표시를 봐요."]];
    return frame(heading("설정",back())+'<div class="km-switches">'+items.map(([key,name,desc])=>'<label class="km-switch"><span><strong>'+name+'</strong><small>'+desc+'</small></span><input type="checkbox" data-action="setting" data-setting="'+key+'" '+(App.save.settings[key]?'checked':'')+'></label>').join("")+'</div><div class="km-settings-links">'+button("처음 안내 다시 보기","howto","km-secondary","book")+button("기록 지우기","reset-ask","km-quiet")+'</div>',"km-settings");
  }
  function testScreen() {
    const tests=Array.isArray(App.tests) ? App.tests : [];
    return frame(heading("자가검사",back())+'<div class="km-book-scroll"><h2>'+tests.filter(t=>t.ok).length+' / '+tests.length+' 통과</h2><ol class="km-tests">'+tests.map(t=>'<li>'+esc(t.name)+' <b>'+ (t.ok?"통과":"실패")+'</b></li>').join("")+'</ol></div>',"km-book");
  }
  return {title,howto,map,result,book,settings,test:testScreen,guestArt};
})();
function renderScreens() {
  const host = document.getElementById("screen-view"), screen=Lobby[App.screen];
  if(!host) return;
  host.hidden=!screen;
  if(!screen) return;
  const focus=document.activeElement, previous=host.dataset.screen;
  const selector=host.contains(focus) && focus.dataset.action ?
    '[data-action="'+focus.dataset.action+'"]'+(focus.dataset.setting?'[data-setting="'+focus.dataset.setting+'"]':"")+(focus.dataset.room?'[data-room="'+focus.dataset.room+'"]':"")+(focus.dataset.model?'[data-model="'+focus.dataset.model+'"]':"") : null;
  const scroll=previous===App.screen ? host.querySelector(".km-book-scroll")?.scrollTop || 0 : 0;
  const openCards = previous === App.screen ? [...host.querySelectorAll(".km-key-study[open]")].map(item => item.dataset.card) : [];
  host.innerHTML=screen();
  for (const key of openCards) {
    const panel = host.querySelector('.km-key-study[data-card="' + key + '"]');
    if (panel) panel.open = true;
  }
  host.dataset.screen=App.screen;
  if(scroll) host.querySelector(".km-book-scroll").scrollTop=scroll;
  if(selector && previous===App.screen) host.querySelector(selector)?.focus({preventScroll:true});
}
