// ═══ 2. FLOW ═══ 문제 모델과 흐름. DOM과 오디오를 만지지 않는다.
// 씨앗에는 재료만 있다. 답, 보기, 까닭, 문구, 창, 악보, 소리의 차례는 여기서 만든다.
const ROWS = 16;        // 창의 줄 수. 한 줄이 반음이다
const ROWS_S = 10;      // 오선 창을 함께 두는 방식의 줄 수
const MAXCOLS = 8;      // 320px 폭에서 가락이 차지할 수 있는 자리 수
const UNIT = 0.34;      // 한 자리의 길이(초)
const GAP = 0.4;        // 두 가락을 이어 들을 때의 사이(초)
const FR = 4;           // 틀을 옮길 수 있는 폭(걸음 또는 칸)
const KMAX = 5;         // 문제로 내는 조의 조표 수
const STAFF_LO = -2, STAFF_HI = 10;   // 오선 창에 그리는 자리(C4~A5). 덧줄은 위아래 하나씩
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const onInst = (M, m) => inFrame(M.inst.k, m) && m >= M.inst.lo && m <= M.inst.hi;
const backBars = (M) => M.bars.filter((b) => b.seg === 1);
const frontBars = (M) => M.bars.filter((b) => b.seg === 0);
const inStaff = (n) => staffPos(n) >= STAFF_LO && staffPos(n) <= STAFF_HI;
// 악보(조표를 뗀 음표)와 바라는 소리. 조표 k로 읽었을 때 바라는 줄에서 나지 않는 음의 차례를 돌려준다
const scoreOf = (M) => (M.ask === "fix" ? M.cand.step : moveNotes(M.bars.map((b) => b.n), M.k, M.by).notes).map((n) => ({ L: n.L, o: n.o, sign: null }));
const misread = (M, k) => scoreOf(M).map((x, i) => (readNote(k, x) === M.bars[i].m + M.by ? -1 : i)).filter((i) => i >= 0);
const sigKey = (M, c) => ({ ok: M.k2, still: M.k, flip: -M.k2, next: M.k2 + 1, prev: M.k2 - 1 }[c]);
const sigText = (k) => (k === 0 ? "표 없음" : (k > 0 ? "♯ " : "♭ ") + Math.abs(k) + "개");
const ACC = { sharp: 1, natural: 0, flat: -1 };
const ACC_WORD = { "1": "올림표", "0": "제자리표", "-1": "내림표" };
const ACC_MARK = { "1": "♯", "0": "♮", "-1": "♭" };

