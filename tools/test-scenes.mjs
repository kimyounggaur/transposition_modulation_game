// SN — 문장, 시각 증거, 듣기가 같은 상태에서 왔는지 브라우저 없이 확인한다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const sources = ["theory", "flow", "seeds", "scenes"].map(name =>
  readFileSync(new URL(`../src/${name}.js`, import.meta.url), "utf8")
);
const { Scenes, F } = runInNewContext(sources.join("\n") + "\n;({ Scenes, F })");
const expected = [
  "이 가락을 번호로 읽으면 1 1 5 5 6 6 5예요.",
  "2칸 올렸어요. 줄 옆의 이름은 바뀌었는데 막대의 번호는 그대로예요.",
  "이번에는 2칸 내렸어요. 번호는 또 그대로예요.",
  "번호가 같으면 같은 노래예요. 이렇게 통째로 옮기는 일이 조옮김이에요.",
  "1번 줄의 이름이 C예요. 그래서 C장조예요.",
  "1칸 올리면 1번 줄의 이름이 D♭. D♭장조예요.",
  "3칸 올리면 E♭장조. 틀이 가락을 따라왔어요.",
  "노래방의 키가 조예요. 1번 줄의 음이 으뜸음이에요.",
  "D장조에서는 F♯이 칼림바에 없어요.",
  "2칸 내리면 모든 음이 칼림바에 있어요.",
  "3칸 올려도 돼요.",
  "5칸 올려도 돼요. 칠 수 있는 자리가 셋이에요.",
  "2칸 올리려고 음표를 한 줄씩 올렸어요.",
  "셋째 음은 1칸만 올라갔어요. E에서 F는 한 칸이니까요.",
  "조표를 ♯ 2개로 바꾸면 그 음이 F♯이 돼요. 이제 모든 음이 2칸 위예요.",
  "오선은 글자만 적어요. 반음은 조표가 맡아요.",
  "G장조에서 올린 4번은 C♯. 올림표예요.",
  "F장조에서는 4번 줄이 B♭이라서 올린 4번은 B. 제자리표예요.",
  "E♭장조에서는 4번 줄이 A♭. 올린 4번은 A. 또 제자리표예요.",
  "따라가는 것은 번호예요. 음표 하나에 붙이는 표가 임시표예요.",
  "C장조의 틀을 끝까지 깔았어요.",
  "일곱 번째 음 F♯은 틀 밖이에요.",
  "뒤쪽에 G장조의 틀을 깔면 모든 음이 밝은 줄에 놓여요.",
  "곡 안에서 틀이 바뀌는 일이 조바꿈이에요. 노래 전체를 옮기는 조옮김과 달라요.",
  "뒤쪽 틀을 한 걸음씩 옮겨 볼게요.",
  "♯ 쪽 한 걸음. 줄 하나만 바뀌었어요(F → F♯).",
  "한 걸음 더. 줄 하나가 또 바뀌었어요. 앞과는 두 줄이 달라요.",
  "한 걸음 떨어진 조가 가까운 조예요. G 음은 5번에서 1번이 됐어요.",
  "한 걸음 옮긴 틀은 줄 하나가 달라요.",
  "이번에는 후렴이 1칸 올라간 노래예요.",
  "틀을 1칸 밀었어요. 줄이 다섯 개나 달라요.",
  "높이로는 한 칸인데 틀로는 다섯 걸음이에요. 곡 안에서 조가 바뀌었으니 조바꿈이에요."
];
const at = (n, line) => Scenes.get("S" + n, line - 1);
const flat = iterable => Array.from(iterable);

assert.deepEqual(flat(Scenes.ids), ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8"]);
for (let i = 0; i < 32; i++) {
  const line = i % 4;
  const { M, st, V, text, title } = Scenes.get(Scenes.ids[Math.floor(i / 4)], line);
  assert.equal(text, expected[i]);
  assert.equal(V.tag, "발견");
  assert.equal(V.card, title);
  assert.equal(V.msg, text);
  assert.equal(V.main, line === 3 ? "마감 곡으로" : "다음");
  assert.equal(F.check(M).length, 0, M.id);
  const audible = flat(F.sched(M, st, "now")).map(event => event.m);
  const visible = flat(V.bars).map(bar => bar.m + V.barShift);
  assert.deepEqual(audible, visible, M.id + " 그림·소리 일치");
}
assert.deepEqual([1, 2, 3, 4].map(i => at(1, i).V.barShift), [0, 2, -2, 0]);
assert.deepEqual([1, 2, 3, 4].map(i => at(2, i).V.head), ["C장조", "D♭장조", "E♭장조", "E♭장조"]);
assert.deepEqual(flat(at(3, 1).V.bars).map(b => b.mark), [true, false, false, false, true, true, true]);
assert.deepEqual([2, 3, 4].map(i => at(3, i).st.s), [-2, 3, 5]);
assert.equal(at(4, 2).V.bars[2].label, "1칸");
assert.deepEqual([1, 2, 3, 4].map(i => at(4, i).V.bars[2].m), [65, 65, 66, 66]);
assert.equal(at(4, 3).V.staff.sig, 2);
assert.deepEqual([1, 2, 3].map(i => at(5, i).V.staff.notes[1].sign), [1, 0, 0]);
assert.equal(at(6, 1).V.divider, null);
assert.equal(at(6, 2).V.bars[6].label, "밖");
assert.equal(at(6, 3).V.divider, 4);
assert.equal(at(6, 3).V.bars[7].label, "1");
assert.deepEqual([1, 2, 3, 4].map(i => at(7, i).V.frames[1].k), [0, 1, 2, 1]);
assert.deepEqual(flat(at(7, 4).V.bars).slice(4).map(b => b.label), ["4", "3", "7", "1"]);
assert.deepEqual([2, 3, 4].map(i => at(8, i).V.frames[1].shift), [0, 1, 1]);
assert.equal(at(8, 3).V.bars[4].label, "");
assert.equal(at(8, 4).V.bars[4].label, "3");
assert.throws(() => Scenes.get("S9", 0));
assert.throws(() => Scenes.get("S1", 4));
console.log("SN 통과 · 8개 발견 장면, 32개 문장·모델·표시·소리 일치");
