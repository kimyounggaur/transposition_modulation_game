// ═══ 1. THEORY ═══ 순수 함수. 적는 이론 수치는 MAJOR_STEPS 하나뿐이다.
const MAJOR_STEPS = [2, 2, 1, 2, 2, 2, 1];
const NAT = MAJOR_STEPS.slice(0, 6).reduce((a, s) => a.concat(a[a.length - 1] + s), [0]);   // 글자의 자연음 반음값
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];                                           // 이름. 이론 표가 아니다
const ACC_TEXT = { "-2": "♭♭", "-1": "♭", "0": "", "1": "♯", "2": "♯♯" };
const mod = (n, m) => ((n % m) + m) % m;
const wrap = (d) => mod(d + 6, 12) - 6;                              // 반음 차를 −6..+5로
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ── 음: { L 글자 0..6, a 변화량, o 옥타브 }. 딴이름으로 바꾸지 않는다 ──
const N = (L, a, o) => ({ L, a, o });
const midiOf = (n) => 12 * (n.o + 1) + NAT[n.L] + n.a;
const dstep = (n) => 7 * n.o + n.L;                                  // 글자 자리
const natAt = (d) => N(mod(d, 7), 0, Math.floor(d / 7));             // 글자 자리의 자연음
const noteName = (n) => LETTERS[n.L] + ACC_TEXT[n.a];

// ── 조: k = 조표의 수(♯ +, ♭ −). 한 걸음(5도)에 글자는 넷, 반음은 일곱 옮겨 간다 ──
const tonicL = (k) => mod(4 * k, 7);
const tonicPc = (k) => mod(7 * k, 12);
const keyAlt = (k, L) => wrap(tonicPc(k) + NAT[mod(L - tonicL(k), 7)] - NAT[L]);   // 조 k에서 글자 L의 변화량
const scaleOf = (k) => NAT.map((st, i) => { const L = mod(tonicL(k) + i, 7); return { L, a: keyAlt(k, L), pc: mod(tonicPc(k) + st, 12) }; });
const keyName = (k) => noteName(scaleOf(k)[0]) + "장조";
const kOfPc = (pc) => mod(7 * pc + 5, 12) - 5;                       // 으뜸음의 건반에서 조를 고른다. 표가 적은 쪽(−5..+6)
const stepsOf = (s) => kOfPc(mod(s, 12));                            // s칸은 5도권에서 몇 걸음인가(−5..+6)
// 조표. 붙는 차례대로. 마지막 ♯은 이끎음(일곱째 음), 마지막 ♭은 넷째 음이다
const sigOf = (k) => Array.from({ length: Math.abs(k) }, (_, i) => (k > 0 ? { L: mod(tonicL(i + 1) + 6, 7), a: 1 } : { L: mod(tonicL(-(i + 1)) + 3, 7), a: -1 }));

// ── 틀: 건반 번호 m이 조 k의 몇째 음인가 ──
const degOfPc = (k, m) => NAT.indexOf(mod(m - tonicPc(k), 12));      // 0..6. 틀 밖이면 −1
const inFrame = (k, m) => degOfPc(k, m) >= 0;
const rowName = (k, m) => { const i = degOfPc(k, m); return i < 0 ? "" : noteName(scaleOf(k)[i]); };
const diffRows = (k1, k2) => { const A = scaleOf(k1), B = scaleOf(k2); return { gone: A.filter((x) => !B.some((y) => y.pc === x.pc)), came: B.filter((y) => !A.some((x) => x.pc === y.pc)) }; };
const fitFrames = (midis, ks) => ks.filter((k) => midis.every((m) => inFrame(k, m)));

// ── 역할: 번호(1~7)와 틀에서 벗어난 정도 ──
const roleOf = (k, n) => ({ num: mod(n.L - tonicL(k), 7) + 1, alt: n.a - keyAlt(k, n.L) });
const roleText = (r) => (r.alt > 0 ? "♯".repeat(r.alt) : "♭".repeat(-r.alt)) + r.num;
const signOf = (k, n) => (n.a === keyAlt(k, n.L) ? null : n.a);      // 악보에 적는 표. null은 표 없음, 0은 제자리표