function buildModel(seed) {
  const toks = parseMel(seed.mel), ns = spell(seed.key, seed.base, toks);
  let col = 0;
  const mk = (ts, notes, seg) => ts.map((t, i) => { const b = { col, len: t.len, seg, n: notes[i], m: midiOf(notes[i]), num: t.num, alt: t.alt }; col += t.len; return b; });
  const M = { id: seed.id, ask: seed.ask, k: seed.key, k2: null, by: seed.by || 0, s0: 0, rows: ROWS, staff: false, tip: seed.tip || "", split: null, band: null, inst: null, cand: null, frameless: false, steps: [], proofAt: 0, valid: [], pickAt: -1, picks: [], lines: 0, accAt: -1, accWas: null, accSign: null };
  M.bars = mk(toks, ns, 0);
  const ms0 = M.bars.map((b) => b.m);
  let need = ms0.slice();
  const good = (goal, s) => {
    const ms = ms0.map((m) => m + s);
    if (goal === "by") return s === M.by;
    if (goal === "band") return ms.every((m) => m >= M.band[0] && m <= M.band[1]);
    return ms.every((m) => onInst(M, m));
  };
  const nearest = (goal) => range(0, 24).map((i) => (i % 2 ? -(i + 1) / 2 : i / 2)).find((s) => good(goal, s));   // 0, −1, 1, −2, 2 …
  const keyStep = seed.opts ? [{ kind: "choose", what: "key", opts: seed.opts }] : [];
  const moved = () => { M.s0 = M.by; need = need.concat(ms0.map((m) => m + M.by)); };                             // 옮겨 놓은 채로 시작한다
  let goal = null;
  if (seed.ask === "move") {
    goal = "by";
    M.steps = [{ kind: "shift", goal }].concat(keyStep);
  } else if (seed.ask === "fit") {
    goal = "band";
    M.band = seed.band.slice();
    need = need.concat(M.band);
    M.steps = [{ kind: "shift", goal }].concat(keyStep);
  } else if (seed.ask === "inst") {
    goal = "inst";
    M.inst = { k: seed.inst.key, lo: seed.inst.lo, hi: seed.inst.hi === undefined ? 127 : seed.inst.hi, name: seed.inst.name || "칼림바" };
    M.steps = [{ kind: "shift", goal }].concat(keyStep);
  } else if (seed.ask === "same") {
    M.frameless = true;
    M.cand = { rigid: moveNotes(ns, seed.key, seed.by).notes, step: ns.map((n) => stepIn(seed.key, n, seed.steps || 1)) };
    need = need.concat(M.cand.rigid.map(midiOf), M.cand.step.map(midiOf));
    M.steps = [{ kind: "choose", what: "same", opts: seed.opts }];
  } else if (seed.ask === "sig" || seed.ask === "acc") {
    const ch = { kind: "choose", what: seed.ask, opts: seed.opts || ["sharp", "natural", "flat"] };
    M.staff = true;
    M.rows = ROWS_S;
    M.k2 = moveOf(seed.key, seed.by).k2;
    if (seed.moved) { moved(); M.steps = [ch]; } else { goal = "by"; M.steps = [{ kind: "shift", goal }, ch]; }
    if (seed.ask === "acc") {
      M.accAt = M.bars.findIndex((b) => b.alt !== 0);
      if (M.accAt >= 0) { M.accWas = signOf(seed.key, ns[M.accAt]); M.accSign = signOf(M.k2, moveNotes(ns, seed.key, seed.by).notes[M.accAt]); }
    }
  } else if (seed.ask === "fix") {
    M.staff = true;
    M.rows = ROWS_S;
    M.k2 = moveOf(seed.key, seed.by).k2;
    M.lines = seed.steps || 1;
    M.cand = { rigid: moveNotes(ns, seed.key, seed.by).notes, step: ns.map((n) => stepIn(seed.key, n, M.lines)) };
    M.picks = range(0, M.bars.length - 1).filter((i) => midiOf(M.cand.step[i]) - ms0[i] !== M.by);
    need = need.concat(M.cand.rigid.map(midiOf), M.cand.step.map(midiOf));
    M.steps = [{ kind: "pick", what: "fix" }, { kind: "choose", what: "sig", opts: seed.opts }];
    M.proofAt = 1;
  } else if (seed.ask === "told") {
    M.k2 = moveOf(seed.key, seed.by).k2;
    moved();
    M.steps = [{ kind: "choose", what: "which", opts: seed.which }];
  } else if (seed.ask === "turn") {
    const t2 = parseMel(seed.mel2);
    M.split = col;
    M.k2 = seed.to;
    M.bars = M.bars.concat(mk(t2, spell(seed.to, seed.base2, t2), 1));
    M.kMin = Math.max(-5, M.k - FR);
    M.kMax = Math.min(6, M.k + FR);
    M.pickAt = M.bars.findIndex((b) => !inFrame(M.k, b.m));
    M.picks = [M.pickAt];
    M.steps = (seed.do || "pick frame num").split(" ").map((w) => (w === "pick" ? { kind: "pick", what: "out" } : w === "which" ? { kind: "choose", what: "which", opts: seed.which } : w === "frame" ? { kind: "frame5" } : { kind: "choose", what: "num", of: seed.num.of, opts: seed.num.opts }));
    M.proofAt = M.steps.length - 1;
    need = M.bars.map((b) => b.m);
  } else if (seed.ask === "lift") {
    const mv = moveNotes(ns, seed.key, seed.by);
    M.split = col;
    M.k2 = mv.k2;
    M.bars = M.bars.concat(mk(toks, mv.notes, 1));
    M.fMin = -FR;
    M.fMax = FR;
    M.steps = (seed.do || "which frame").split(" ").map((w) => (w === "which" ? { kind: "choose", what: "which", opts: seed.which } : { kind: "frame1" }));
    M.proofAt = M.steps.length - 1;
    need = M.bars.map((b) => b.m);
  } else throw new Error("모르는 방식: " + seed.ask);
  M.cols = col;
  if (goal) { const t = nearest(goal); if (t !== undefined) need = need.concat(ms0.map((m) => m + t)); }
  const a = Math.min(...need), b = Math.max(...need);
  M.needRows = b - a + 1;
  M.lo = a - Math.floor((M.rows - M.needRows) / 2);
  M.hi = M.lo + M.rows - 1;
  if (goal) {
    M.sMin = M.lo - Math.min(...ms0);
    M.sMax = M.hi - Math.max(...ms0);
    if (M.staff) {                                                    // 오선 창을 벗어나는 자리로는 옮기지 못한다
      const fits = (s) => moveNotes(ns, M.k, s).notes.every(inStaff);
      while (M.sMin < 0 && !fits(M.sMin)) M.sMin++;
      while (M.sMax > 0 && !fits(M.sMax)) M.sMax--;
    }
    M.valid = range(M.sMin, M.sMax).filter((s) => good(goal, s));
  }
  return M;
}

const F = {};
F.start = (M) => ({ step: 0, phase: "play", s: M.s0, kd: M.k, f: 0, c: null, o: null, tries: 0, cause: null, note: null, clean: true });
F.done = (M, st) => st.phase === "ok" && st.step === M.steps.length - 1;

// 보기. 씨앗에는 부호만 있고 낱말은 여기서 만든다
F.options = (M, st) => {
  const sp = M.steps[st.step];
  if (sp.kind !== "choose") return [];
  if (sp.what === "key") { const to = { ok: moveOf(M.k, st.s).k2, still: M.k, dir: moveOf(M.k, -st.s).k2 }; return sp.opts.map((c) => ({ code: c, label: keyName(to[c]), ok: c === "ok" })); }
  if (sp.what === "same") return sp.opts.map((c, i) => ({ code: c, label: "가나다"[i], ok: c === "rigid" }));
  if (sp.what === "which") { const right = M.ask === "told" ? "move" : "turn"; return sp.opts.map((c) => ({ code: c, label: c === "move" ? "조옮김" : "조바꿈", ok: c === right })); }
  if (sp.what === "sig") return sp.opts.map((c) => ({ code: c, k: sigKey(M, c), label: sigText(sigKey(M, c)), ok: c === "ok" }));
  if (sp.what === "acc") return sp.opts.map((c) => ({ code: c, a: ACC[c], label: ACC_MARK[ACC[c]] + " " + ACC_WORD[ACC[c]], ok: ACC[c] === M.accSign }));
  const q = F.asked(M, sp), to = { ok: q.now, same: q.was, other: q.other };
  return sp.opts.map((c) => ({ code: c, label: to[c] + "번", ok: c === "ok" }));
};
// 번호 다시 붙이기에서 묻는 음: 앞쪽에서 of번이던 음. other는 두 틀에 다 있는 다른 음의 새 번호
F.asked = (M, sp) => {
  const bar = frontBars(M).find((b) => b.num === sp.of && b.alt === 0), pc = mod(bar.m, 12), now = degOfPc(M.k2, pc) + 1;
  const rest = frontBars(M).map((b) => degOfPc(M.k2, b.m) + 1).filter((n) => n > 0 && n !== now && n !== sp.of);
  return { pc, name: rowName(M.k, bar.m), was: sp.of, now, other: rest[0] };
};

