// ═══ 5. VIEW ═══ 틀은 한 번만 만든다. 층마다 마지막으로 그린 내용을 기억하고 바뀐 층만 다시 그린다.
const $ = (id) => document.getElementById(id);
const HEAD = 22, GUT = 42, PAD = 4;
const GUT_SR = 8, SGAP = 6;                                             // 오선 방식의 오른쪽 여백, 오선 창과 격자의 사이
const G = { w: 0, h: 0, x0: 0, y0: 0, cw: 0, rh: 0, gw: 0, cols: 0, rows: 0, staff: false, g: 0, sy: 0, sh: 0, yt: 0 };   // 무대의 치수(px)
const seen = {};
const put = (id, html) => { if (seen[id] !== html) { seen[id] = html; $(id).innerHTML = html; } };
const say = (id, text) => { if (seen[id] !== text) { seen[id] = text; $(id).textContent = text; } };
const r1 = (v) => Math.round(v * 10) / 10;
const tx = (x, y, cls, anchor, s) => '<text x="' + r1(x) + '" y="' + r1(y) + '" class="' + cls + '" text-anchor="' + anchor + '" dominant-baseline="central">' + s + "</text>";
// 오선 방식이면 위에 오선 창을 두고 그 아래에 격자를 둔다. g는 오선의 줄 간격, 오선 창의 높이는 9.2g + 4
function measure(M) {
  const box = $("stage-wrap").getBoundingClientRect(), w = Math.floor(box.width), h = Math.floor(box.height);
  const g = M.staff ? (h >= 420 ? 12 : 10) : 0, sh = M.staff ? Math.round(9.2 * g) + 4 : 0, top = M.staff ? sh + SGAP : 0;
  const rh = Math.max(12, Math.min(24, Math.floor((h - top - HEAD - PAD) / M.rows)));
  const gl = M.staff ? Math.round((App.screen === "free" ? 8.4 : 7.6) * g) : GUT, gr = M.staff && !(App.screen === "free" && App.free?.back) ? GUT_SR : GUT;                                           // 오선 방식의 왼쪽은 음자리표와 조표 다섯 개의 폭
  const cw = Math.min(46, (w - gl - gr - 2 * PAD) / M.cols), gw = cw * M.cols;
  const sy = Math.max(0, Math.floor((h - PAD - top - HEAD - rh * M.rows) / 2));
  Object.assign(G, { w, h, rh, cw, gw, cols: M.cols, rows: M.rows, staff: M.staff, g, sh, sy, yt: sy + 2 + Math.round(2.6 * g), x0: PAD + gl + Math.round((w - 2 * PAD - gl - gr - gw) / 2), y0: sy + top + HEAD });
  const svg = $("stage"), c = $("clip-r");
  svg.setAttribute("width", w); svg.setAttribute("height", h); svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  c.setAttribute("x", G.x0); c.setAttribute("y", G.y0); c.setAttribute("width", r1(gw)); c.setAttribute("height", rh * M.rows);
}
// 층을 줄 수만큼 민다. 가락과 틀이 통째로 움직이는 것이 보여야 한다. 장면이 바뀔 때는 움직임 없이 놓는다
function slide(id, rowsUp, instant) {
  const el = $(id), t = "translateY(" + -rowsUp * G.rh + "px)";
  if (seen["t-" + id] === t) return;
  seen["t-" + id] = t;
  if (instant) { el.style.transition = "none"; el.style.transform = t; void el.getBoundingClientRect(); el.style.transition = ""; } else el.style.transform = t;
}
// 오선의 그림. 좌표의 단위는 줄 간격 하나다. 음자리표는 둘째 줄(G)을 감는다
// Filled treble clef, positioned around the G4 line in staff units.
const CLEF = "M-.13-1.52C-.25-2.23-.37-3.62.29-4.18C.66-4.49.83-3.97.72-3.43C.58-2.63.1-2.03-.11-1.79L-.16-1.99C.24-2.55.57-2.99.63-3.48C.68-3.87.53-3.88.37-3.72C-.03-3.27-.1-2.61-.03-2.03Z M.36-2.43C.03-1.97-1.06-1.41-1.08-.34C-1.1.4-.62.99.09 1.04C.83 1.12 1.27.64 1.17-.01C1.1-.56.57-.93.04-.82C-.52-.73-.82-.21-.61.23C-.46.55-.24.7-.03.68C-.34.49-.45.2-.33-.05C-.16-.42.26-.53.57-.37C.95-.15.99.32.8.6C.53.98-.12.96-.5.67C-.85.4-.91.01-.72-.41C-.57-.75-.2-1.1.04-1.45C.16-1.64.33-1.96.36-2.43Z M-.18-2.65C-.17-1.53 0-.65.17.34L.38 1.71C.49 2.42-.26 2.5-.48 2.13C-.29 2.19-.15 2.03-.21 1.86C-.28 1.6-.67 1.6-.73 1.91C-.87 2.65.65 2.85.53 1.7L.16-.52C.01-1.36-.08-2.15-.08-2.65Z";
const FLAT = '<path class="s-thin" d="M-0.22 -1.75V0.5"/><path class="s-bowl" d="M-0.22 -0.3C0.1 -0.7 0.55 -0.45 0.3 0.02C0.15 0.25 -0.05 0.4 -0.22 0.5"/>';
const GLYPH = {
  "1": '<path class="s-thin" d="M-0.17 -1.2V1.4M0.17 -1.4V1.2"/><path d="M-0.42 -0.3L0.42 -0.6V-0.32L-0.42 -0.02ZM-0.42 0.42L0.42 0.12V0.4L-0.42 0.7Z"/>',
  "0": '<path class="s-thin" d="M-0.2 -1.4V0.52M0.2 -0.52V1.4"/><path d="M-0.2 -0.48L0.2 -0.62V-0.36L-0.2 -0.22ZM-0.2 0.36L0.2 0.22V0.48L-0.2 0.62Z"/>',
  "-1": FLAT,
  "2": '<path class="s-bowl" d="M-0.3 -0.3L0.3 0.3M-0.3 0.3L0.3 -0.3"/>',
  "-2": '<g transform="translate(-0.3 0)">' + FLAT + '</g><g transform="translate(0.35 0)">' + FLAT + "</g>",
};
function drawStaff(V) {
  const S = V.staff;
  if (!S) { put("l-staff", ""); return; }
  const g = G.g, x1 = G.w - PAD, yOf = (pos) => G.yt + 4 * g - (pos * g) / 2, sx = PAD + 3.2 * g;
  const at = (x, y) => ' transform="translate(' + r1(x) + " " + r1(y) + ") scale(" + g + ')"';
  let h = '<rect x="' + PAD + '" y="' + G.sy + '" width="' + (G.w - 2 * PAD) + '" height="' + G.sh + '" rx="6" class="s-paper"/>';
  if (S.cursor !== null) { const n = S.notes[S.cursor]; h += '<rect x="' + r1(G.x0 + n.col * G.cw + 1) + '" y="' + (G.sy + 2) + '" width="' + r1(n.len * G.cw - 2) + '" height="' + (G.sh - 4) + '" rx="3" class="s-cur"/>'; }
  for (let i = 0; i < 5; i++) h += '<line x1="' + (PAD + 4) + '" x2="' + (x1 - 4) + '" y1="' + (G.yt + i * g) + '" y2="' + (G.yt + i * g) + '" class="s-line"/>';
  h += "<g" + at(PAD + 1.7 * g, yOf(2)) + ' class="s-clef"><path d="' + CLEF + '"/></g>';
  if (S.sig === null) h += '<rect x="' + r1(sx) + '" y="' + r1(G.yt - 0.6 * g) + '" width="' + r1(4 * g) + '" height="' + r1(5.2 * g) + '" rx="3" class="s-box s-sigbox"/>' + tx(sx + 2 * g, G.yt + 2 * g, "s-boxt", "middle", "조표");
  else sigPos(S.sig).forEach((x, i) => { h += "<g" + at(sx + (i + 0.5) * 0.8 * g, yOf(x.pos)) + ' class="s-ink s-sig">' + GLYPH[x.a] + "</g>"; });
  S.notes.forEach((n) => {
    const x = G.x0 + (n.col + 0.5) * G.cw, y = yOf(n.pos), upStem = n.pos < 4;                                              // 가운뎃줄부터는 기둥을 아래로
    n.led.forEach((p) => { h += '<line x1="' + r1(x - 0.95 * g) + '" x2="' + r1(x + 0.95 * g) + '" y1="' + yOf(p) + '" y2="' + yOf(p) + '" class="s-led"/>'; });
    h += "<g" + at(x, y) + ' class="s-note' + (n.len > 1 ? " is-half" : "") + (n.mark ? " is-mark" : "") + '"><line x1="' + (upStem ? 0.56 : -0.56) + '" x2="' + (upStem ? 0.56 : -0.56) + '" y1="' + (upStem ? -0.15 : 0.15) + '" y2="' + (upStem ? -3.5 : 3.5) + '"/><ellipse rx="0.62" ry="0.43" transform="rotate(-20)"/></g>';
    if (n.sign === "box") h += '<rect x="' + r1(x - 2 * g) + '" y="' + r1(y - 0.7 * g) + '" width="' + r1(0.9 * g) + '" height="' + r1(1.4 * g) + '" rx="2" class="s-box s-acc"/>';
    else if (n.sign !== null) h += "<g" + at(x - 1.55 * g, y) + ' class="s-ink s-acc' + (n.mark ? " is-mark" : "") + '">' + GLYPH[n.sign] + "</g>";
    if (n.mark) h += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(0.95 * g) + '" class="s-ring"/>';
  });
  put("l-staff", h);
}
function drawStage(V, instant) {
  const H = G.rh * G.rows, x1 = G.x0 + G.gw, yOf = (m) => G.y0 + (V.hi - m) * G.rh, hy = G.y0 - HEAD / 2;
  let bg = '<rect x="' + G.x0 + '" y="' + G.y0 + '" width="' + r1(G.gw) + '" height="' + H + '" class="p-unlit"/>';
  for (let i = 0; i <= G.rows; i++) bg += '<line x1="' + G.x0 + '" x2="' + r1(x1) + '" y1="' + (G.y0 + i * G.rh) + '" y2="' + (G.y0 + i * G.rh) + '" class="p-hair"/>';
  put("l-bg", bg);
  [0, 1].forEach((j) => {
    const fr = V.frames[j];
    let h = "";
    if (fr) {
      const fx = G.x0 + fr.c0 * G.cw, fw = (fr.c1 - fr.c0) * G.cw;
      for (let m = V.lo - 12; m <= V.hi + 12; m++) {
        const d = degOfPc(fr.k, m);
        if (d < 0) continue;
        h += '<rect x="' + r1(fx) + '" y="' + (yOf(m) + 1) + '" width="' + r1(fw) + '" height="' + (G.rh - 1) + '" class="p-lit' + (d === 0 ? " is-tonic" : "") + '"/>';
        if (d === 0) h += '<rect x="' + r1(fr.edge === "L" ? fx : fx + fw - 4) + '" y="' + (yOf(m) + 1) + '" width="4" height="' + (G.rh - 1) + '" class="p-ton"/>';
      }
    }
    put("l-fr" + j, h);
    slide("l-fr" + j, fr ? fr.shift : 0, instant);
  });
  let gut = "";
  V.gutL.forEach((g) => { const y = yOf(g.m) + G.rh / 2; gut += tx(G.x0 - 20, y, "p-name", "end", g.name) + (g.num ? tx(G.x0 - 7, y, "p-num" + (g.tonic ? " is-tonic" : ""), "end", g.num) : ""); });
  V.gutR.forEach((g) => { const y = yOf(g.m) + G.rh / 2; gut += (g.num ? tx(x1 + 7, y, "p-num" + (g.tonic ? " is-tonic" : ""), "start", g.num) : "") + tx(x1 + 20, y, "p-name", "start", g.name); });
  put("l-gut", gut);
  let deco = "";
  if (V.head) deco += tx(G.x0 + G.gw / 2, hy, "p-head", "middle", V.head);
  if (V.headL) deco += tx(G.x0 + (V.divider * G.cw) / 2, hy, "p-head", "middle", V.headL);
  if (V.headR) deco += tx(G.x0 + ((V.divider + V.cols) * G.cw) / 2, hy, "p-head", "middle", V.headR);
  if (V.band) { const y = yOf(V.band[1]), bh = (V.band[1] - V.band[0] + 1) * G.rh; deco += '<rect x="' + (G.x0 + 1) + '" y="' + y + '" width="' + r1(G.gw - 2) + '" height="' + bh + '" class="p-band"/>' + tx(x1 + 8, y + bh / 2, "p-side", "start", "음역"); }
  if (V.pegs) { V.pegs.forEach((m) => { deco += '<rect x="' + r1(x1 + 6) + '" y="' + (yOf(m) + 3) + '" width="14" height="' + (G.rh - 5) + '" rx="2" class="p-peg"/>'; }); deco += tx(G.w - 4, hy, "p-side", "end", V.pegName); }
  if (V.divider !== null) { const x = r1(G.x0 + V.divider * G.cw); deco += '<line x1="' + x + '" x2="' + x + '" y1="' + (G.y0 - HEAD + 2) + '" y2="' + (G.y0 + H) + '" class="p-div"/>'; }
  put("l-deco", deco);
  let gh = "";
  V.ghosts.forEach((g) => { gh += '<rect x="' + r1(G.x0 + g.col * G.cw + 2.5) + '" y="' + (yOf(g.m) + 3) + '" width="' + r1(g.len * G.cw - 5) + '" height="' + (G.rh - 5) + '" rx="4" class="p-ghost"/>'; });
  put("l-ghost", gh);
  let bars = "";
  V.bars.forEach((b) => {
    const x = G.x0 + b.col * G.cw + 1.5, w = b.len * G.cw - 3, y = yOf(b.m) + 2;
    bars += '<g class="p-bar' + (b.mark ? " is-mark" : "") + (b.ring ? " is-ring" : "") + '"><rect x="' + r1(x) + '" y="' + y + '" width="' + r1(w) + '" height="' + (G.rh - 3) + '" rx="4"/>' + (b.label ? tx(x + w / 2, y + (G.rh - 3) / 2 + 0.5, "p-lab", "middle", b.label) : "") + "</g>";
  });
  put("l-bars", bars);
  slide("l-bars", V.barShift, instant);
  let over = "";
  if (V.cursor !== null) { const b = V.bars[V.cursor], x = G.x0 + b.col * G.cw, w = b.len * G.cw; over += '<rect x="' + r1(x + 1) + '" y="' + (G.y0 + 1) + '" width="' + r1(w - 2) + '" height="' + (H - 2) + '" rx="3" class="p-cur"/><rect x="' + r1(x + 1) + '" y="' + (G.y0 - 4) + '" width="' + r1(w - 2) + '" height="4" rx="2" class="p-curtip"/>'; }   // 고른 자리의 머리. 머리글 아래에 둔다
  put("l-over", over);
}

