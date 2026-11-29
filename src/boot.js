// The test suite runs only on #test. Normal play starts immediately.
wire();
if (!history.state?.kmn) {
  const initialHash = location.hash;
  history.replaceState({ kmn: true }, "", "#map");
  if (initialHash && initialHash !== "#map") history.pushState({ kmn: true }, "", initialHash);
  else if (!initialHash) history.replaceState({ kmn: true }, "", location.pathname + location.search);
}
route();
if (!Store.available()) $("storage-notice").hidden = false;
window.__kmn = { App, F, G, ALL, SETS, RoomModels, ROOMS, Scenes, Session, Store, Sound,
  setState, cur, act, confirm, listen, startRoom, checkpoint, advanceScene, makeFree, freeView, freeSchedule,
  get tests() { return App.tests; } };
