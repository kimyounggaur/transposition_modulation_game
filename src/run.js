// Product navigation, inputs and the boundary between pure flow and side effects.
function persist(save) {
  const value = Store.write(save);
  setState({ save: value });
  if (!Store.available()) $("storage-notice").hidden = false;
}
function cloneSave() { return JSON.parse(JSON.stringify(App.save)); }
function checkpoint() {
  if (App.devModel || App.sceneReplay || !["room", "scene"].includes(App.screen)) return;
  const save = cloneSave();
  save.resume = { room: App.room, queue: App.queue, at: App.screen === "room" && App.st && F.done(cur(), App.st) && App.at + 1 < App.queue.length ? App.at + 1 : App.at, marks: App.marks,
    newCards: App.newCards, runCauses: App.runCauses };
  persist(save);
}
function writeRoute(hash) {
  if (location.hash === "#" + hash) return;
  history.pushState({ kmn: true }, "", "#" + hash);
}
function navigate(screen, hash = screen) {
  if (App.screen === "room" || (App.screen === "scene" && !App.sceneReplay)) checkpoint();
  Sound.stop();
  setState({ screen, confirmReset: false, devModel: null });
  writeRoute(hash);
  focusScreen();
}
function focusScreen() {
  const root = $("app").hidden ? $("screen-view") : $("app");
  const target = root.querySelector("h1,h2,[data-action],button");
  if (target) { if (!target.matches("button")) target.tabIndex = -1; target.focus({ preventScroll: true }); }
}
function startRoom(room, resume = null) {
  if (!Number.isInteger(room) || room < 0 || room > 7) return;
  if (room > 0 && !App.save.rooms["d" + (room - 1)]?.done) { navigate("map"); return; }
  Sound.stop();
  const queue = resume ? resume.queue : Session.queue(room);
  enterItem({ room, queue, at: resume?.at || 0, marks: resume?.marks || {},
    newCards: resume?.newCards || [], runCauses: resume?.runCauses || {}, devModel: null, sceneReplay: false });
  writeRoute("d" + room);
}
function enterItem(patch = {}) {
  Sound.stop();
  const queue = patch.queue || App.queue, at = patch.at ?? App.at, room = patch.room ?? App.room;
  const item = queue[at];
  if (item.kind === "scene") setState({ ...patch, screen: "scene", sceneId: item.id, sceneAt: 0 });
  else {
    const M = RoomModels[room].find((model) => model.id === item.id);
    setState({ ...patch, screen: "room", st: F.start(M) });
  }
  checkpoint();
  focusScreen();
}
function startHowto(from = "map") {
  setState({ returnScreen: from, howtoAt: 0 });
  navigate("howto");
}
function sing(cue, list, useTempo = true) {
  if (App.muted) return;
  // Slow mode changes slot duration while the gap between melodies stays 0.4s.
  const M = App.screen === "room" ? cur() : null;
  const slow = useTempo && App.save.settings.slow;
  const scaled = slow ? list.map((x) => {
    const start2 = M ? M.cols * UNIT + GAP : Infinity;
    const t = x.t >= start2
      ? M.cols * 0.5 + GAP + (x.t - start2) * 0.5 / UNIT
      : x.t * 0.5 / UNIT;
    return { ...x, t, dur: x.dur * 0.5 / UNIT };
  }) : list;
  Sound.run(cue, scaled);
}
function act(inp) {
  if (App.screen === "free") { freeInput(inp); return; }
  if (App.screen !== "room") return;
  const M = cur(), was = App.st, st = F.input(M, was, inp);
  if (st === was) return;
  setState({ st });
  if (st.note) return;
  const kind = M.steps[st.step].kind;
  if (kind === "shift" && st.s !== was.s) sing(null, [{ t: 0, dur: 0.2, m: F.pitches(M, st)[0] }], false);
  else if (kind === "pick" && st.c !== was.c) sing(null, [{ t: 0, dur: 0.25, m: F.pitches(M, st)[st.c] }], false);
  else if ((kind === "frame5" && st.kd !== was.kd) || (kind === "frame1" && st.f !== was.f)) sing("tick", []);
}
function confirm() {
  if (App.screen === "scene") { advanceScene(); return; }
  if (App.screen === "free") { setState({ free: { ...App.free, s: 0, kd: App.free.key } }); return; }
  if (App.screen !== "room") return;
  const M = cur(), before = App.st, grade = F.grade(M, before), r = F.confirm(M, before);
  if (r.ev === "done") {
    if (App.devModel) { navigate("test"); return; }
    if (App.at === App.queue.length - 1) { finishRoom(); return; }
    enterItem({ at: App.at + 1 }); return;
  }
  const patch = { st: r.st };
  if (r.ev === "no" || r.ev === "fix") {
    const family = Session.family(grade.code);
    if (family && !App.devModel) {
      const save = cloneSave();
      save.causes[family] = (save.causes[family] || 0) + 1;
      patch.save = save;
      patch.runCauses = { ...App.runCauses, [family]: (App.runCauses[family] || 0) + 1 };
    }
  }
  if (r.ev === "ok" && F.done(M, r.st) && !App.devModel) {
    if (!currentItem().again && !App.marks[M.id]) patch.marks = { ...App.marks, [M.id]: r.st.clean ? "●" : "◐" };
    const save = patch.save || cloneSave();
    const received = Session.cardsFor(M, r.st).filter((k) => !save.cards.includes(k));
    save.cards = [...new Set(save.cards.concat(received))];
    save.cardFirst = { ...save.cardFirst };
    for (const k of received) save.cardFirst[k] = M.id;
    patch.save = save;
    patch.newCards = [...new Set(App.newCards.concat(received))];
  }
  setState(patch);
  if (patch.save) persist(patch.save);
  // Completed jobs save the NEXT job checkpoint, preventing duplicate awards on reload.
  if (r.ev === "ok" && F.done(M, r.st) && !App.devModel && App.at < App.queue.length - 1) {
    const save = cloneSave();
    save.resume = { room: App.room, queue: App.queue, at: App.at + 1, marks: App.marks,
      newCards: App.newCards, runCauses: App.runCauses };
    persist(save);
  }
  if (r.ev === "ok") sing("ok", r.st.step === M.proofAt ? F.sched(M, r.st, "proof") : []);
  else if (r.ev === "no") sing("no", []);
  else if (r.ev === "fix") sing("fix", []);
}
function finishRoom() {
  const count = Object.values(App.marks).filter((mark) => mark === "●").length;
  const save = Session.finish(App.save, App.room, App.marks);
  const top = Object.entries(App.runCauses).sort((a, b) => b[1] - a[1])[0];
  const result = { count, stamp: count >= Math.ceil(ROOMS[App.room].jobs.length * 0.8),
    newCards: App.newCards, topCause: top ? top[0] : "" };
  persist(save);
  setState({ screen: "result", result });
  writeRoute("map");
  sing("ok", []);
  focusScreen();
}
function advanceScene() {
  if (App.sceneAt < 3) { setState({ sceneAt: App.sceneAt + 1 }); return; }
  if (App.sceneReplay) { navigate("book"); return; }
  const save = cloneSave();
  if (!save.scenes.includes(App.sceneId)) save.scenes.push(App.sceneId);
  const queue = Session.expand(App.queue, App.marks, App.room);
  persist(save);
  enterItem({ queue, at: App.at + 1 });
}
function listen() {
  if (App.screen === "scene") {
    const scene = Scenes.get(App.sceneId, App.sceneAt);
    sing(null, F.sched(scene.M, scene.st, "now"));
  } else if (App.screen === "free" && App.free?.started) {
    sing(null, freeSchedule());
  } else if (App.screen === "room") sing(null, F.sched(cur(), App.st, "now"));
}
function toggleSound() {
  const soundOn = App.sound !== "on" && !App.muted ? true : App.muted;
  if (!soundOn) Sound.stop();
  setState({ muted: !soundOn });
  const save = cloneSave(); save.settings.sound = soundOn; persist(save);
  if (soundOn) Sound.unlock();
}
function handleAction(action, el) {
  switch (action) {
    case "model-preview": Sound.stop(); ModelPreview.open(el.dataset.model, el); break;
    case "start": App.save.seen.howto ? navigate("map") : startHowto(); break;
    case "resume": if (App.save.resume) startRoom(App.save.resume.room, App.save.resume); break;
    case "map": navigate("map"); break;
    case "room": startRoom(Number(el.dataset.room)); break;
    case "book": navigate("book"); break;
    case "settings": navigate("settings"); break;
    case "free": setupFree(); break;
    case "howto": startHowto("settings"); break;
    case "prev-howto": setState({ howtoAt: Math.max(0, App.howtoAt - 1) }); break;
    case "next-howto":
      if (App.howtoAt < 2) setState({ howtoAt: App.howtoAt + 1 });
      else { const save = cloneSave(); save.seen.howto = true; persist(save); navigate(App.returnScreen); }
      break;
    case "scene-replay":
      if (!App.save.scenes.includes(el.dataset.id)) break;
      setState({ screen: "scene", sceneReplay: true, sceneId: el.dataset.id, sceneAt: 0 }); focusScreen(); break;
    case "scene-return": navigate("book"); break;
    case "reset-ask": setState({ confirmReset: true }); break;
    case "reset-cancel": setState({ confirmReset: false }); break;
    case "reset-confirm":
      Sound.stop(); Store.clear();
      setState({ save: Store.fresh(), muted: false, queue: [], marks: {}, screen: "title",
        confirmReset: false, result: null, sceneReplay: false }); focusScreen(); break;
    case "sound": toggleSound(); break;
    case "test": openTests(); break;
    case "free-start":
      setState({ free: { ...App.free, started: true } }); break;
    case "free-config": setState({ free: { ...App.free, started: false } }); break;
  }
}
function onKey(e) {
  if (ModelPreview.isOpen()) return;
  if (e.altKey || e.ctrlKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const onButton = e.target.tagName === "BUTTON";
  let used = true;
  if (App.screen === "scene") {
    if (e.key === "ArrowLeft") setState({ sceneAt: Math.max(0, App.sceneAt - 1) });
    else if (e.key === "ArrowRight" || (e.key === "Enter" && !onButton)) advanceScene();
    else if (/^l$/i.test(e.key)) listen(); else used = false;
  } else if (App.screen === "room" || (App.screen === "free" && App.free?.started)) {
    const kind = App.screen === "free" ? "free" : cur().steps[App.st.step].kind;
    if (e.key === "ArrowUp" && ["shift", "frame1", "free"].includes(kind)) act({ t: "b" });
    else if (e.key === "ArrowDown" && ["shift", "frame1", "free"].includes(kind)) act({ t: "a" });
    else if (e.key === "ArrowRight" && ["pick", "frame5", "free"].includes(kind)) act({ t: kind === "free" ? "frame+" : "b" });
    else if (e.key === "ArrowLeft" && ["pick", "frame5", "free"].includes(kind)) act({ t: kind === "free" ? "frame-" : "a" });
    else if (kind === "choose" && /^[1-3]$/.test(e.key)) act({ t: "opt", i: +e.key - 1 });
    else if (e.key === "Enter" && !onButton) confirm();
    else if (/^l$/i.test(e.key)) listen();
    else used = false;
  } else used = false;
  if (used) e.preventDefault();
}
function openTests() {
  Sound.stop();
  const tests = runTests().concat(typeof runProductTests === "function" ? runProductTests() : []);
  setState({ screen: "test", tests, devModel: null });
  writeRoute("test"); focusScreen();
}
function route() {
  const h = location.hash.slice(1);
  if (h === "test") { openTests(); return; }
  if (/^d[0-7]$/.test(h)) {
    const room = Number(h[1]);
    if (App.save.resume?.room === room) startRoom(room, App.save.resume); else startRoom(room);
    return;
  }
  if (new URLSearchParams(location.search).has("dev")) {
    const M = ALL.flat().find((m) => m.id === h);
    if (M) { Sound.stop(); setState({ devModel: M, screen: "room", st: F.start(M) }); return; }
  }
  if (["map", "book", "settings"].includes(h)) { setState({ screen: h }); return; }
  if (h === "free") { setupFree(); return; }
  setState({ screen: "title" });
}
function wire() {
  Sound.onState((sound) => { if (App.sound !== sound) setState({ sound }); });
  $("screen-view").addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (el && !el.disabled) handleAction(el.dataset.action, el);
  });
  $("screen-view").addEventListener("change", (e) => {
    if (e.target.dataset.setting) {
      const save = cloneSave(), key = e.target.dataset.setting;
      if (!["sound", "slow", "help"].includes(key)) return;
      save.settings[key] = e.target.checked;
      if (key === "sound") { setState({ muted: !e.target.checked }); if (!e.target.checked) Sound.stop(); else Sound.unlock(); }
      persist(save);
      const control = $("screen-view").querySelector('[data-setting="' + key + '"]');
      if (control) control.focus();
    } else if (e.target.dataset.free) changeFree(e.target.dataset.free, e.target.type === "checkbox" ? e.target.checked : e.target.value);
  });
  $("lesson-guest").addEventListener("click", () => { Sound.stop(); ModelPreview.open($("lesson-guest").dataset.model, $("lesson-guest")); });
  $("lesson-prop").addEventListener("click", () => { Sound.stop(); ModelPreview.open($("lesson-prop").dataset.model, $("lesson-prop")); });
  $("hud-test").addEventListener("click", () => {
    if (App.screen === "free") setState({ free: { ...App.free, started: false } });
    else if (App.sceneReplay) navigate("book");
    else navigate("map");
  });
  $("op-a").addEventListener("click", () => App.screen === "scene" ? setState({ sceneAt: Math.max(0, App.sceneAt - 1) }) : act({ t: "a" }));
  $("op-b").addEventListener("click", () => act({ t: "b" }));
  [0, 1, 2].forEach((i) => $("opt-" + i).addEventListener("click", () => act({ t: "opt", i })));
  $("main").addEventListener("click", confirm);
  $("listen").addEventListener("click", listen);
  $("snd").addEventListener("click", toggleSound);
  $("stage").addEventListener("pointerdown", (e) => {
    if (App.screen !== "room") return;
    const M = cur(); if (M.steps[App.st.step].kind !== "pick") return;
    const box = $("stage").getBoundingClientRect();
    const col = Math.max(0, Math.min(M.cols - 1, Math.floor((e.clientX - box.left - G.x0) / G.cw)));
    act({ t: "bar", i: M.bars.findIndex((b) => col >= b.col && col < b.col + b.len) });
  });
  ["click", "touchstart", "keydown"].forEach((event) => document.addEventListener(event, (e) => {
    if (ModelPreview.isOpen() || e.target.closest?.(".km-key-study summary, [data-action=\"model-preview\"]")) return;
    if (!App.muted) Sound.unlock();
  }, { passive: true }));
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", render);
  window.addEventListener("hashchange", () => { checkpoint(); route(); });
  window.addEventListener("popstate", () => {
    if (["room", "scene", "book", "free", "settings", "result", "howto"].includes(App.screen)) {
      checkpoint(); Sound.stop();
      setState({ screen: "map", devModel: null, confirmReset: false });
      history.replaceState({ kmn: true }, "", "#map"); focusScreen();
    } else route();
  });
  window.addEventListener("pagehide", checkpoint);
  document.addEventListener("visibilitychange", () => { if (document.hidden) Sound.stop(); });
  window.addEventListener("error", () => {
    if (App.screen === "room") say("msg", "문제가 생겼어요. 새로 고쳐 주세요.");
  });
}