// Public strings use the same information mask as the visual stage.
function spoken(text) {
  return String(text).replace(/♯([1-7])/g, "올린 $1번").replace(/♭([1-7])/g, "내린 $1번")
    .replace(/♯/g, " 올림표").replace(/♭/g, " 내림표").replace(/♮/g, " 제자리표")
    .replace(/●/g, " 한 번에 ").replace(/◐/g, " 도움 받음 ").replace(/○/g, " 아직 ");
}
function productView(M, st) {
  const V = F.view(M, st, false);
  const item = currentItem();
  const index = ROOMS[App.room].jobs.findIndex((job) => job.id === M.id);
  if (!App.devModel && !item?.again && index >= 0 && index < 2 && App.save.settings.help &&
      st.phase === "play" && ["shift", "frame5", "frame1"].includes(M.steps[st.step].kind)) {
    const kind = M.steps[st.step].kind;
    V.bars = V.bars.map((bar, i) => {
      const pitch = bar.m + V.barShift;
      const outside = kind === "shift"
        ? (M.band && (pitch < M.band[0] || pitch > M.band[1])) || (M.inst && !onInst(M, pitch))
        : M.bars[i].seg === 1 && !inFrame(kind === "frame5" ? st.kd : M.k, pitch - (kind === "frame1" ? st.f : 0));
      return { ...bar, mark: bar.mark || !!outside };
    });
  }
  if (F.done(M, st)) V.main = App.devModel ? "검사 목록" :
    App.at === App.queue.length - 1 ? "방 마감" : "다음 곡";
  return V;
}
function render() {
  document.body.dataset.screen = App.screen;
  const active = ["room", "scene"].includes(App.screen) || (App.screen === "free" && App.free?.started);
  $("app").hidden = !active;
  $("screen-view").hidden = active;
  if (!active) {
    if (App.screen === "free") renderFreeSetup(); else renderScreens();
    return;
  }
  let M, V;
  if (App.screen === "scene") {
    const scene = Scenes.get(App.sceneId, App.sceneAt);
    M = scene.M; V = scene.V;
    V.main = App.sceneAt === 3 ? (App.sceneReplay ? "기록으로" : "마감 곡으로") : "다음";
    V.ops = { kind: "two", a: "앞 문장", b: "" };
  } else if (App.screen === "free") ({ M, V } = freeView());
  else { M = cur(); V = productView(M, App.st); }
  // Lay out the request before measuring the SVG so long instructions can grow.
  say("tag", V.tag); say("ask-t", V.card);
  const guest = $("lesson-guest"), prop = $("lesson-prop");
  const room = App.screen === "free" ? null : App.devModel ? Number(M.id.match(/^d([0-7])-/)?.[1] || App.room) :
    App.sceneReplay ? Number(App.sceneId.slice(1)) - 1 : App.room;
  const guestId = room === null ? "" : "guest_" + String(room).padStart(2, "0");
  guest.hidden = !guestId;
  if (guestId && guest.dataset.model !== guestId) {
    guest.dataset.model = guestId;
    guest.innerHTML = Art.image(guestId, "km-lesson-guest");
    guest.setAttribute("aria-label", Art.label(guestId) + " 입체로 보기");
  }
  const propId = M.inst ? (M.inst.name === "핸드벨" ? "inst_handbells" : "inst_kalimba") :
    M.staff ? "prop_scorestand" : "prop_remote";
  if (prop.dataset.model !== propId) {
    prop.dataset.model = propId;
    prop.innerHTML = Art.image(propId, "km-lesson-prop");
    prop.setAttribute("aria-label", Art.label(propId) + " 입체로 보기");
  }
  prop.hidden = false;
  const box = $("stage-wrap").getBoundingClientRect();
  if (Math.floor(box.width) !== G.w || Math.floor(box.height) !== G.h || M.cols !== G.cols ||
      M.rows !== G.rows || M.staff !== G.staff || G.free !== (App.screen === "free") || G.freeBack !== !!App.free?.back) {
    measure(M); G.free = App.screen === "free"; G.freeBack = !!App.free?.back;
  }
  const scene = App.screen + ":" + M.id + ":" + (App.screen === "scene" ? App.sceneId : App.st?.step) + ":" + G.w + "x" + G.h;
  drawStaff(V); drawStage(V, seen.scene !== scene); seen.scene = scene;
  if (App.screen === "room") {
    say("hud-prog", App.devModel ? "미리보기" : (ROOMS[App.room].jobs.findIndex((j) => j.id === M.id) + 1) + "/" + ROOMS[App.room].jobs.length);
    say("hud-rec", App.devModel ? "" : ROOMS[App.room].jobs.map((j) => App.marks[j.id] || "○").join(""));
  } else {
    say("hud-prog", App.screen === "scene" ? "발견 " + (App.sceneAt + 1) + "/4" : "자유 화면");
    say("hud-rec", "");
  }
  $("hud-rec").setAttribute("aria-label", spoken($("hud-rec").textContent));
  say("hud-test", App.screen === "free" ? "선택" : App.sceneReplay ? "기록" : "나가기");
  say("snd", App.sound !== "on" ? "소리 켜기" : App.muted ? "소리 꺼짐" : "소리 켜짐");
  say("msg", V.msg); say("main", V.main);
  const two = V.ops.kind === "two";
  ["op-a", "op-b"].forEach((id, i) => {
    $(id).hidden = !two || (App.screen === "scene" && i === 1);
    if (two) { say(id, i ? V.ops.b : V.ops.a); $(id).setAttribute("aria-label", spoken(i ? V.ops.b : V.ops.a)); }
  });
  $("op-a").disabled = App.screen === "scene" && App.sceneAt === 0;
  [0, 1, 2].forEach((i) => {
    const button = $("opt-" + i), option = two ? null : V.ops.opts[i];
    button.hidden = !option;
    if (option) {
      say("opt-" + i, option.label); button.classList.toggle("is-on", option.on);
      button.setAttribute("aria-pressed", String(option.on)); button.setAttribute("aria-label", spoken(option.label));
    }
  });
  if (App.screen === "free" && App.free.back) {
    for (const [i, label] of ["♭ 한 걸음", "♯ 한 걸음"].entries()) {
      $("opt-" + i).hidden = false; say("opt-" + i, label); $("opt-" + i).setAttribute("aria-label", spoken(label));
    }
  }
  $("panel").hidden = true;
  // Relative rows are visible spatial evidence, including when names and roles are hidden.
  const rowDescription = (bars, shift, original) => bars.map((bar, i) => {
    const pitch = bar.m + shift;
    const frame = V.frames.find((f) => bar.col >= f.c0 && bar.col < f.c1);
    const brightness = frame ? (inFrame(frame.k, pitch - frame.shift) ? " 밝은 줄" : " 어두운 줄") : "";
    return (i + 1) + "번째 " + (bar.label ? bar.label + ", " : "") +
      "아래에서 " + (pitch - V.lo + 1) + "줄" + (original ? "" : brightness);
  }).join(". ");
  const description = [V.head || [V.headL, V.headR].join(" "),
    "한 줄은 반음이에요",
    V.ghosts.length ? "점선 원래 가락. " + rowDescription(V.ghosts, 0, true) : "",
    V.bars.length ? "지금 가락. " + rowDescription(V.bars, V.barShift, false) : "",
    V.msg].filter(Boolean).join(". ");
  say("stage-desc", spoken(description));
}
