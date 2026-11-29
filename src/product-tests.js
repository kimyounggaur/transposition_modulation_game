// Pure product checks. Opening the test screen never changes stored progress.
function runProductTests() {
  const tests = [];
  const check = (name, fn) => { try { tests.push({ name, ok: !!fn() }); } catch (_) { tests.push({ name, ok: false }); } };
  check("DS-01 여덟 방의 첫 차례와 발견", () => ROOMS.every((room, i) => {
    const q = Session.queue(i);
    return q.length === room.jobs.length && q.at(-1).id === "S" + (i + 1) &&
      q.slice(0, -1).every((item, j) => item.id === room.jobs[j].id && !item.again);
  }));
  check("DS-02 복습은 원래 순서로 한 번, 마감 곡은 마지막", () => ROOMS.every((room, i) => {
    const marks = Object.fromEntries(room.jobs.slice(0, -1).map((job) => [job.id, "◐"]));
    const q = Session.expand(Session.queue(i), marks, i);
    return q.filter((item) => item.again).length === room.jobs.length - 1 &&
      q.at(-1).id === room.jobs.at(-1).id && Session.expand(q, marks, i).length === q.length;
  }));
  check("DS-03 도장 경계 6/7과 7/8, 전곡 완료면 개방", () => ROOMS.every((room, i) => {
    const threshold = Math.ceil(room.jobs.length * 0.8);
    const marks = (n) => Object.fromEntries(room.jobs.map((job, j) => [job.id, j < n ? "●" : "◐"]));
    const low = Session.finish(Store.fresh(), i, marks(threshold - 1)).rooms[room.id];
    const high = Session.finish(Store.fresh(), i, marks(threshold)).rooms[room.id];
    return low.done && !low.stamp && high.done && high.stamp;
  }));
  check("DS-04 최고 기록과 도장은 낮은 재도전 뒤에도 유지", () => {
    const marks = (mark) => Object.fromEntries(ROOMS[0].jobs.map((job) => [job.id, mark]));
    const best = Session.finish(Store.fresh(), 0, marks("●"));
    const later = Session.finish(best, 0, marks("◐")).rooms.d0;
    return later.best === 7 && later.stamp && later.plays === 2;
  });
  check("BK-01 복수 답의 실제 조만 받음", () => {
    const M = RoomModels[1][1];
    return M.valid.every((s) => Session.cardsFor(M, { s }).join() === [0, moveOf(0, s).k2].join());
  });
  check("BK-02 마지막 방까지 만나게 되는 조 11개", () =>
    new Set(RoomModels.flat().flatMap((M) => (M.valid.length ? M.valid : [M.s0]).flatMap((s) => Session.cardsFor(M, { s })))).size === 11);
  check("BK-03 E장조·D♭장조 카드의 첫 곡", () => Session.firstJob(4) === "d1-02" && Session.firstJob(-5) === "d7-01");
  check("BK-04 까닭 9갈래와 미선택 제외", () => Session.families.length === 9 &&
    Session.family("acc.high") === "임시표" && Session.family("which.move") === "가르기" && Session.family("opt.none") === null);
  check("SN-01 발견 대본 32줄", () => Scenes.ids.length === 8 && Scenes.ids.every((id) => [0, 1, 2, 3].every((line) => {
    const scene = Scenes.get(id, line);
    return scene.text.length > 0 && scene.V.msg === scene.text && scene.V.bars.length > 0;
  })));
  check("SN-02 S2 조 이름 C→D♭→E♭", () =>
    [0, 1, 2].map((line) => Scenes.get("S2", line).V.head).join() === "C장조,D♭장조,E♭장조");
  check("SN-03 S4 수리 전 F, 뒤 F♯", () => {
    const before = Scenes.get("S4", 1).V, after = Scenes.get("S4", 2).V;
    return before.bars[2].m + before.barShift === 65 && after.bars[2].m + after.barShift === 66;
  });
  check("SN-04 S5의 표는 올림표·제자리표·제자리표", () =>
    [0, 1, 2].map((i) => Scenes.get("S5", i).V.staff.notes[1].sign).join() === "1,0,0");
  check("FS-01 자유 보기의 허용 조합은 창·오선 한도와 같음", () =>
    FreeMelodies.every((_, mel) => range(-5, 5).every((key) => [false, true].every((staff) => {
      const { M, valid } = makeFree({ mel, key, staff });
      return valid === (M.needRows <= M.rows && (!staff || M.bars.every((b) => inStaff(b.n))));
    }))));
  check("SV-01 새 기록의 버전과 기본 설정", () => {
    const a = Store.fresh(), b = Store.fresh();
    a.cards.push(1);
    return a.version === 1 && b.cards.length === 0 && a.resume === null && a.settings.help && a.settings.sound;
  });
  return tests;
}
