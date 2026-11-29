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
  // 스크린 인쇄물처럼 보이는 벡터 무대. 글자와 조작 단추는 HTML에 놓는다.
  function stageArt() {
    const stars = [[26,23,3],[63,42,2],[98,17,1.6],[215,18,2.8],[267,49,2],[289,16,3],[231,84,2]];
    let lit = stars.map(([x,y,r]) => '<path d="M'+(x-r*2)+' '+y+'h'+(r*4)+'m-'+(r*2)+' -'+(r*2)+'v'+(r*4)+'"/>').join("");
    const tiles = Array.from({length:10}, (_, i) => '<path d="M'+(i*35-2)+' 158l'+((i-4.4)*9)+' 24"/>').join("");
    const grill = Array.from({length:6}, (_, i) => '<path d="M83 '+(37+i*5)+'q18 '+(7-i*1.6)+' 32 0"/>').join("");
    return svg("0 0 310 178",`
      <defs>
        <linearGradient id="km-art-sky" x2=".16" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#212139"/><stop offset="1" stop-color="#2e304a"/></linearGradient>
        <linearGradient id="km-art-light" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#c1aafa" stop-opacity=".05"/><stop offset="1" stop-color="#b1a6f0" stop-opacity=".26"/></linearGradient>
        <pattern id="km-art-dots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx=".8" cy=".8" r=".55" fill="#e0daf2" opacity=".32"/></pattern>
      </defs>
      <rect width="310" height="178" fill="url(#km-art-sky)"/>
      <path d="M23 0h32l100 154H50zM241 0h30l-49 155H108z" fill="url(#km-art-light)"/>
      <g stroke="#686781" stroke-width=".8" fill="none"><path d="M0 156h310M0 163h310M0 174h310"/>${tiles}</g>
      <g stroke="#c6bcdd" stroke-width=".9" fill="none">${lit}</g>
      <g transform="translate(167 40) rotate(-7 51 42)">
        <rect x="1" y="8" width="105" height="77" rx="8" fill="#161824" stroke="#81819e" stroke-width="1.5"/>
        <rect width="105" height="76" rx="8" fill="#9993b5" stroke="#252438" stroke-width="2"/>
        <rect x="7" y="6" width="91" height="57" rx="5" fill="#292b3b" stroke="#323243" stroke-width="2"/>
        <g stroke="#6c7387" stroke-width=".7"><path d="M12 20h81m-81 8h81m-81 8h81m-81 8h81m-81 8h81"/></g>
        <g stroke="#a2e5b9" stroke-width="4" stroke-linecap="round"><path d="M15 45h10m3-9h8m3 0h8m4-12h11m3 5h8m4-11h11"/></g>
        <path d="M12 51h9m3 0h8" stroke="#6d928a" stroke-width="2"/>
        <g fill="#464659"><circle cx="83" cy="69" r="2"/><circle cx="91" cy="69" r="2"/><path d="M10 68h30v2H10z"/></g>
      </g>
      <ellipse cx="114" cy="155.5" rx="50" ry="5" fill="#171a25" opacity=".7"/>
      <path d="M97 147q-9 24 11 23c20-1 12-22 36-22 13 0 18 7 39 4" fill="none" stroke="#13151d" stroke-width="4"/>
      <g transform="rotate(27 103 89)" stroke-linecap="round" stroke-linejoin="round">
        <path d="M93 72h22l-5 74q-5 9-12 1z" fill="#9bd8bd" stroke="#20212b" stroke-width="2.5"/>
        <path d="m97 78 3 61" stroke="#d6f5da" stroke-width="3"/><path d="M109 79l-3 64" stroke="#578c7d" stroke-width="4"/>
        <path d="M100 145h10v6h-10z" fill="#d4cbdc" stroke="#252536" stroke-width="2"/>
        <rect x="101" y="92" width="5" height="11" rx="2" fill="#354649" stroke="none"/>
        <rect x="82" y="24" width="43" height="52" rx="20" fill="#ddd2e5" stroke="#242536" stroke-width="2.5"/>
        <rect x="85" y="27" width="37" height="44" rx="17" fill="url(#km-art-dots)"/>
        <g stroke="#5d5b77" stroke-width="1.6">${grill}</g>
        <path d="M86 65q17 8 34 0l-4 8q-14 7-26 0z" fill="#777693" stroke="#323348" stroke-width="1.6"/>
        <path d="M93 33q7-6 13-6" stroke="#f4edf1" stroke-width="3"/>
      </g>
      <g fill="none" stroke="#f0cd8b" stroke-width="1.5"><path d="m58 61 5-1m-5-6 7 2m72 29 7-3m-6 9 4 1"/></g>
    `, "km-stage-art");
  }
  function doorArt(i) {
    const frames = [
      '<path d="M8 44V14Q22 0 36 14v30"/>','<path d="M8 44V10h28v34"/>','<path d="M7 44V15l15-8 15 8v29"/>',
      '<path d="M8 44V18a14 14 0 0 1 28 0v26"/>','<path d="M7 44V11l5-4h20l5 4v33"/>','<path d="M8 44V13l7-6h14l7 6v31"/>',
      '<path d="M8 44V14q6-8 14-8t14 8v30"/>','<path d="M8 44V12l14-8 14 8v32"/>'
    ];
    const windows = ['<circle cx="22" cy="22" r="5"/>','<path d="M16 17h12v8H16z"/>','<path d="m22 15 7 6-7 6-7-6z"/>','<path d="M16 26v-6a6 6 0 1 1 12 0v6z"/>','<path d="M17 17h4v8h-4zm7 0h4v8h-4z"/>','<circle cx="19" cy="21" r="3"/><circle cx="27" cy="21" r="3"/>','<path d="m16 25 6-10 6 10z"/>','<path d="m22 14 2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>'];
    return svg("0 0 44 48",'<ellipse cx="22" cy="44" rx="19" ry="2.8" fill="#10121b"/><g fill="'+tones[i]+'" stroke="'+tones[i]+'" stroke-width="2.5">'+frames[i]+'</g><path d="M12 43V15q10-7 20 0v28z" fill="#303044"/><g fill="'+tones[i]+'">'+windows[i]+'</g><circle cx="28.7" cy="33" r="1.6" fill="#f7eac5"/><path d="M4 44h36" stroke="'+tones[i]+'" stroke-width="2" stroke-linecap="round"/>',"km-door");
  }
  function guestArt(i) {
    const hair = [
      'M9 25Q5 8 22 8q12-2 16 12-9 0-13-5-5 8-16 10z','M8 20q-1-8 6-10 10-9 21 1l3 11-10-4-4-4-5 6z',
      'M8 22q-2-13 11-16 14-3 20 11l-9 3-2-5q-8 6-20 7z','M8 23Q7 5 22 6q13 0 16 18-7-2-11-8l-6 6 1-5-14 6z',
      'M8 25Q3 11 15 9q7-9 18 0 6 3 5 15l-7-3-3-8q-8 8-20 12z','M8 21Q9 7 22 9q12-6 16 10l-5 4-6-8q-10 6-19 6z',
      'M8 22Q4 10 16 9q15-9 22 9l-8 2-4-5-8 7z','M7 22q-1-12 11-14 12-7 19 9l1 7-8-4-7-5q-7 8-16 7z'
    ];
    return svg("0 0 46 48",'<circle cx="23" cy="24" r="22" fill="#393848"/><path d="M4 47q1-12 10-14l9 4 9-4q8 2 10 14z" fill="'+tones[i]+'"/><path d="M19 30v7q4 4 8-1v-6" fill="#bb8068"/><ellipse cx="23" cy="23" rx="13" ry="13" fill="'+(i%3===1?"#ba856a":i%3===2?"#dcaa89":"#eac4a3")+'"/><path d="'+hair[i]+'" fill="#3b303a"/><g fill="#3c3037"><circle cx="18" cy="23" r="1.2"/><circle cx="28" cy="23" r="1.2"/></g><path d="M21 28q3 1.5 5-1" fill="none" stroke="#724d52" stroke-width="1.15" stroke-linecap="round"/><path d="m15 34 7 6-5 4-4-8m18-2-7 6 4 4 6-8" fill="#fff" opacity=".48"/>',"km-guest");
  }
  function stampArt() {
    return svg("0 0 42 42",'<path d="m21 2 4 3 5 .2 2.5 4.3 4.5 2.3.5 5 2.5 4.2-2.5 4.2-.5 5-4.5 2.3-2.5 4.3-5 .2-4 3-4-3-5-.2-2.5-4.3L5 30.2l-.5-5L2 21l2.5-4.2.5-5 4.5-2.3L12 5.2l5-.2z" fill="#ffd986"/><circle cx="21" cy="21" r="12.5" fill="none" stroke="#574a39"/><path d="m14 21 5 5 9-10" stroke="#443844" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',"km-stamp");
  }
  function cardFrame() {
    return svg("0 0 80 50",'<rect x="2" y="2" width="76" height="46" rx="5" fill="none" stroke="currentColor" stroke-opacity=".5"/><path d="M9 14v-5h7m48 32h7v-5" stroke="currentColor" fill="none"/><g fill="currentColor"><circle cx="68" cy="11" r="2"/><circle cx="62" cy="11" r="1"/></g>',"km-card-frame");
  }
  function title() {
    const snd = App.save.settings.sound && App.sound === "on";
    const resume = App.save.resume;
    return frame('<header class="km-marquee"><span class="km-brand">'+icon("mic")+'</span>'+
      button(snd ? "소리 끄기" : "소리 켜기","sound","km-sound",snd ? "sound":"muted")+
      '</header><div class="km-title-body"><div class="km-art-window">'+stageArt()+'</div>'+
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
    if(i===2) return svg("0 0 268 120",'<rect x="22" y="15" width="224" height="90" rx="12" fill="#262b3b" stroke="#717c9b"/><rect x="38" y="30" width="93" height="25" rx="6" fill="#394059"/><rect x="137" y="30" width="93" height="25" rx="6" fill="#4d5775" stroke="#a9ebd0"/><rect x="38" y="64" width="192" height="27" rx="6" fill="#ffd866"/><g text-anchor="middle" font-weight="700" font-size="14"><text x="84" y="48" fill="#f3f4f8">키 내리기</text><text x="183" y="48" fill="#f3f4f8">키 올리기</text><text x="134" y="83" fill="#1a1a1a">확정</text></g>',"km-guide-art");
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
        ' style="--room-tone:'+tones[i]+'"><span class="km-room-art">'+doorArt(i)+(record?.stamp ? stampArt() : "")+'</span>'+
        '<span class="km-room-text"><small>'+i+'단</small><strong>'+esc(label)+'</strong></span><span class="km-room-status">'+
        (open ? (record?.stamp ? "도장 받음":record?.done?"마감 · 다시 하기":"신청곡 "+room.jobs.length+"곡") : icon("lock")+"앞 방을 끝내면 열려요")+'</span></button>';
    }).join("");
    return frame(heading("방 지도",'<span class="km-counter">'+completed+' / 8 방 마감</span>')+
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
    return '<li class="km-key">'+cardFrame()+'<h3>'+esc(keyName(k))+' <small>'+esc(korean)+'</small></h3>'+
      '<span><span aria-hidden="true">조표 '+sigText+'</span><span class="km-sr">조표 '+(signs.length?readNames(signs):"없음")+'</span></span>'+
      '<span><span aria-hidden="true">'+scale.map(noteName).join(" · ")+'</span><span class="km-sr">일곱 음 '+readNames(scale)+'</span></span><small>'+(App.save.cardFirst?.[k]?"처음 만난 곡":"처음 만날 수 있는 곡")+' '+esc(first||"")+'</small></li>';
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
    '[data-action="'+focus.dataset.action+'"]'+(focus.dataset.setting?'[data-setting="'+focus.dataset.setting+'"]':"")+(focus.dataset.room?'[data-room="'+focus.dataset.room+'"]':"") : null;
  const scroll=previous===App.screen ? host.querySelector(".km-book-scroll")?.scrollTop || 0 : 0;
  host.innerHTML=screen();
  host.dataset.screen=App.screen;
  if(scroll) host.querySelector(".km-book-scroll").scrollTop=scroll;
  if(selector && previous===App.screen) host.querySelector(selector)?.focus({preventScroll:true});
}
