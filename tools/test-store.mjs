import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { test } from "node:test";

const sources = await Promise.all(["theory", "flow", "seeds", "store"].map(async name =>
  readFile(new URL("../src/" + name + ".js", import.meta.url), "utf8")));
const compiled = new vm.Script(sources.join("\n") + "\n;({ Store, Session, ROOMS, buildModel, F })");
const primary = "kmn_save_v1", backup = "kmn_save_backup";
class FakeStorage {
  items = new Map();
  getItem(key) { return this.items.get(key) ?? null; }
  setItem(key, value) { this.items.set(key, String(value)); }
  removeItem(key) { this.items.delete(key); }
}
const run = storage => compiled.runInNewContext({ localStorage: storage });
const plain = value => JSON.parse(JSON.stringify(value));
const marks = (jobs, clean) => Object.fromEntries(jobs.map((job, i) => [job.id, i < clean ? "●" : "◐"]));
function setup() {
  const storage = new FakeStorage();
  return { storage, ...run(storage) };
}

test("SV: v1 왕복, 같은 인스턴스 분리, 이전 정상값만 백업, 삭제 범위", () => {
  const { storage, Store, Session } = setup();
  const first = Store.fresh();
  first.rooms.d0 = { best: 6, done: true, stamp: true, plays: 1 };
  first.cards = [-2, 0, 2];
  first.scenes = ["S1"];
  first.causes = { "조표": 1, "틀": 2 };
  first.seen.howto = true;
  first.resume = { room: 1, queue: Session.queue(1), at: 1, marks: { "d1-01": "◐" } };
  assert.equal(Store.write(first), first);
  const expected = plain(first);
  first.settings.slow = true;
  assert.deepEqual(plain(Store.load()), expected);
  const later = Store.load();
  later.resume.newCards = [3];
  later.resume.runCauses = { "거리": 2 };
  later.settings.sound = false;
  Store.write(later);
  assert.deepEqual(JSON.parse(storage.getItem(backup)), expected);
  assert.deepEqual(plain(run(storage).Store.load()), plain(later));
  storage.setItem("unrelated", "keep");
  Store.clear();
  assert.equal(storage.getItem(primary), null);
  assert.equal(storage.getItem(backup), null);
  assert.equal(storage.getItem("unrelated"), "keep");
  assert.deepEqual(plain(Store.load()), plain(Store.fresh()));
});

test("SV: 손상 값·잘못된 큐와 갈래를 백업으로 복구하고 백업도 손상이면 새 저장", () => {
  const { storage, Store, Session } = setup();
  const restored = Store.fresh();
  restored.cards = [4];
  const baseline = JSON.stringify(restored);
  storage.setItem(backup, baseline);
  for (const broken of ["{", "null", "[]", '{"version":1}', JSON.stringify({ ...restored, cards: [6] }),
    JSON.stringify({ ...restored, causes: { "pick.out": 1 } }),
    JSON.stringify({ ...restored, resume: { room: 1, queue: Session.queue(0), marks: {}, at: 0 } }),
    JSON.stringify({ ...restored, resume: { room: 0, queue: Session.queue(0), marks: {}, at: 99 } })]) {
    storage.setItem(primary, broken);
    assert.deepEqual(plain(Store.load()), plain(restored));
    Store.write(restored);
    assert.equal(storage.getItem(backup), baseline);
  }
  storage.setItem(primary, "{");
  storage.setItem(backup, "");
  assert.deepEqual(plain(Store.load()), plain(Store.fresh()));
});

test("SV: 알 수 없는 버전 원문 보존, 재로딩·최초 쓰기에서 백업 유지", () => {
  const { storage, Store } = setup();
  const future = '{"version":2, "extra":"original spacing"}';
  storage.setItem(primary, future);
  assert.deepEqual(plain(Store.load()), plain(Store.fresh()));
  assert.equal(storage.getItem(backup), future);
  assert.equal(storage.getItem(primary), null);
  const next = run(storage).Store;
  const save = next.load();
  next.write(save);
  assert.equal(storage.getItem(backup), future);
  assert.equal(JSON.parse(storage.getItem(primary)).version, 1);
});

test("SV: 저장 공간·읽기 제한이 있어도 메모리로 모든 방 마감", () => {
  for (const failOn of ["read", "write"]) {
    const storage = new FakeStorage();
    storage[failOn === "read" ? "getItem" : "setItem"] = () => { throw new Error("denied"); };
    const { Store, Session, ROOMS } = run(storage);
    let save = Store.load();
    for (let room = 0; room < ROOMS.length; room++) {
      save = Session.finish(save, room, marks(ROOMS[room].jobs, 0));
      Store.write(save);
      assert.deepEqual(plain(Store.load()), plain(save));
    }
    assert.equal(Store.available(), false);
    assert.ok(save.rooms.d7.done);
    assert.equal(save.rooms.d7.stamp, false);
  }
});

