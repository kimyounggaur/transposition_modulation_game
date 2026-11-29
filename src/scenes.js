// 발견 대본. 줄 번호는 0부터 센다. 여기서 만든 상태를 학습 기록에 반영하지 않는다.
const Scenes = (() => {
  const seeds = new Map(ROOMS.flatMap(room => room.jobs.map(seed => [seed.id, seed])));
  const models = new Map();
  const titles = ["같은 노래", "조의 이름", "칠 수 있는 자리", "음표와 조표", "올린 4번", "틀 밖의 음", "한 걸음", "한 칸과 한 걸음"];
  const ids = titles.map((_, i) => "S" + (i + 1));
  const countWords = ["영", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟"];
  const ordinalWords = ["첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째", "여덟째"];

  function model(id, edit) {
    if (!models.has(id)) {
      const source = seeds.get(edit ? edit.from : id);
      const seed = edit ? { ...source, ...edit.fields, id } : source;
      models.set(id, buildModel(seed));
    }
    return models.get(id);
  }

  function at(M, fields = {}) {
    return { ...F.start(M), ...fields };
  }

  // 채점 함수의 보기를 그대로 읽는다. 발견 장면은 확정 사건이나 점수를 발생시키지 않는다.
  function solved(M, step, extras = {}) {
    const st = at(M, { step, ...extras });
    return { ...st, ...F.answer(M, st), phase: "ok" };
  }

  const keyFromShift = (M, s) => moveOf(M.k, s).k2;

  function sameSong(i) {
    const M = model("d0-01");
    const s = [0, M.by, -M.by, 0][i];
    const st = at(M, { s });
    const lines = [
      `이 가락을 번호로 읽으면 ${M.bars.map(roleText).join(" ")}예요.`,
      `${Math.abs(s)}칸 올렸어요. 줄 옆의 이름은 바뀌었는데 막대의 번호는 그대로예요.`,
      `이번에는 ${Math.abs(s)}칸 내렸어요. 번호는 또 그대로예요.`,
      "번호가 같으면 같은 노래예요. 이렇게 통째로 옮기는 일이 조옮김이에요."
    ];
    return { M, st, text: lines[i] };
  }

  function tonic(i) {
    const M = model("scene-S2", { from: "d1-03", fields: { opts: undefined } });
    const s = [0, 1, M.by, M.by][i];
    const st = at(M, { s });
    const k = keyFromShift(M, s), name = noteName(scaleOf(k)[0]);
    const lines = [
      `1번 줄의 이름이 ${name}예요. 그래서 ${keyName(k)}예요.`,
      `${s}칸 올리면 1번 줄의 이름이 ${name}. ${keyName(k)}예요.`,
      `${s}칸 올리면 ${keyName(k)}. 틀이 가락을 따라왔어요.`,
      "노래방의 키가 조예요. 1번 줄의 음이 으뜸음이에요."
    ];
    return { M, st, text: lines[i] };
  }

  function instrument(i) {
    const M = model("d2-01");
    const s = [0, ...M.valid][i];
    const st = at(M, { s });
    if (i === 0) st.cause = F.grade(M, st);
    const missing = M.bars.find(bar => !onInst(M, bar.m));
    const count = ["영", "하나", "둘", "셋", "넷"][M.valid.length] || String(M.valid.length);
    const lines = [
      `${keyName(M.k)}에서는 ${noteName(missing.n)}이 ${M.inst.name}에 없어요.`,
      `${Math.abs(s)}칸 내리면 모든 음이 ${M.inst.name}에 있어요.`,
      `${s}칸 올려도 돼요.`,
      `${s}칸 올려도 돼요. 칠 수 있는 자리가 ${count}이에요.`
    ];
    return { M, st, text: lines[i] };
  }

  function signature(i) {
    const M = model("d3-03"), p = M.picks[0];
    const first = M.bars[p], stepped = M.cand.step[p], rigid = M.cand.rigid[p];
    const delta = Math.abs(midiOf(stepped) - first.m);
    const st = i === 0 ? at(M) : i === 1 ? solved(M, 0, { c: p }) : solved(M, 1);
    const ordinal = ordinalWords[p];
    const lines = [
      `${M.by}칸 올리려고 음표를 ${countWords[Math.abs(M.lines)]} 줄씩 올렸어요.`,
      `${ordinal} 음은 ${delta}칸만 올라갔어요. ${noteName(first.n)}에서 ${noteName(stepped)}는 ${countWords[delta]} 칸이니까요.`,
      `조표를 ${sigText(M.k2)}로 바꾸면 그 음이 ${noteName(rigid)}이 돼요. 이제 모든 음이 ${M.by}칸 위예요.`,
      "오선은 글자만 적어요. 반음은 조표가 맡아요."
    ];
    return { M, st, text: lines[i] };
  }

  function accidental(i) {
    const M = i === 0 ? model("d4-02") : i === 1 ? model("d4-01") :
      model("scene-S5", { from: "d4-01", fields: { by: 3 } });
    const st = solved(M, 0);
    const n = moveNotes(M.bars.map(bar => bar.n), M.k, st.s).notes[M.accAt];
    const role = roleOf(M.k2, n);
    const base = scaleOf(M.k2)[role.num - 1];
    const lines = [
      `${keyName(M.k2)}에서 올린 ${role.num}번은 ${noteName(n)}. ${ACC_WORD[M.accSign]}예요.`,
      `${keyName(M.k2)}에서는 ${role.num}번 줄이 ${noteName(base)}이라서 올린 ${role.num}번은 ${noteName(n)}. ${ACC_WORD[M.accSign]}예요.`,
      `${keyName(M.k2)}에서는 ${role.num}번 줄이 ${noteName(base)}. 올린 ${role.num}번은 ${noteName(n)}. 또 ${ACC_WORD[M.accSign]}예요.`,
      "따라가는 것은 번호예요. 음표 하나에 붙이는 표가 임시표예요."
    ];
    return { M, st, text: lines[i] };
  }

  function outside(i) {
    const M = model("d5-02");
    const st = i === 0 ? at(M) : solved(M, i === 1 ? 0 : 1);
    const lines = [
      `${keyName(M.k)}의 틀을 끝까지 깔았어요.`,
      `${countWords[M.pickAt + 1]} 번째 음 ${noteName(M.bars[M.pickAt].n)}은 틀 밖이에요.`,
      `뒤쪽에 ${keyName(M.k2)}의 틀을 깔면 모든 음이 밝은 줄에 놓여요.`,
      "곡 안에서 틀이 바뀌는 일이 조바꿈이에요. 노래 전체를 옮기는 조옮김과 달라요."
    ];
    return { M, st, text: lines[i] };
  }

  function fifth(i) {
    const M = model("d6-01"), dir = M.k2 - M.k;
    const kd = [M.k, M.k2, M.k2 + dir, M.k2][i];
    const st = i === 3 ? solved(M, 2, { kd }) : at(M, { step: 1, kd });
    const change = diffRows(M.k, M.k2);
    const q = F.asked(M, M.steps[2]);
    const lines = [
      "뒤쪽 틀을 한 걸음씩 옮겨 볼게요.",
      `${dir > 0 ? "♯" : "♭"} 쪽 한 걸음. 줄 하나만 바뀌었어요(${noteName(change.gone[0])} → ${noteName(change.came[0])}).`,
      `한 걸음 더. 줄 하나가 또 바뀌었어요. 앞과는 ${countWords[diffRows(M.k, kd).came.length]} 줄이 달라요.`,
      `한 걸음 떨어진 조가 가까운 조예요. ${q.name} 음은 ${q.was}번에서 ${q.now}번이 됐어요.`
    ];
    return { M, st, text: lines[i] };
  }

  function chorus(i) {
    const M = model(i === 0 ? "d6-01" : "d7-01");
    if (i === 0) {
      const count = diffRows(M.k, M.k2).came.length;
      return { M, st: at(M, { step: 1, kd: M.k2 }), text: `한 걸음 옮긴 틀은 줄 ${count === 1 ? "하나" : count}가 달라요.` };
    }
    const f = i === 1 ? 0 : M.by;
    const st = i === 3 ? solved(M, 1, { f }) : at(M, { step: 1, f });
    const different = diffRows(M.k, M.k2).came.length;
    const lines = [
      "",
      `이번에는 후렴이 ${M.by}칸 올라간 노래예요.`,
      `틀을 ${M.by}칸 밀었어요. 줄이 ${countWords[different]} 개나 달라요.`,
      `높이로는 ${countWords[M.by]} 칸인데 틀로는 ${countWords[Math.abs(stepsOf(M.by))]} 걸음이에요. 곡 안에서 조가 바뀌었으니 조바꿈이에요.`
    ];
    return { M, st, text: lines[i] };
  }

  const scripts = [sameSong, tonic, instrument, signature, accidental, outside, fifth, chorus];
  function get(id, line) {
    const index = ids.indexOf(id);
    if (index < 0 || !Number.isInteger(line) || line < 0 || line >= 4) {
      throw new RangeError("발견 장면이나 문장 번호를 확인해 주세요.");
    }
    const { M, st, text } = scripts[index](line);
    const V = F.view(M, st, false), title = titles[index];
    V.tag = "발견"; V.card = title; V.msg = text;
    V.main = line === 3 ? "마감 곡으로" : "다음";
    return { M, st, V, text, title };
  }
  return { ids, get };
})();