// 채점. 고르지 않은 채 확정하면 채점하지 않는다(none)
F.grade = (M, st) => {
  const sp = M.steps[st.step];
  if (sp.kind === "shift") {
    if (M.valid.includes(st.s)) return { ok: true };
    const ms = M.bars.map((b) => b.m + st.s);
    if (sp.goal === "by") return { ok: false, code: st.s === 0 ? "by.stay" : Math.sign(st.s) !== Math.sign(M.by) ? "by.dir" : "by.count" };
    if (sp.goal === "band") { const over = Math.max(...ms) - M.band[1]; return over > 0 ? { ok: false, code: "band.high", n: over } : { ok: false, code: "band.low", n: M.band[0] - Math.min(...ms) }; }
    return { ok: false, code: "inst.off", n: ms.filter((m) => !onInst(M, m)).length };
  }
  if (sp.kind === "frame5") {
    if (st.kd === M.k2) return { ok: true };
    if (st.kd === M.k) return { ok: false, code: "f.stay" };
    return { ok: false, code: "f.out", n: backBars(M).filter((b) => !inFrame(st.kd, b.m)).length };
  }
  if (sp.kind === "frame1") {
    if (st.f === M.by) return { ok: true };
    if (st.f === 0) return { ok: false, code: "f.stay" };
    const out = backBars(M).filter((b) => !inFrame(M.k, b.m - st.f)).length;
    return out ? { ok: false, code: "f.out", n: out } : { ok: false, code: "f.num" };
  }
  if (sp.kind === "pick") {
    if (st.c === null) return { none: true, code: "pick.none" };
    if (M.picks.includes(st.c)) return { ok: true };
    if (sp.what === "fix") return { ok: false, code: "fix.same" };
    return { ok: false, code: inFrame(M.k, M.bars[st.c].m) ? "pick.in" : "pick.later" };
  }
  if (st.o === null) return { none: true, code: "opt.none" };
  const op = F.options(M, st)[st.o];
  if (op.ok) return { ok: true };
  if (sp.what === "sig") return { ok: false, code: op.code === "still" ? "sig.still" : "sig.off", n: misread(M, op.k).length };
  if (sp.what === "acc") return op.a === M.accWas ? { ok: false, code: "acc.same" } : { ok: false, code: op.a > M.accSign ? "acc.high" : "acc.low", n: Math.abs(op.a - M.accSign) };
  return { ok: false, code: sp.what + "." + op.code };
};
// 바른 답(2차 교정에 쓴다). 답이 여럿이면 지금 자리에서 가장 가까운 것
F.answer = (M, st) => {
  const sp = M.steps[st.step];
  if (sp.kind === "shift") return { s: M.valid.slice().sort((a, b) => Math.abs(a - st.s) - Math.abs(b - st.s) || Math.abs(a) - Math.abs(b))[0] };
  if (sp.kind === "frame5") return { kd: M.k2 };
  if (sp.kind === "frame1") return { f: M.by };
  if (sp.kind === "pick") return { c: st.c === null ? M.picks[0] : M.picks.slice().sort((a, b) => Math.abs(a - st.c) - Math.abs(b - st.c) || a - b)[0] };
  return { o: F.options(M, st).findIndex((x) => x.ok) };
};
// 입력. 누르는 것은 확정이 아니다. 바뀔 값만 새 상태로 돌려준다
F.input = (M, st, inp) => {
  if (st.phase !== "play") return Object.assign({}, st, { note: st.phase === "fixed" ? "wait.fixed" : "wait.ok" });
  const sp = M.steps[st.step], base = Object.assign({}, st, { cause: null, note: null });
  const move = (key, v, min, max) => (v < min || v > max ? Object.assign(base, { note: "edge" }) : Object.assign(base, { [key]: v }));
  if (inp.t === "a" || inp.t === "b") {
    const d = inp.t === "a" ? -1 : 1;
    if (sp.kind === "shift") return move("s", st.s + d, M.sMin, M.sMax);
    if (sp.kind === "frame5") return move("kd", st.kd + d, M.kMin, M.kMax);
    if (sp.kind === "frame1") return move("f", st.f + d, M.fMin, M.fMax);
    if (sp.kind === "pick") return move("c", st.c === null ? (d > 0 ? 0 : M.bars.length - 1) : st.c + d, 0, M.bars.length - 1);
    return st;
  }
  if (inp.t === "opt" && sp.kind === "choose" && inp.i >= 0 && inp.i < sp.opts.length) return Object.assign(base, { o: inp.i });
  if (inp.t === "bar" && sp.kind === "pick" && inp.i >= 0 && inp.i < M.bars.length) return Object.assign(base, { c: inp.i });
  return st;
};
// 확정. 허용하는 전이: play → ok / play → play(까닭) → fixed → ok / ok → 다음 단계
F.confirm = (M, st) => {
  if (st.phase === "ok") {
    if (st.step + 1 < M.steps.length) return { st: Object.assign({}, st, { step: st.step + 1, phase: "play", c: null, o: null, tries: 0, cause: null, note: null }), ev: "step" };
    return { st, ev: "done" };
  }
  if (st.phase === "fixed") return { st: Object.assign({}, st, { phase: "ok", cause: null, note: null }), ev: "ok" };
  const g = F.grade(M, st);
  if (g.none) return { st: Object.assign({}, st, { note: g.code }), ev: null };
  if (g.ok) return { st: Object.assign({}, st, { phase: "ok", cause: null, note: null }), ev: "ok" };
  if (st.tries >= 1) return { st: Object.assign({}, st, F.answer(M, st), { phase: "fixed", tries: st.tries + 1, cause: null, note: null, clean: false }), ev: "fix" };
  return { st: Object.assign({}, st, { tries: 1, cause: g, note: null, clean: false }), ev: "no" };
};