const FreeMelodies = [...new Set([
  "1 1 5 5 6 6 5-", "3 2 1 2 3 3 3-", "3 3 4 5 5 4 3 2",
  "5 6 5 4 3 4 5-", "5 3 3- 4 2 2-", "3 2 1- 3 2 1-", "1 2 3 1",
  "1 3 5 3", "5 3 1 3", "1 3 2 5", "1 2 3 5", "4 3 7, 1", "1 7, 4 3",
  "5 4 3 2 1-", "1 2 3 4 5 5 5-", "1 1 1 2 3- 2-", "5 #4 5", "6 b7 6", "2 #1 2",
  ...ROOMS.flatMap((room) => room.jobs.flatMap((job) => [job.mel, job.mel2].filter(Boolean)))
])].map((mel) => [mel, parseMel(mel).map((t) =>
  roleText({ num: t.num, alt: t.alt }) + (t.oct < 0 ? "↓" : t.oct > 0 ? "↑" : "") + (t.len > 1 ? "—" : "")
).join(" ")]);
function setupFree() {
  navigate("free");
  setState({ free: { mel: 0, key: 0, staff: false, back: false, s: 0, kd: 0, started: false } });
}
function makeFree(config) {
  const melody = FreeMelodies[Number(config.mel)][0];
  const M = buildModel({ id: "free", ask: "move", key: config.key,
    base: 60 + tonicPc(config.key), mel: melody, by: 0 });
  M.staff = config.staff; M.rows = config.staff ? ROWS_S : ROWS;
  const pitches = M.bars.map((bar) => bar.m);
  M.needRows = Math.max(...pitches) - Math.min(...pitches) + 1;
  M.lo = Math.min(...pitches) - Math.floor((M.rows - M.needRows) / 2);
  M.hi = M.lo + M.rows - 1;
  const choices = range(-12, 12).filter((s) => {
    if (pitches.some((m) => m + s < M.lo || m + s > M.hi)) return false;
    return !config.staff || moveNotes(M.bars.map((b) => b.n), M.k, s).notes.every(inStaff);
  });
  M.sMin = Math.min(...choices); M.sMax = Math.max(...choices);
  return { M, valid: M.needRows <= M.rows && choices.includes(0), choices };
}
function changeFree(key, value) {
  const typed = key === "mel" || key === "key" ? Number(value) : value;
  const free = { ...App.free, [key]: typed, s: 0 };
  free.kd = free.key;
  setState({ free });
}
function renderFreeSetup() {
  if (!App.free) return;
  const f = App.free, check = makeFree(f);
  const options = range(-5, 5).map((k) => {
    const allowed = makeFree({ ...f, key: k }).valid;
    return '<option value="' + k + '"' + (k === f.key ? " selected" : "") + (!allowed ? " disabled" : "") + '>' + keyName(k) + (!allowed ? " · 창 밖" : "") + '</option>';
  }).join("");
  $("screen-view").innerHTML = '<div class="screen free-setup"><header class="screen-header"><button data-action="map">방 지도</button><h1>자유 화면</h1></header>' +
    '<p class="sub">가락과 틀을 바꿔 보세요.</p><div class="free-fields">' +
    '<label>가락<select data-free="mel">' + FreeMelodies.map((m, i) => '<option value="' + i + '"' + (i === Number(f.mel) ? " selected" : "") + '>' + m[1] + '</option>').join("") + '</select></label>' +
    '<label>처음 조<select data-free="key">' + options + '</select></label>' +
    '<label class="toggle"><input type="checkbox" data-free="staff"' + (f.staff ? " checked" : "") + '> 오선과 격자 함께 보기</label>' +
    '<label class="toggle"><input type="checkbox" data-free="back"' + (f.back ? " checked" : "") + '> 뒤쪽 틀 따로 바꾸기</label></div>' +
    (!check.valid ? '<p role="status">이 조합은 창에 들어오지 않아요. 다른 조나 보기를 골라 주세요.</p>' : '') +
    '<button class="primary" data-action="free-start"' + (!check.valid ? " disabled" : "") + '>시연하기</button></div>';
}
function freeView() {
  const f = App.free, { M } = makeFree(f), st = { ...F.start(M), s: f.s };
  const V = F.view(M, st, false), key = moveOf(f.key, f.s).k2;
  V.tag = "시연"; V.card = f.back ? "가락은 함께, 뒤쪽 틀은 따로 바꿔 보세요." : "키를 한 칸씩 옮겨 이름과 번호를 살펴보세요.";
  V.msg = "원래 키에서 " + Math.abs(f.s) + "칸 " + (f.s < 0 ? "아래" : "위") + "예요. " + keyName(key) + ".";
  V.main = "처음으로 되돌리기"; V.ops = { kind: "two", a: f.back ? "키 내리기" : "키 내리기", b: "키 올리기" };
  if (f.back) {
    const split = Math.floor(M.cols / 2);
    V.divider = split; V.head = ""; V.headL = "앞 · " + keyName(key); V.headR = "뒤 · " + keyName(f.kd);
    V.frames[0] = { ...V.frames[0], c1: split };
    V.frames.push({ c0: split, c1: M.cols, k: f.kd, shift: 0, edge: "R" });
    V.gutR = range(M.lo, M.hi).filter((m) => inFrame(f.kd, m)).map((m) => ({
      m, name: rowName(f.kd, m), num: String(degOfPc(f.kd, m) + 1), tonic: degOfPc(f.kd, m) === 0
    }));
    V.bars = V.bars.map((bar) => bar.col < split ? bar : {
      ...bar, label: inFrame(f.kd, bar.m + f.s) ? String(degOfPc(f.kd, bar.m + f.s) + 1) : "밖"
    });
  }
  if (M.staff) {
    const moved = moveNotes(M.bars.map((b) => b.n), M.k, f.s);
    V.staff = { sig: key, cursor: null, notes: moved.notes.map((note, i) => staffNote(M.bars[i], note, signOf(key, note), false)) };
  }
  return { M, V };
}
function freeInput(input) {
  if (!App.free?.started) return;
  const f = App.free, { choices } = makeFree(f);
  if (input.t === "a" || input.t === "b") {
    const delta = input.t === "a" ? -1 : 1;
    if (!choices.includes(f.s + delta)) { say("msg", "화면의 끝이에요. 반대쪽으로 옮겨 보세요."); return; }
    setState({ free: { ...f, s: f.s + delta, kd: moveOf(f.kd, delta).k2 } });
    sing(null, [{ t: 0, dur: 0.2, m: freeSchedule()[0].m }], false);
  } else if (f.back) {
    const delta = input.t === "frame-" || input.i === 0 ? -1 : 1;
    if (f.kd + delta < -5 || f.kd + delta > 6) return;
    setState({ free: { ...f, kd: f.kd + delta } }); sing("tick", []);
  }
}
function freeSchedule() {
  const { M } = makeFree(App.free);
  return F.sched(M, { ...F.start(M), s: App.free.s }, "now");
}
