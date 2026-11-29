// ═══ 3. SEEDS ═══ 씨앗에는 방식(ask), 조(key: 조표의 수), 으뜸음의 건반 번호(base), 번호로 적은 가락(mel), 조건만 적는다.
// ask: move 정한 칸만큼 옮기기 · fit 음역에 맞추기 · same 같은 가락 고르기 · inst 악기에 맞추기 · sig 조표 고르기 · fix 악보 수리 · acc 표 고르기 · told 가르기(조옮김 쪽) · turn 가까운 조로 조바꿈 · lift 후렴의 키 올림
// opts와 which는 보기의 차례다. 낱말과 정답은 엔진이 만든다. tip은 카드에 덧붙이는 한 줄, moved는 옮겨 놓은 채로 시작, do는 단계의 차례다
const SPIKE = { id: "sp", name: "격자 여섯 곡", jobs: [
  { id: "sp-1", ask: "move", key: 0, base: 60, mel: "1 1 5 5 6 6 5-", by: 2, tip: "names" },
  { id: "sp-2", ask: "fit", key: 0, base: 60, mel: "1 1 5 5 6 6 5-", band: [58, 67], opts: ["still", "ok", "dir"] },
  { id: "sp-3", ask: "same", key: 0, base: 60, mel: "1 2 3 1", by: 2, steps: 1, opts: ["rigid", "step"] },
  { id: "sp-4", ask: "inst", key: 2, base: 62, mel: "3 2 1 2 3 3 3-", inst: { key: 0, lo: 60 } },
  { id: "sp-5", ask: "turn", key: 0, base: 60, mel: "1 3 2 5", to: 1, base2: 67, mel2: "4 3 7, 1", num: { of: 5, opts: ["same", "other", "ok"] } },
  { id: "sp-6", ask: "lift", key: 0, base: 60, mel: "3 3 4 5", by: 1, which: ["move", "turn"] },
] };
const SPIKE2 = { id: "s2", name: "오선과 가르기", jobs: [
  { id: "sp-7", ask: "sig", key: 0, base: 60, mel: "3 2 1 2 3 3 3-", by: 2, tip: "staff", opts: ["still", "ok", "flip"] },
  { id: "sp-8", ask: "fix", key: 0, base: 60, mel: "1 2 3 1", by: 2, steps: 1, opts: ["flip", "still", "ok"] },
  { id: "sp-9", ask: "acc", key: 0, base: 60, mel: "5 #4 5", by: 5, moved: true },
  { id: "sp-10", ask: "told", key: 0, base: 60, mel: "1 1 5 5 6 6 5-", by: -2, which: ["turn", "move"] },
] };
// 방 여덟 개. 방 하나가 사다리의 한 단이다. 앞의 두 곡은 새 개념, 마지막 곡은 마감 곡이다
const TW = "1 1 5 5 6 6 5-", MA = "3 2 1 2 3 3 3-", OJ = "3 3 4 5 5 4 3 2", K3 = ["still", "ok", "dir"], S3 = ["still", "ok", "flip"], N3 = ["same", "other", "ok"];
const BELL = { key: 0, lo: 60, hi: 72, name: "핸드벨" }, KAL = { key: 0, lo: 60 };
const ROOMS = [
  { id: "d0", name: "0단 같은 노래", jobs: [
    { id: "d0-01", ask: "move", key: 0, base: 60, mel: TW, by: 2, tip: "names" },
    { id: "d0-02", ask: "same", key: 0, base: 60, mel: "1 2 3 1", by: 2, steps: 1, opts: ["rigid", "step"] },
    { id: "d0-03", ask: "move", key: 0, base: 60, mel: MA, by: -2 },
    { id: "d0-04", ask: "same", key: 0, base: 60, mel: "1 3 5 3", by: 2, steps: 1, opts: ["step", "rigid"] },
    { id: "d0-05", ask: "move", key: 1, base: 55, mel: TW, by: 2 },
    { id: "d0-06", ask: "same", key: -1, base: 65, mel: "3 2 1-", by: 2, steps: 1, opts: ["rigid", "step"] },
    { id: "d0-07", ask: "move", key: -1, base: 65, mel: "5 6 5 4 3 4 5-", by: -3 },
  ] },
  { id: "d1", name: "1단 키 맞춤", jobs: [
    { id: "d1-01", ask: "fit", key: 0, base: 60, mel: TW, band: [58, 67], opts: K3 },
    { id: "d1-02", ask: "fit", key: 0, base: 60, mel: "1 2 3 1", band: [63, 69], opts: K3 },
    { id: "d1-03", ask: "move", key: 0, base: 60, mel: OJ, by: 3, opts: ["dir", "ok", "still"] },
    { id: "d1-04", ask: "fit", key: -1, base: 65, mel: "5 3 3- 4 2 2-", band: [62, 67], opts: K3 },
    { id: "d1-05", ask: "fit", key: 1, base: 67, mel: MA, band: [60, 64], opts: ["ok", "dir", "still"] },
    { id: "d1-06", ask: "fit", key: 2, base: 62, mel: TW, band: [59, 68], opts: K3 },
    { id: "d1-07", ask: "fit", key: -3, base: 63, mel: "1 1 1 2 3- 2-", band: [58, 62], opts: ["dir", "still", "ok"] },
  ] },
  { id: "d2", name: "2단 악기 손님", jobs: [
    { id: "d2-01", ask: "inst", key: 2, base: 62, mel: MA, inst: KAL },
    { id: "d2-02", ask: "inst", key: -1, base: 65, mel: "1 2 3 4 5 5 5-", inst: KAL },
    { id: "d2-03", ask: "inst", key: -2, base: 58, mel: TW, inst: BELL },
    { id: "d2-04", ask: "inst", key: -3, base: 63, mel: "1 2 3 1", inst: KAL },
    { id: "d2-05", ask: "inst", key: 3, base: 57, mel: "3 2 1- 3 2 1-", inst: BELL },
    { id: "d2-06", ask: "inst", key: -4, base: 56, mel: "5 3 1 3", inst: KAL, opts: ["still", "dir", "ok"] },
    { id: "d2-07", ask: "inst", key: 4, base: 64, mel: OJ, inst: BELL },
  ] },
  { id: "d3", name: "3단 악보로 옮기기", jobs: [
    { id: "d3-01", ask: "sig", key: 0, base: 60, mel: MA, by: 2, tip: "staff", opts: S3 },
    { id: "d3-02", ask: "sig", key: 0, base: 60, mel: "1 2 3 4", by: 3, moved: true, opts: ["flip", "still", "ok"] },
    { id: "d3-03", ask: "fix", key: 0, base: 60, mel: "1 2 3 1", by: 2, steps: 1, opts: ["flip", "still", "ok"] },
    { id: "d3-04", ask: "sig", key: 1, base: 67, mel: "5 4 3 2 1-", by: -2, opts: ["still", "ok", "next"] },
    { id: "d3-05", ask: "fix", key: 2, base: 62, mel: "1 2 3 1", by: 2, steps: 1, opts: S3 },
    { id: "d3-06", ask: "sig", key: -1, base: 65, mel: "5 6 5 4 3 4 5-", by: 2, moved: true, opts: ["still", "ok", "next"] },
    { id: "d3-07", ask: "fix", key: -1, base: 65, mel: "5 4 3 2 1-", by: -2, steps: -1, opts: ["ok", "still", "flip"] },
    { id: "d3-08", ask: "sig", key: -3, base: 63, mel: "1 1 1 2 3- 2-", by: 2, opts: ["flip", "ok", "still"] },
  ] },
  { id: "d4", name: "4단 표의 번역", jobs: [
    { id: "d4-01", ask: "acc", key: 0, base: 60, mel: "5 #4 5", by: 5, moved: true },
    { id: "d4-02", ask: "acc", key: 0, base: 60, mel: "5 #4 5", by: 7, moved: true },
    { id: "d4-03", ask: "acc", key: 0, base: 60, mel: "6 b7 6", by: 2 },
    { id: "d4-04", ask: "acc", key: 1, base: 67, mel: "2 #1 2", by: -2, moved: true },
    { id: "d4-05", ask: "acc", key: -1, base: 65, mel: "6 b7 6", by: 2, moved: true },
    { id: "d4-06", ask: "acc", key: 2, base: 62, mel: "5 #4 5", by: 1 },
    { id: "d4-07", ask: "acc", key: -2, base: 70, mel: "5 #4 5", by: -3, moved: true },
  ] },
  { id: "d5", name: "5단 곡 안에서", jobs: [
    { id: "d5-01", ask: "told", key: 0, base: 60, mel: TW, by: -2, which: ["turn", "move"] },
    { id: "d5-02", ask: "turn", key: 0, base: 60, mel: "1 3 2 5", to: 1, base2: 67, mel2: "4 3 7, 1", do: "pick which", which: ["move", "turn"] },
    { id: "d5-03", ask: "turn", key: 0, base: 60, mel: "1 2 3 5", to: -1, base2: 65, mel2: "4 3 7, 1", do: "pick" },
    { id: "d5-04", ask: "told", key: -1, base: 65, mel: MA, by: 2, which: ["move", "turn"] },
    { id: "d5-05", ask: "turn", key: 1, base: 55, mel: "1 3 2 5", to: 2, base2: 62, mel2: "4 3 7, 1", do: "pick which", which: ["turn", "move"] },
    { id: "d5-06", ask: "turn", key: -1, base: 65, mel: "5 3 1 3", to: -2, base2: 70, mel2: "1 7, 4 3", do: "pick" },
    { id: "d5-07", ask: "told", key: 1, base: 67, mel: OJ, by: -5, which: ["turn", "move"] },
    { id: "d5-08", ask: "turn", key: -2, base: 58, mel: "1 3 2 5", to: -1, base2: 65, mel2: "4 3 7, 1", do: "pick which", which: ["move", "turn"] },
  ] },
  { id: "d6", name: "6단 가까운 조", jobs: [
    { id: "d6-01", ask: "turn", key: 0, base: 60, mel: "1 3 2 5", to: 1, base2: 67, mel2: "4 3 7, 1", num: { of: 5, opts: N3 } },
    { id: "d6-02", ask: "turn", key: 0, base: 60, mel: "1 2 3 5", to: -1, base2: 65, mel2: "4 3 7, 1", num: { of: 1, opts: ["ok", "same", "other"] } },
    { id: "d6-03", ask: "turn", key: 1, base: 55, mel: "1 3 2 5", to: 2, base2: 62, mel2: "4 3 7, 1", num: { of: 5, opts: ["other", "ok", "same"] } },
    { id: "d6-04", ask: "turn", key: -1, base: 65, mel: "5 3 1 3", to: -2, base2: 70, mel2: "1 7, 4 3", num: { of: 1, opts: N3 } },
    { id: "d6-05", ask: "turn", key: 2, base: 62, mel: "1 3 2 5", to: 3, base2: 57, mel2: "4 3 7, 1", num: { of: 5, opts: ["ok", "other", "same"] } },
    { id: "d6-06", ask: "turn", key: -2, base: 58, mel: "1 2 3 5", to: -3, base2: 63, mel2: "4 3 7, 1", num: { of: 1, opts: ["same", "ok", "other"] } },
    { id: "d6-07", ask: "turn", key: -3, base: 63, mel: "1 3 2 5", to: -2, base2: 58, mel2: "4 3 7, 1", num: { of: 5, opts: N3 } },
  ] },
  { id: "d7", name: "7단 후렴의 키 올림", jobs: [
    { id: "d7-01", ask: "lift", key: 0, base: 60, mel: "3 3 4 5", by: 1, which: ["move", "turn"] },
    { id: "d7-02", ask: "lift", key: 0, base: 60, mel: "1 1 5 5", by: 2, which: ["turn", "move"] },
    { id: "d7-03", ask: "lift", key: 1, base: 67, mel: "5, 1 3 2", by: 1, which: ["move", "turn"] },
    { id: "d7-04", ask: "told", key: -1, base: 65, mel: "1 2 3 1", by: 2, which: ["move", "turn"] },
    { id: "d7-05", ask: "lift", key: 2, base: 62, mel: "3 2 1-", by: 1, which: ["turn", "move"] },
    { id: "d7-06", ask: "lift", key: -2, base: 58, mel: "5 3 1 3", by: 2, which: ["move", "turn"] },
    { id: "d7-07", ask: "lift", key: -3, base: 63, mel: "1 1 5 5", by: 1, which: ["turn", "move"] },
  ] },
];