test("SV: 백업 뒤 새 값 쓰기가 실패하면 디스크 복구본과 새 인메모리 값이 모두 남는다", () => {
  const { storage, Store } = setup();
  const old = Store.fresh();
  old.cards = [0];
  Store.write(old);
  const next = plain(old);
  next.cards.push(1);
  const normalWrite = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === primary) throw new Error("full");
    normalWrite(key, value);
  };
  Store.write(next);
  assert.equal(Store.available(), false);
  assert.deepEqual(JSON.parse(storage.getItem(backup)), plain(old));
  assert.deepEqual(JSON.parse(storage.getItem(primary)), plain(old));
  assert.deepEqual(plain(Store.load()), next);
});

test("DS: 8개 방 모든 최초 ●/◐ 조합의 큐와 도장 경계", () => {
  const { Session, Store, ROOMS } = setup();
  let combinations = 0;
  ROOMS.forEach((room, i) => {
    const q = Session.queue(i);
    const jobs = room.jobs;
    const seen = { kind: "scene", id: "S" + (i + 1) };
    assert.equal(q.length, jobs.length);
    assert.deepEqual(plain(q.at(-1)), seen);
    for (let bits = 0; bits < 2 ** jobs.length; bits++) {
      const outcome = Object.fromEntries(jobs.map((job, j) => [job.id, bits & (1 << j) ? "●" : "◐"]));
      const expanded = Session.expand(q, outcome, i);
      const expectedRepeats = jobs.slice(0, -1).filter(job => outcome[job.id] === "◐").map(job => job.id);
      const repeats = expanded.filter(item => item.again).map(item => item.id);
      assert.deepEqual(plain(repeats), plain(expectedRepeats));
      assert.deepEqual(plain(expanded.at(-1)), { kind: "job", id: jobs.at(-1).id, again: false });
      assert.equal(Session.expand(expanded, outcome, i), expanded);
      assert.equal(q.length, jobs.length);
      const save = Store.fresh();
      save.resume = { room: i, queue: expanded, at: expanded.length - 1, marks: outcome };
      Store.write(save);
      assert.deepEqual(plain(Store.load().resume), plain(save.resume));
      const done = Session.finish(save, i, outcome);
      const score = Object.values(outcome).filter(mark => mark === "●").length;
      assert.deepEqual(plain(done.rooms[room.id]), { done: true, stamp: score >= Math.ceil(jobs.length * .8), best: score, plays: 1 });
      assert.equal(done.resume, null);
      assert.ok(save.resume);
      combinations++;
    }
  });
  assert.equal(combinations, 1280);
});

test("DS: 미완주 회차는 열리지 않으며 최고치와 기존 도장은 보존", () => {
  const { Store, Session, ROOMS } = setup();
  const save = Store.fresh();
  assert.equal(Session.finish(save, 0, {}), save);
  const stamped = Session.finish(save, 0, marks(ROOMS[0].jobs, 6));
  const lower = Session.finish(stamped, 0, marks(ROOMS[0].jobs, 1));
  assert.deepEqual(plain(lower.rooms.d0), { done: true, stamp: true, plays: 2, best: 6 });
});

test("BK: 조건에 맞춘 답 하나만, 11조의 가장 이른 등장, 오답의 9갈래", () => {
  const { Session, ROOMS, buildModel, F } = setup();
  const modelOf = id => buildModel(ROOMS.flatMap(room => room.jobs).find(seed => seed.id === id));
  const asked = modelOf("d1-02");
  const keys = [3, 4, 5].map(s => plain(Session.cardsFor(asked, { s })));
  assert.deepEqual(keys, [[0, -3], [0, 4], [0, -1]]);
  for (const [id, dest] of [["d0-02", 2], ["d5-02", 1], ["d7-01", -5]]) {
    const model = modelOf(id);
    assert.deepEqual(plain(Session.cardsFor(model, F.start(model))), [0, dest]);
  }
  const b2 = ["d7-01", "d2-06", "d1-02", "d0-03", "d0-06", "d0-01", "d0-05", "d0-01", "d0-05", "d1-02", "d1-06"];
  assert.deepEqual(b2.map((_, i) => Session.firstJob(i - 5)), b2);
  assert.equal(Session.firstJob(6), null);
  assert.equal(Session.families.length, 9);
  assert.equal(Session.family("fix.same"), "조표");
  assert.equal(Session.family("num.other"), "틀");
  assert.equal(Session.family("which.turn"), "가르기");
  assert.equal(Session.family("pick.none"), null);
});
