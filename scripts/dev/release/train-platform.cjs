'use strict';
// Playwright evaluates each function in the page, without the module scope.
function approachTrain({ from, move }) {
  const f = window.__fi2, { states, sched: { stops } } = f.trains;
  for (const { at } of states) {
    if (at < 0) continue;
    const { station } = stops[at];
    if (from ? station.id !== from : station.halt) continue; // random tours use the five named station pins
    if (move) {
      // Both lists follow the line. The timetable ends at North, but stationSpot starts there.
      const north = stops.findIndex(s => s.station.id === 'north');
      const sp = f.trainRide.stationSpot((at - north + stops.length) % stops.length, 0);
      f.teleport(sp.x, sp.z, sp.yaw + Math.PI);
    }
    return station.id;
  }
  return null;
}

// UI alignment only. Train 0's phase wraps at the active map's lap length.
function seekTrain(id) {
  const s = window.__fi2.trains.sched;
  const target = s.stops.find(stop => stop.station.id === id).arrive + 3.5;
  window.__skew += s.trainPhase(0, target - s.trainPhase(0, s.clock())) * 1000;
}

module.exports = { approachTrain, seekTrain };
