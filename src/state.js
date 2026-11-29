// Product state. The theory fixtures also use the two original spike sets.
const SETS = [SPIKE, SPIKE2].concat(ROOMS);
const ALL = SETS.map((set) => set.jobs.map(buildModel));
const RoomModels = ALL.slice(2);
const saved = Store.load();
const App = {
  screen: "title", room: 0, queue: [], at: 0, st: null, marks: {},
  sceneAt: 0, sceneId: null, sceneReplay: false,
  free: null, save: saved, sound: "none", muted: !saved.settings.sound,
  tests: [], result: null, newCards: [], runCauses: {}, devModel: null,
  howtoAt: 0, returnScreen: "map", confirmReset: false
};
const currentItem = () => App.queue[App.at];
const cur = () => App.devModel || RoomModels[App.room].find((m) => m.id === currentItem()?.id);
function setState(patch) {
  Object.assign(App, patch);
  render();
}
