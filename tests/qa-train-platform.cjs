// node tests/qa-train-platform.cjs — run the two browser callbacks against the real timetable and boarding logic.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { approachTrain, seekTrain } = require('../scripts/dev/release/train-platform.cjs');
for (const s2 of [false, true]) {
  delete require.cache[require.resolve('./lib/tsLoad.cjs')]; // the train modules read the map once at import
  const { L } = require('./lib/tsLoad.cjs');
  if (s2) globalThis.__fiStadium2Land = L('lib/town/stadium2Land.ts');
  const S = L('lib/town/trainSchedule.ts'), R = L('lib/town/trainRide.ts'), T = L('lib/town/trainTrack.ts');
  assert.equal(S.TRAIN_STOPS.length, s2 ? 7 : 5);
  for (const { station } of S.TRAIN_STOPS) {
    const from = station.id;
    let position;
    const trains = { sched: { stops: S.TRAIN_STOPS, trainPhase: S.trainPhase, clock: () => S.LAP - 1 },
      ridden: new Uint8Array(S.TRAIN_COUNT), seatPose: (k, j, out) => out };
    const trainRide = R.createTrainRide({ run: () => trains, taken: () => false, place() {}, cue() {} });
    const window = { __skew: 0, __fi2: { trains, trainRide, teleport(x, z) { position = { x, z }; } } };
    const page = fn => vm.runInNewContext('(' + fn + ')', { window });
    const approach = page(approachTrain);
    page(seekTrain)(from); // start just before the lap rolls over to exercise both lap lengths
    trains.states = Array.from({ length: S.TRAIN_COUNT }, (_, k) => S.trainAt(k, trains.sched.clock() + window.__skew / 1000));
    assert.equal(trains.states[0].at, S.stopOf(from));
    assert.equal(approach({ move: false, from }), from);
    assert.equal(position, undefined);
    if (station.halt) assert.notEqual(approach({ move: false }), from);
    assert.equal(approach({ move: true, from }), from);
    const spot = trainRide.stationSpot(T.TRAIN_STATIONS.indexOf(station), 0);
    assert.deepEqual(position, { x: spot.x, z: spot.z }, from);
    assert.equal(trainRide.want(position.x, position.z, spot.y, true)?.key, 'train-board');
    assert(trainRide.board());
    assert.equal(trainRide.train, 0);
    trainRide.dispose();
  }
  console.log('PASS', S.LAP, 'seconds, boarded at', T.TRAIN_STATIONS.map(st => st.id).join(', '));
}
