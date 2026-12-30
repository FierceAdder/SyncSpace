const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

// Each time zone needs its own process: TZ is read once
const inZone = (TZ, code) => execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { daysUntil, countdown, formatDay } from './client/src/utils/dates.js';
    console.log(JSON.stringify(${code}));`], { env: { ...process.env, TZ }, encoding: 'utf8', cwd: `${__dirname}/..` });

for (const zone of ['Asia/Kolkata', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    test(`days are counted by the calendar in ${zone}`, () => {
        const days = JSON.parse(inZone(zone, `[
            daysUntil('2026-03-08', new Date(2026, 2, 8, 0, 1)),
            daysUntil('2026-03-08', new Date(2026, 2, 8, 23, 59)),
            daysUntil('2026-03-09', new Date(2026, 2, 8, 23, 59)),
            daysUntil('2026-03-09', new Date(2026, 2, 7, 0, 1)),
            daysUntil('2026-03-08', new Date(2026, 2, 9, 0, 1)),
        ]`));
        assert.deepEqual(days, [0, 0, 1, 2, -1]); // spans the US clock change on 8 March
    });
}

test('countdown reads naturally', () => {
    const words = JSON.parse(inZone('Asia/Kolkata', `[0, 1, 12, -1, -3].map(countdown)`));
    assert.deepEqual(words, ['Today', 'Tomorrow', '12 days', 'Yesterday', '3 days ago']);
    assert.match(inZone('America/Los_Angeles', `formatDay('2026-03-08')`), /8/);
});