// ── 문구 ──
const up = (s) => (s > 0 ? "위" : "아래");
const word = (s) => (s > 0 ? { v: "올려", i: "올라", t: "올리려고", p: "올린" } : { v: "내려", i: "내려", t: "내리려고", p: "내린" });
const TAG = { shift: "키 맞추기", frame5: "틀 맞추기", frame1: "틀 맞추기", pick: "자리 찾기", key: "조 읽기", same: "견주기", num: "번호 붙이기", which: "가르기", sig: "조표 고르기", acc: "표 고르기" };
const TIP = { "": "", names: " 줄 옆의 글자는 이름, 숫자는 번호예요.", staff: " 오선의 음표가 어떻게 움직이는지 보세요." };
const NOTE = {
  "edge": "화면의 끝이에요. 반대쪽으로 옮겨 보세요.",
  "pick.none": "먼저 막대를 눌러 음을 골라 주세요.",
  "opt.none": "먼저 보기를 하나 골라 주세요.",
  "wait.fixed": "바른 답으로 옮겨 두었어요. 확정을 눌러 주세요.",
  "wait.ok": "다음을 눌러 이어 가세요.",
};
const FIX = {
  shift: "바른 자리로 옮겨 두었어요. 확정을 눌러 주세요.",
  frame5: "뒤쪽 틀을 맞춰 두었어요. 확정을 눌러 주세요.",
  frame1: "뒤쪽 틀을 맞춰 두었어요. 확정을 눌러 주세요.",
  pick: "바른 음을 골라 두었어요. 확정을 눌러 주세요.",
  choose: "바른 보기를 골라 두었어요. 확정을 눌러 주세요.",
};
F.card = (M, st) => {
  const sp = M.steps[st.step], n = Math.abs(M.by), w = word(M.by);
  if (sp.kind === "shift") return sp.goal === "by" ? "키를 " + n + "칸 " + w.v + " 주세요." + TIP[M.tip] : sp.goal === "band" ? "가락이 손님 음역(점선 상자) 안에 다 들어오게 키를 맞춰 주세요." : M.inst.name + "에는 오른쪽에 표시한 음만 있어요. 칠 수 있게 옮겨 주세요.";
  if (sp.kind === "pick") return sp.what === "fix" ? n + "칸 " + w.t + " 음표만 " + Math.abs(M.lines) + "줄씩 " + w.p + " 악보예요. " + n + "칸이 아닌 음을 찾아 주세요." : "앞쪽 틀을 끝까지 깔았어요. 처음으로 틀 밖에 놓인 음을 찾아 주세요.";
  if (sp.kind === "frame5") return "뒤쪽 틀을 한 걸음씩 옮겨 뒤쪽 가락을 모두 밝은 줄에 놓아 주세요.";
  if (sp.kind === "frame1") return "뒤쪽 틀을 옮겨 뒤쪽 가락의 번호가 앞과 같아지게 해 주세요.";
  if (sp.what === "key") return "지금은 무슨 조일까요? 1번 줄의 이름을 읽어 보세요.";
  if (sp.what === "same") return "점선이 원래 가락이에요. 가와 나 가운데 같은 가락을 골라 주세요.";
  if (sp.what === "sig") return M.ask === "fix" ? "어떤 조표로 바꾸면 모든 음이 " + n + "칸 " + up(M.by) + "가 될까요?" : "옮긴 가락의 악보예요. 줄 옆의 이름을 보고 조표를 골라 주세요.";
  if (sp.what === "acc") { const b = M.bars[M.accAt]; return (b.alt > 0 ? "올린 " : "내린 ") + b.num + "번 음이에요. " + keyName(M.k) + "에서는 " + ACC_WORD[M.accWas] + "였어요. 새 조에서는 어떤 표일까요?"; }
  if (sp.what === "which") return M.ask === "told" ? "노래 전체를 " + n + "칸 " + w.v + " 불렀어요. 이런 일을 뭐라고 할까요?" : M.ask === "turn" ? "틀 밖의 음이 나왔어요. 곡 안에서 생긴 이런 일을 뭐라고 할까요?" : "후렴이 곡 안에서 " + n + "칸 " + w.i + "갔어요. 이런 일을 뭐라고 할까요?";
  const q = F.asked(M, sp);
  return q.name + " 음은 앞쪽에서 " + q.was + "번이었어요. 뒤쪽 틀에서는 몇 번일까요?";
};
F.msg = (M, st) => {
  const sp = M.steps[st.step], n = Math.abs(M.by), w = word(M.by);
  if (st.note) return NOTE[st.note];
  if (st.phase === "fixed") return FIX[sp.kind];
  if (st.phase === "ok") {
    if (sp.kind === "shift") return sp.goal === "by" ? "번호는 그대로, 이름만 바뀌었어요. 조옮김이에요." : sp.goal === "band" ? "음역에 다 들어왔어요. 번호는 그대로예요." : "모든 음이 " + M.inst.name + "에 있어요. 번호는 그대로예요.";
    if (sp.kind === "pick") { if (sp.what !== "fix") return "여기부터는 앞쪽 틀로 설명할 수 없어요."; const d = midiOf(M.cand.step[st.c]) - M.bars[st.c].m; return "이 음은 " + Math.abs(d) + "칸 " + w.i + "갔어요. " + n + "칸이 아니에요."; }
    if (sp.kind === "frame5") { const d = diffRows(M.k, M.k2); return d.came.length === 1 ? "줄 하나만 바뀌었어요(" + noteName(d.gone[0]) + " → " + noteName(d.came[0]) + "). 가까운 조예요." : "줄 " + d.came.length + "개가 바뀌었어요."; }
    if (sp.kind === "frame1") return "번호가 앞과 같아요. " + n + "칸 옮겼는데 줄은 " + diffRows(M.k, M.k2).came.length + "개가 달라요.";
    if (sp.what === "key") { const x = noteName(scaleOf(moveOf(M.k, st.s).k2)[0]); return "1번 줄의 이름이 " + x + ". 그래서 " + x + "장조예요."; }
    if (sp.what === "same") return "모든 음이 " + n + "칸씩 " + w.i + "갔어요. 간격이 그대로예요.";
    if (sp.what === "sig") return M.ask === "fix" ? "음표는 그대로 두고 조표만 바꿨어요. 모든 음이 " + n + "칸 " + up(M.by) + "예요." : M.k2 === 0 ? "줄 옆의 이름에 표가 없어요. 그래서 조표도 없어요." : "조표는 줄 옆의 이름에 붙은 표를 모은 거예요(" + sigOf(M.k2).map(noteName).join(" ") + ").";
    if (sp.what === "acc") { const b = M.bars[M.accAt]; return b.num + "번 줄의 이름은 " + noteName(scaleOf(M.k2)[b.num - 1]) + ". 거기서 1칸 " + up(b.alt) + "는 " + noteName(moveNotes([b.n], M.k, M.by).notes[0]) + ". 그래서 " + ACC_WORD[M.accSign] + "예요."; }
    if (sp.what === "which") return M.ask === "told" ? "노래 전체를 옮겼어요. 조옮김이에요." : "곡 안에서 조가 바뀌었어요. 조바꿈이에요.";
    const q = F.asked(M, sp);
    return "이름은 그대로 " + q.name + ", 번호는 " + q.was + "에서 " + q.now + ". 조바꿈이에요.";
  }
  if (st.cause) {
    const c = st.cause.code, k = st.cause.n, num = M.accAt >= 0 ? M.bars[M.accAt].num : 0;
    if (c === "by.stay") return "아직 원래 키예요. " + n + "칸 " + w.v + " 주세요.";
    if (c === "by.dir") return "방향이 반대예요. " + up(M.by) + "로 " + n + "칸이에요.";
    if (c === "by.count") return "지금은 " + Math.abs(st.s) + "칸 " + up(st.s) + "예요. " + n + "칸이면 돼요.";
    if (c === "band.high") return "가장 높은 음이 음역 위로 " + k + "칸 나갔어요.";
    if (c === "band.low") return "가장 낮은 음이 음역 아래로 " + k + "칸 나갔어요.";
    if (c === "inst.off") return M.inst.name + "에 없는 음이 " + k + "개 있어요.";
    if (c === "f.stay") return "뒤쪽 틀이 아직 앞과 같아요. 옮겨 보세요.";
    if (c === "f.out") return "뒤쪽에 틀 밖의 음이 " + k + "개 있어요.";
    if (c === "f.num") return "틀 안이지만 번호가 앞과 달라요.";
    if (c === "pick.in") return "그 음은 밝은 줄 위에 있어요. 틀 안이에요.";
    if (c === "pick.later") return "틀 밖이 맞아요. 그런데 처음은 아니에요.";
    if (c === "fix.same") return "그 음은 " + n + "칸 " + w.i + "갔어요. 그렇지 않은 음을 찾아 주세요.";
    if (c === "key.still") return "가락을 옮기면 틀도 함께 가요. 1번 줄을 보세요.";
    if (c === "key.dir") return "그쪽은 반대 방향이에요. 1번 줄을 보세요.";
    if (c === "same.step") return "그쪽은 음마다 옮겨 간 칸 수가 달라요.";
    if (c === "sig.still") return "조표가 그대로예요. 이대로 읽으면 음 " + k + "개가 다른 줄에서 나요.";
    if (c === "sig.off") return "이 조표로 읽으면 음 " + k + "개가 다른 줄에서 나요.";
    if (c === "acc.same") return "표의 모양은 따라가지 않아요. 새 조의 " + num + "번 줄 이름을 보세요.";
    if (c === "acc.high") return "그 표를 붙이면 " + k + "칸 높아요. " + num + "번 줄 이름을 보세요.";
    if (c === "acc.low") return "그 표를 붙이면 " + k + "칸 낮아요. " + num + "번 줄 이름을 보세요.";
    if (c === "num.same") return "틀이 바뀌면 번호도 바뀌어요. 뒤쪽 1번 줄부터 세요.";
    if (c === "num.other") return "그 번호는 다른 음의 새 번호예요. 다시 세어 보세요.";
    if (c === "which.move") return "조옮김은 곡 전체를 옮기는 일이에요. 여기는 곡 안이에요.";
    if (c === "which.turn") return "조바꿈은 곡 안에서 틀이 바뀌는 일이에요. 여기는 노래 전체예요.";
    return "";
  }
  if (sp.kind === "shift") return st.s === 0 ? "원래 키예요." : "원래 키에서 " + Math.abs(st.s) + "칸 " + up(st.s) + "예요.";
  if (sp.kind === "frame5") return st.kd === M.k ? "뒤쪽 틀이 앞과 같아요." : "뒤쪽 틀은 " + keyName(st.kd) + ". 앞과 다른 줄 " + diffRows(M.k, st.kd).came.length + "개.";
  if (sp.kind === "frame1") return st.f === 0 ? "뒤쪽 틀이 앞과 같아요." : "뒤쪽 틀은 앞에서 " + Math.abs(st.f) + "칸 " + up(st.f) + "예요.";
  if (sp.kind === "pick") return st.c === null ? "막대를 눌러 음을 골라 주세요." : st.c + 1 + "번째 음을 골랐어요.";
  if (st.o === null) return sp.what === "same" ? "가와 나를 눌러 점선과 견줘 보세요." : sp.what === "sig" ? "보기를 눌러 조표를 오선에 붙여 보세요." : sp.what === "acc" ? "보기를 눌러 표를 음표에 붙여 보세요." : "보기를 하나 골라 주세요.";
  const lab = F.options(M, st)[st.o].label;
  return sp.what === "same" ? lab + "를 보고 있어요. 점선이 원래 가락이에요." : "고른 보기: " + lab;
};