// ── 가락 씨앗: "1 1 5 5 6 6 5-". 숫자는 번호, 앞의 # b는 올림·내림, 뒤의 ' , 는 옥타브, - 하나에 한 자리 더 길게 ──
function parseMel(text) {
  return text.trim().split(/\s+/).map((tok) => {
    const m = /^([#b]?)([1-7])([',]*)(-*)$/.exec(tok);
    if (!m) throw new Error("가락 씨앗을 읽을 수 없다: " + tok);
    const oct = [...m[3]].reduce((o, c) => o + (c === "'" ? 1 : -1), 0);
    return { num: +m[2], alt: m[1] === "#" ? 1 : m[1] === "b" ? -1 : 0, oct, len: 1 + m[4].length };
  });
}
// 으뜸음: 조 k의 으뜸음 가운데 건반 번호가 base인 것
const tonicAt = (k, base) => { const L = tonicL(k), a = keyAlt(k, L); return N(L, a, (base - NAT[L] - a) / 12 - 1); };
// 번호로 적은 음을 조 k에서 철자한다
const noteAt = (k, base, num, alt, oct) => { const n = natAt(dstep(tonicAt(k, base)) + (num - 1) + 7 * oct); n.a = keyAlt(k, n.L) + alt; return n; };
const spell = (k, base, toks) => toks.map((t) => noteAt(k, base, t.num, t.alt, t.oct));

// ── 조옮김: 글자 d개, 반음 s칸. 모든 음에 같은 값을 쓴다 ──
const shiftNote = (n, d, s) => { const x = natAt(dstep(n) + d); x.a = midiOf(n) + s - midiOf(x); return x; };
const refSemis = (d) => 12 * Math.floor(d / 7) + NAT[mod(d, 7)];     // 글자 d개의 기준 반음 수
function moveOf(k1, s) {                                             // 조 k1을 s칸 옮기면 어느 조가 되고 글자는 몇 개 옮겨 가는가
  const k2 = kOfPc(mod(tonicPc(k1) + s, 12));
  const d0 = mod(tonicL(k2) - tonicL(k1), 7);
  return { k2, d: d0 + 7 * Math.round((s - refSemis(d0)) / 12), s };
}
const moveNotes = (notes, k1, s) => { const mv = moveOf(k1, s); return { k2: mv.k2, d: mv.d, notes: notes.map((n) => shiftNote(n, mv.d, s)) }; };
// 틀 안에서 t줄 옮긴다(조표는 그대로). 조옮김이 아니다. 음마다 옮겨 가는 칸 수가 다르다
const stepIn = (k, n, t) => { const x = natAt(dstep(n) + t); x.a = keyAlt(k, x.L) + (n.a - keyAlt(k, n.L)); return x; };

// ── 오선(높은음자리표). 자리는 줄과 칸을 번갈아 센 수다. 0이 첫째 줄, 8이 다섯째 줄 ──
const STAFF_BASE = N(2, 0, 4);                                       // 첫째 줄의 음(E4). 음자리표가 정한다
const staffPos = (n) => dstep(n) - dstep(STAFF_BASE);
const ledgersOf = (pos) => { const out = []; for (let p = -2; p >= pos; p -= 2) out.push(p); for (let p = 10; p <= pos; p += 2) out.push(p); return out; };   // 덧줄의 자리
// 조표의 자리: ♯은 A4부터, ♭은 F4부터 위로 일곱 자리 안에 글자마다 하나. 외우는 표가 아니라 이 규칙으로 놓는다
const SIG_FROM = { "1": N(5, 0, 4), "-1": N(3, 0, 4) };
const sigPos = (k) => sigOf(k).map((x) => ({ L: x.L, a: x.a, pos: staffPos(SIG_FROM[x.a]) + mod(x.L - SIG_FROM[x.a].L, 7) }));
// 악보의 음표 { L 글자, o 옥타브, sign 붙인 표 }. sign이 null이면 조표를 따른다
const writeNote = (k, n) => ({ L: n.L, o: n.o, sign: signOf(k, n) });
const readNote = (k, x) => 12 * (x.o + 1) + NAT[x.L] + (x.sign === null ? keyAlt(k, x.L) : x.sign);
