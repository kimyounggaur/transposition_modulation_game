// 방 차례와 결산은 순수 계산이다. 화면, 현재 App, 저장 장치를 읽지 않는다.
const Session = (() => {
  const families = Object.freeze(["거리", "음역", "악기", "조 읽기", "같은 가락", "조표", "임시표", "틀", "가르기"]);
  const familyFromPrefix = {
    by: "거리", band: "음역", inst: "악기", key: "조 읽기", same: "같은 가락",
    sig: "조표", fix: "조표", acc: "임시표", pick: "틀", f: "틀", num: "틀", which: "가르기"
  };
  function family(code) {
    if (typeof code !== "string" || code.endsWith(".none")) return null;
    const prefix = code.split(".")[0];
    return Object.hasOwn(familyFromPrefix, prefix) ? familyFromPrefix[prefix] : null;
  }
  function queue(room) {
    const jobs = ROOMS[room].jobs.slice(0, -1).map(({ id }) => ({ kind: "job", id, again: false }));
    return jobs.concat({ kind: "scene", id: "S" + (room + 1) });
  }
  function expand(items, marks, room) {
    const jobs = ROOMS[room].jobs;
    const closing = jobs[jobs.length - 1].id;
    if (items.some(item => item.id === closing)) return items;
    const repeats = jobs.slice(0, -1).filter(job => marks[job.id] === "◐")
      .map(({ id }) => ({ kind: "job", id, again: true }));
    return items.concat(repeats, { kind: "job", id: closing, again: false });
  }
  function finish(save, room, marks) {
    const { id, jobs } = ROOMS[room];
    if (!jobs.every(job => marks[job.id] === "●" || marks[job.id] === "◐")) return save;
    const n = jobs.filter(job => marks[job.id] === "●").length;
    const prev = save.rooms[id] || { stamp: false, best: 0, plays: 0 };
    const record = { done: true, stamp: prev.stamp || n >= Math.ceil(jobs.length * .8), best: Math.max(prev.best, n), plays: prev.plays + 1 };
    return { ...save, rooms: { ...save.rooms, [id]: record }, resume: null };
  }
  function cardsFor(model, state) {
    // 비교한 가락은 s를 직접 바꾸지 않는다. 음역·악기 문제는 학생이 고른 s가 답이다.
    const distance = model.ask === "same" ? model.by : state.s;
    const destination = model.k2 ?? moveOf(model.k, distance).k2;
    return Array.from(new Set([model.k, destination])).filter(k => Number.isInteger(k) && Math.abs(k) <= 5);
  }
  let firstJobs;
  function firstJob(k) {
    if (!firstJobs) {
      const table = new Map();
      for (const room of ROOMS) for (const seed of room.jobs) {
        const model = buildModel(seed);
        for (const s of model.valid.length ? model.valid : [model.s0]) {
          for (const key of cardsFor(model, { s })) if (!table.has(key)) table.set(key, seed.id);
        }
      }
      firstJobs = table;
    }
    return firstJobs.get(k) || null;
  }
  return Object.freeze({ queue, expand, finish, cardsFor, firstJob, family, families });
})();

// localStorage 접근이 막히면 지금 판의 직렬화된 사본으로 계속한다.
const Store = (() => {
  const primary = "kmn_save_v1", backup = "kmn_save_backup";
  let canPersist = true;
  let memory = null;
  function fresh() {
    return {
      version: 1, rooms: {}, cards: [], scenes: [], causes: {}, resume: null,
      settings: { sound: true, slow: false, help: true }, seen: { howto: false }
    };
  }
  function parse(raw) {
    try { return JSON.parse(raw); } catch { return null; }
  }
  const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const boolean = value => typeof value === "boolean";
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const uniqueList = (values, test) => Array.isArray(values) && values.every(test) && new Set(values).size === values.length;
  const cardList = values => uniqueList(values, k => Number.isInteger(k) && Math.abs(k) <= 5);
  const causeCounts = values => object(values) && Object.entries(values).every(([key, n]) => Session.families.includes(key) && count(n));
  const validMark = mark => mark === "●" || mark === "◐";

  function validResume(r) {
    if (r === null) return true;
    if (!object(r) || !count(r.room) || r.room >= ROOMS.length || !Array.isArray(r.queue) ||
        !count(r.at) || r.at >= r.queue.length || !object(r.marks)) return false;
    const validIds = ROOMS[r.room].jobs.map(job => job.id);
    if (!Object.entries(r.marks).every(([id, mark]) => validIds.includes(id) && validMark(mark))) return false;
    if (r.newCards !== undefined && !cardList(r.newCards)) return false;
    if (r.runCauses !== undefined && !causeCounts(r.runCauses)) return false;
    const first = Session.queue(r.room);
    const expected = r.queue.length === first.length ? first : Session.expand(first, r.marks, r.room);
    return r.queue.length === expected.length && expected.every((entry, i) => {
      const actual = r.queue[i];
      return object(actual) && actual.kind === entry.kind && actual.id === entry.id &&
        (entry.kind === "scene" || actual.again === entry.again);
    });
  }
  function valid(save) {
    if (!object(save) || save.version !== 1 || !object(save.rooms) || !object(save.settings) || !object(save.seen)) return false;
    const roomsOk = Object.entries(save.rooms).every(([id, entry]) => {
      const room = ROOMS.find(r => r.id === id);
      return room && object(entry) && boolean(entry.done) && boolean(entry.stamp) &&
        count(entry.best) && entry.best <= room.jobs.length && count(entry.plays);
    });
    return roomsOk && cardList(save.cards) && uniqueList(save.scenes, id => typeof id === "string" && /^S[1-8]$/.test(id)) &&
      causeCounts(save.causes) && validResume(save.resume) && boolean(save.seen.howto) &&
      ["sound", "slow", "help"].every(key => boolean(save.settings[key]));
  }
  function load() {
    if (canPersist) {
      try {
        const raw = localStorage.getItem(primary);
        const value = parse(raw);
        if (valid(value)) memory = raw;
        else if (object(value) && Object.hasOwn(value, "version") && value.version !== 1) {
          memory = null;
          localStorage.setItem(backup, raw);
          localStorage.removeItem(primary);
        } else {
          const previous = localStorage.getItem(backup);
          memory = valid(parse(previous)) ? previous : null;
        }
      } catch { canPersist = false; }
    }
    return memory === null ? fresh() : parse(memory);
  }
  function write(save) {
    try {
      if (!valid(save)) return save;
      const encoded = JSON.stringify(save);
      memory = encoded;
      if (canPersist) {
        const previous = localStorage.getItem(primary);
        const decoded = parse(previous);
        // 손상된 본문을 정상 백업 위에 쓰지 않는다. 새 버전의 원본도 보존한다.
        if (valid(decoded) || (object(decoded) && Object.hasOwn(decoded, "version") && decoded.version !== 1)) {
          localStorage.setItem(backup, previous);
        }
        localStorage.setItem(primary, encoded);
      }
    } catch { canPersist = false; }
    return save;
  }
  function clear() {
    memory = null;
    // 한 키의 삭제 실패가 다른 키의 삭제까지 막지 않게 한다.
    for (const key of [backup, primary]) {
      try { localStorage.removeItem(key); } catch { canPersist = false; }
    }
    return fresh();
  }
  return Object.freeze({ fresh, load, write, clear, available: () => canPersist });
})();