// ── 화면에 그릴 것. 판단 전에는 답이 되는 표시(막대의 번호, 틀 밖 표시, 조표)를 내지 않는다 ──
const staffNote = (b, n, sign, mark) => ({ col: b.col, len: b.len, pos: staffPos(n), led: ledgersOf(staffPos(n)), sign, mark });
F.view = (M, st, last) => {
  const sp = M.steps[st.step], ok = st.phase === "ok", done = F.done(M, st), code = st.cause ? st.cause.code : "";
  const rows = range(M.lo, M.hi), ghost = () => M.bars.map((b) => ({ col: b.col, len: b.len, m: b.m }));
  const gut = (k, nums) => rows.filter((m) => inFrame(k, m)).map((m) => ({ m, name: rowName(k, m), num: nums ? String(degOfPc(k, m) + 1) : "", tonic: degOfPc(k, m) === 0 }));
  const pk = sp.kind === "choose" && st.o !== null ? F.options(M, st)[st.o] : null;       // 고른 보기
  const off = code.slice(0, 4) === "sig." ? misread(M, pk.k) : code.slice(0, 4) === "acc." ? [M.accAt] : [];   // 까닭에 해당하는 음
  const V = { tag: M.ask === "fix" ? "악보 수리" : TAG[sp.kind === "choose" ? sp.what : sp.kind], card: F.card(M, st), msg: F.msg(M, st), cols: M.cols, rows: M.rows, lo: M.lo, hi: M.hi, frames: [], gutL: [], gutR: [], head: "", headL: "", headR: "", band: M.band, pegs: null, pegName: "", divider: M.split, cursor: null, ghosts: [], bars: [], barShift: 0, ops: null, staff: null };
  V.main = ok ? (st.step === M.steps.length - 1 ? (last ? "처음으로" : "다음 곡") : "다음") : "확정";
  if (sp.kind === "choose") V.ops = { kind: "opts", opts: F.options(M, st).map((o, i) => ({ label: o.label, on: st.o === i })) };
  else V.ops = { kind: "two", a: { shift: "키 내리기", frame5: "♭ 쪽 한 걸음", frame1: "틀 내리기", pick: "앞 음" }[sp.kind], b: { shift: "키 올리기", frame5: "♯ 쪽 한 걸음", frame1: "틀 올리기", pick: "뒤 음" }[sp.kind], dir: sp.kind === "pick" || sp.kind === "frame5" ? "h" : "v" };
  if (M.ask === "same") {
    const kr = moveOf(M.k, M.by).k2;
    V.ghosts = ghost();
    if (ok) { V.frames = [{ c0: 0, c1: M.cols, k: kr, shift: 0, edge: "L" }]; V.gutL = gut(kr, true); V.head = keyName(kr); }
    if (pk) V.bars = M.bars.map((b, i) => ({ col: b.col, len: b.len, m: midiOf(M.cand[pk.code][i]), label: ok ? roleText({ num: b.num, alt: b.alt }) : "", mark: false, ring: false }));
    return V;
  }
  if (M.ask === "fix") {
    // 음표만 옮긴 악보: 조표가 그대로라 틀도 그대로다. 끝나면 새 조표의 틀과 번호가 보인다
    const pick = sp.kind === "pick", kNow = done ? M.k2 : M.k, cand = done ? M.cand.rigid : M.cand.step, found = !pick || ok ? M.picks : [];
    V.frames = [{ c0: 0, c1: M.cols, k: kNow, shift: 0, edge: "L" }];
    V.gutL = gut(kNow, true);
    V.head = keyName(kNow);
    V.ghosts = ghost();
    V.cursor = pick ? st.c : null;
    V.bars = M.bars.map((b, i) => {
      const m = midiOf(cand[i]), hit = !done && found.includes(i);
      return { col: b.col, len: b.len, m, label: done ? String(b.num) : hit ? Math.abs(m - b.m) + "칸" : "", mark: hit || (!done && off.includes(i)), ring: false };
    });
    V.staff = { sig: done ? M.k2 : pk ? pk.k : M.k, cursor: V.cursor, notes: M.cand.step.map((n, i) => staffNote(M.bars[i], n, null, !done && (found.includes(i) || off.includes(i)))) };
    return V;
  }
  if (M.split === null) {
    const cur = moveOf(M.k, st.s).k2, ki = M.steps.findIndex((x) => x.what === "key"), known = ki < 0 || st.step > ki || (st.step === ki && ok);
    V.frames = [{ c0: 0, c1: M.cols, k: M.k, shift: st.s, edge: "L" }];
    V.gutL = gut(cur, true);
    V.head = known ? keyName(cur) : "□장조";
    V.barShift = st.s;
    if (st.s !== 0) V.ghosts = ghost();
    if (M.inst) { V.pegs = rows.filter((m) => onInst(M, m)); V.pegName = M.inst.name; }
    V.bars = M.bars.map((b, i) => {
      const m = b.m + st.s;
      const mark = (code === "band.high" && m > M.band[1]) || (code === "band.low" && m < M.band[0]) || (code === "inst.off" && !onInst(M, m)) || off.includes(i);
      return { col: b.col, len: b.len, m: b.m, label: roleText({ num: b.num, alt: b.alt }), mark, ring: false };
    });
    if (M.staff) {
      // 오선: 음표는 글자만큼 움직인다. 조표는 고르기 전에 빈 상자다. 표 고르기는 조표를 보이고 그 음의 표를 비운다
      const mv = moveNotes(M.bars.map((b) => b.n), M.k, st.s), isAcc = M.ask === "acc";
      const sign = (n, i) => (isAcc && i === M.accAt ? (sp.what === "acc" && pk ? pk.a : "box") : writeNote(mv.k2, n).sign);
      V.staff = { sig: isAcc ? mv.k2 : sp.what === "sig" && pk ? pk.k : null, cursor: null, notes: mv.notes.map((n, i) => staffNote(M.bars[i], n, sign(n, i), off.includes(i))) };
    }
    return V;
  }
  const front = (b) => ({ col: b.col, len: b.len, m: b.m, label: String(b.num), mark: false, ring: false });
  if (M.ask === "turn") {
    const iF = M.steps.findIndex((x) => x.kind === "frame5"), framed = iF >= 0 ? st.step >= iF : done, kd = iF >= 0 ? st.kd : M.k2;
    if (!framed) {
      // 자리 찾기와 가르기: 앞쪽 틀을 끝까지 깐다. 찾은 뒤에는 그 음에 "밖"
      const found = sp.kind !== "pick" || ok;
      V.frames = [{ c0: 0, c1: M.cols, k: M.k, shift: 0, edge: "L" }];
      V.gutL = gut(M.k, true);
      V.head = keyName(M.k) + "의 틀";
      V.divider = null;
      V.cursor = sp.kind === "pick" ? st.c : null;
      V.bars = M.bars.map((b, i) => ({ col: b.col, len: b.len, m: b.m, label: found && i === M.pickAt ? "밖" : "", mark: found && i === M.pickAt, ring: false }));
      return V;
    }
    const numsOn = done, q = sp.what === "num" ? F.asked(M, sp) : null;
    V.frames = [{ c0: 0, c1: M.split, k: M.k, shift: 0, edge: "L" }, { c0: M.split, c1: M.cols, k: kd, shift: 0, edge: "R" }];
    V.gutL = gut(M.k, true);
    V.gutR = gut(kd, numsOn);
    V.headL = "앞 · " + keyName(M.k);
    V.headR = "뒤 · " + keyName(kd);
    V.bars = M.bars.map((b) => {
      if (b.seg === 0) return Object.assign(front(b), { ring: !!q && mod(b.m, 12) === q.pc });
      const out = code === "f.out" && !inFrame(kd, b.m);
      return { col: b.col, len: b.len, m: b.m, label: out ? "밖" : numsOn ? String(degOfPc(M.k2, b.m) + 1) : "", mark: out, ring: !!q && mod(b.m, 12) === q.pc };
    });
    return V;
  }
  const asking = sp.what === "which", kf = moveOf(M.k, st.f).k2, numsOn = done && !asking;
  V.frames = [{ c0: 0, c1: M.split, k: M.k, shift: 0, edge: "L" }, { c0: M.split, c1: M.cols, k: M.k, shift: st.f, edge: "R" }];
  V.gutL = gut(M.k, true);
  V.gutR = asking ? [] : gut(kf, numsOn);
  V.headL = "앞 · " + keyName(M.k);
  V.headR = asking ? "뒤 · □장조" : "뒤 · " + keyName(kf);
  V.bars = M.bars.map((b) => {
    if (b.seg === 0) return front(b);
    const out = code === "f.out" && !inFrame(M.k, b.m - st.f);
    return { col: b.col, len: b.len, m: b.m, label: out ? "밖" : numsOn ? String(b.num) : "", mark: out, ring: false };
  });
  return V;
};

