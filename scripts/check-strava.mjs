// Self-check for the Strava activities.csv reader: node scripts/check-strava.mjs
import assert from 'node:assert/strict';

import { parseCsv, stravaLocalDate, stravaRuns } from '../src/data/strava.ts';

process.env.TZ = 'Europe/Paris';

assert.deepEqual(parseCsv('a,"b, c","d ""e"""\r\n1,2,3\n'), [['a', 'b, c', 'd "e"'], ['1', '2', '3']]);
// 23:30 UTC on Oct 12 is already Oct 13 in Paris
assert.equal(stravaLocalDate('Oct 12, 2025, 11:30:00 PM'), '2025-10-13');
assert.equal(stravaLocalDate('Oct 12, 2025, 7:31:12 AM'), '2025-10-12');
assert.equal(stravaLocalDate('12 oct. 2025, 07:31:12'), '2025-10-12');
assert.equal(stravaLocalDate('2025-10-12 07:31:12'), '2025-10-12');
assert.equal(stravaLocalDate('nonsense'), null);

const csv = [
  'Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Max Heart Rate,Relative Effort,Commute,Moving Time,Distance,Elevation Gain,Average Heart Rate,Calories,Average Cadence',
  '1,"Oct 12, 2025, 7:31:12 AM",Footing du matin,Run,,2700,8.41,171,40,false,2640,8410.0,85,152,600,84',
  '2,"Oct 13, 2025, 6:00:00 PM",Vélo,Ride,,3600,25.0,150,30,false,3500,25000,200,130,700,80',
  '3,"Oct 14, 2025, 6:00:00 PM",Fractionné 10x400,Run,,2400,"7,2",180,60,false,2300,7200,20,160,500,',
  '4,bad date,Broken,Run,,100,1,,,false,90,1000,,,,',
].join('\n');
const { runs, skipped } = stravaRuns(csv);
assert.equal(runs.length, 2);
assert.equal(skipped, 1);
assert.deepEqual(runs[0], {
  run_on: '2025-10-12', kind: 'easy', distance_km: 8.41, duration_s: 2640, rpe: null, notes: 'Footing du matin',
  elevation_m: 85, avg_hr: 152, max_hr: 171, cadence: 168, calories: 600,
});
assert.equal(runs[1].kind, 'intervals');
assert.equal(runs[1].distance_km, 7.2);
assert.equal(runs[1].cadence, null);
assert.throws(() => stravaRuns('a,b\n1,2'), /not-strava/);
console.log('strava reader: ok');