// ── 소리. pitches는 지금 화면의 막대가 내는 소리, sched의 proof는 맞힌 뒤의 증거 ──
F.pitches = (M, st) => {
  if (M.ask === "same") { const code = st.o === null ? null : F.options(M, st)[st.o].code; return (code ? M.cand[code] : M.bars.map((b) => b.n)).map(midiOf); }
  if (M.ask === "fix") return (F.done(M, st) ? M.cand.rigid : M.cand.step).map(midiOf);
  return M.bars.map((b) => b.m + (M.split === null ? st.s : 0));
};
F.sched = (M, st, mode) => {
  const seq = (bars, at, ms) => bars.map((b, i) => ({ t: at + b.col * UNIT, dur: b.len * UNIT * 0.92, m: ms[i] }));
  const orig = M.bars.map((b) => b.m), later = M.cols * UNIT + GAP;
  if (mode !== "proof") return seq(M.bars, 0, F.pitches(M, st));
  if (M.split !== null) return seq(M.bars, 0, orig);
  const after = M.cand ? M.cand.rigid.map(midiOf) : orig.map((m) => m + st.s);
  return seq(M.bars, 0, orig).concat(seq(M.bars, later, after));
};

// ── 출제 검사. 빈 배열이면 통과 ──
F.check = (M) => {
  const bad = [], st0 = F.start(M), lo = Math.min(...M.bars.map((b) => b.m)), hi = Math.max(...M.bars.map((b) => b.m));
  if (M.needRows > M.rows) bad.push("창 " + M.rows + "줄에 들어오지 않는다(" + M.needRows + "줄)");
  if (M.cols > MAXCOLS) bad.push("자리가 " + MAXCOLS + "개를 넘는다(" + M.cols + ")");
  if (M.bars.some((b) => Math.abs(b.n.a) > 2 || !Number.isInteger(b.n.o))) bad.push("철자할 수 없는 음이 있다");
  if (M.bars.some((b) => b.m < M.lo || b.m > M.hi)) bad.push("창 밖의 음이 있다");
  const keys = [M.k].concat(M.k2 === null ? [] : [M.k2], M.by && M.split === null ? [moveOf(M.k, M.by).k2] : [], M.valid.map((s) => moveOf(M.k, s).k2));
  if (keys.some((k) => Math.abs(k) > KMAX)) bad.push("조표가 " + KMAX + "개를 넘는 조가 답이다(" + keys.filter((k) => Math.abs(k) > KMAX).map(keyName).join(", ") + ")");
  if (M.staff) {
    const shown = M.ask === "fix" ? [M.cand.step] : (M.steps[0].kind === "shift" ? range(M.sMin, M.sMax) : [M.s0]).map((s) => moveNotes(M.bars.map((b) => b.n), M.k, s).notes);
    if (!shown.every((ns) => ns.every(inStaff))) bad.push("오선 창을 벗어나는 음이 있다");
    if (M.ask !== "acc" && M.bars.some((b) => b.alt !== 0)) bad.push("조표를 묻는 가락에 임시표가 있다");
  }
  if (M.ask === "fix") {
    if (moveOf(M.k, M.by).d !== M.lines) bad.push("음표를 옮긴 줄 수가 옮길 칸 수와 맞지 않는다");
    if (!M.picks.length || M.picks.length === M.bars.length) bad.push("정한 칸이 아닌 음이 없거나 전부다");
  }
  if (M.ask === "acc") {
    if (M.bars.filter((b) => b.alt !== 0).length !== 1) bad.push("임시표가 붙는 음이 하나가 아니다");
    else if (![1, 0, -1].includes(M.accSign) || ![1, 0, -1].includes(M.accWas)) bad.push("겹표가 붙는다");
  }
  if (M.s0 !== 0 && (lo + M.s0 < M.lo || hi + M.s0 > M.hi)) bad.push("옮긴 가락이 창 밖이다");
  if ((M.ask === "told" || M.staff) && M.by === 0) bad.push("옮긴 거리가 0이다");
  M.steps.forEach((sp, i) => {
    if (sp.kind === "shift") {
      if (!M.valid.length) bad.push("옮겨서 맞출 수 있는 자리가 없다");
      if (M.valid.includes(0)) bad.push("옮기지 않아도 이미 맞다");
      if (sp.goal === "band" && M.band[1] - M.band[0] < hi - lo) bad.push("음역이 가락보다 좁다");
    }
    if (sp.kind === "pick" && sp.what !== "fix" && (M.pickAt < 0 || M.bars[M.pickAt].seg !== 1)) bad.push("틀 밖의 첫 음이 뒤쪽에 없다");
    if (sp.kind === "frame5" && (M.k2 < M.kMin || M.k2 > M.kMax)) bad.push("새 틀이 옮길 수 있는 폭 밖이다");
    if (sp.kind === "frame1") {
      const same = range(M.fMin, M.fMax).filter((f) => backBars(M).every((b, j) => { const d = degOfPc(M.k, b.m - f); return d >= 0 && d + 1 === frontBars(M)[j].num; }));
      if (same.length !== 1 || same[0] !== M.by) bad.push("번호가 앞과 같아지는 틀이 하나가 아니다");
      if (M.by === 0) bad.push("옮긴 거리가 0이다");
    }
    if (sp.kind === "choose") {
      // 조 읽기의 보기는 옮긴 자리에 따라 달라지므로 받아들이는 자리마다 본다
      const all = (sp.what === "key" ? M.valid.map((s) => ({ s })) : [{}]).map((p) => F.options(M, Object.assign({}, st0, { step: i }, p))), ops = all[0] || [];
      if (!all.length || all.some((x) => x.filter((o) => o.ok).length !== 1)) bad.push("바른 보기가 하나가 아니다");
      all.filter((x) => new Set(x.map((o) => o.label)).size !== x.length || x.some((o) => /undefined|NaN/.test(o.label))).slice(0, 1).forEach((x) => bad.push("보기의 낱말이 겹치거나 비었다(" + x.map((o) => o.label).join(", ") + ")"));
      if (sp.what === "same" && M.cand.rigid.every((n, j) => midiOf(n) === midiOf(M.cand.step[j]))) bad.push("두 보기가 같은 가락이다");
      if (sp.what === "num") { const q = F.asked(M, sp); if (!(q.now > 0) || q.now === q.was) bad.push("묻는 음의 번호가 바뀌지 않는다"); }
      if (sp.what === "sig") {
        if (ops.some((o) => Math.abs(o.k) > 7)) bad.push("없는 조표가 보기에 있다");
        if (misread(M, M.k2).length) bad.push("바른 조표로 읽어도 가락이 다르다");
        ops.filter((o) => !o.ok && !misread(M, o.k).length).forEach((o) => bad.push("조표 '" + o.label + "'로 읽어도 가락이 같다"));
      }
    }
  });
  if (M.split !== null) {
    if (!frontBars(M).every((b) => inFrame(M.k, b.m))) bad.push("앞쪽 가락에 틀 밖의 음이 있다");
    if (M.k2 === M.k) bad.push("앞뒤의 틀이 같다");
    if (M.ask === "turn") {                                            // 틀을 맞추지 않는 곡도 끝에 새 틀을 보여 주므로 늘 본다
      const fit = fitFrames(backBars(M).map((b) => b.m), range(-5, 6));
      if (fit.length !== 1 || fit[0] !== M.k2) bad.push("뒤쪽 가락에 맞는 틀이 하나가 아니다(" + fit.map(keyName).join(", ") + ")");
    }
  }
  return bad;
};

// ── 장면 전수: 단계마다 손으로 만들 수 있는 모든 상태와 그 뒤의 확정 결과 ──
F.scenes = (M) => {
  const out = [];
  let st = F.start(M);
  M.steps.forEach((sp, i) => {
    const vars = sp.kind === "shift" ? range(M.sMin, M.sMax).map((s) => ({ s })) : sp.kind === "frame5" ? range(M.kMin, M.kMax).map((kd) => ({ kd })) : sp.kind === "frame1" ? range(M.fMin, M.fMax).map((f) => ({ f })) : sp.kind === "pick" ? [{ c: null }].concat(M.bars.map((_, c) => ({ c }))) : [{ o: null }].concat(sp.opts.map((_, o) => ({ o })));
    vars.forEach((p) => {
      const a = Object.assign({}, st, p);
      out.push(a);
      const r1 = F.confirm(M, a);
      out.push(r1.st);
      if (r1.ev === "no") { const r2 = F.confirm(M, r1.st); out.push(r2.st, F.input(M, r2.st, { t: "a" }), F.confirm(M, r2.st).st); }
      if (r1.ev === "ok") out.push(F.input(M, r1.st, { t: "b" }));
    });
    if (sp.kind !== "choose") {
      const key = { shift: "s", frame5: "kd", frame1: "f", pick: "c" }[sp.kind], lims = { shift: [M.sMin, M.sMax], frame5: [M.kMin, M.kMax], frame1: [M.fMin, M.fMax], pick: [0, M.bars.length - 1] }[sp.kind];
      out.push(F.input(M, Object.assign({}, st, { [key]: lims[0] }), { t: "a" }), F.input(M, Object.assign({}, st, { [key]: lims[1] }), { t: "b" }));
    }
    st = F.confirm(M, Object.assign({}, st, F.answer(M, st))).st;
    if (i + 1 < M.steps.length) st = F.confirm(M, st).st;
  });
  return out;
};
