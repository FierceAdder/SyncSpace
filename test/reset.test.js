const { test, before, after, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { setTimeout: wait } = require('node:timers/promises');
const { startApp, stopApp, call, makeUser } = require('./helpers');
const User = require('../models/User');
const RateLimit = require('../models/RateLimit');
const mailer = require('../utils/mailer');

process.env.APP_URL = 'https://syncspace.example/';
const sent = mock.method(mailer, 'sendMail', async () => {}).mock;
let user;
before(async () => { await startApp(); user = await makeUser('User'); });
beforeEach(async () => { sent.resetCalls(); await RateLimit.deleteMany(); });
after(stopApp);

const forgot = (Email, headers) => call('POST', '/api/user/forgot-password', { body: { Email }, headers });
const reset = (token, newPassword) => call('POST', '/api/user/reset-password', { body: { token, newPassword } });
const login = Password => call('POST', '/api/user/login', { body: { Email: user.Email, Password } });
async function mailedToken() {
    await forgot(user.Email, { Host: 'evil.example', 'X-Forwarded-Host': 'evil.example' });
    for (let i = 0; i < 50 && !sent.callCount(); i++) await wait(20);
    const { to, text } = sent.calls[0].arguments[0];
    assert.equal(to, user.Email);
    return text.match(/https:\/\/syncspace\.example\/reset-password#([a-f0-9]{64})\s/)[1];
}

test('known and unknown emails get the same answer, only the known one gets mail', async () => {
    const [known, unknown, query] = [await forgot(user.Email), await forgot('nobody@test.example'), await forgot({ $ne: null })];
    assert.equal(known.status, 200);
    assert.deepEqual(known, unknown);
    assert.deepEqual(known, query);
    await wait(150);
    assert.equal(sent.callCount(), 1);
});

test('the link sets a new password once, and only a hash is stored', async () => {
    const token = await mailedToken();
    const stored = await User.findById(user.id).lean();
    assert.equal(stored.Reset_Hash, createHash('sha256').update(token).digest('hex'));
    assert.ok(!JSON.stringify(stored).includes(token));
    assert.equal((await reset(token, ' ')).status, 400);
    assert.equal((await reset(token, 'new-password')).status, 200);
    assert.equal((await login('new-password')).status, 200);
    assert.notEqual((await login(user.Password)).status, 200);
    assert.equal((await reset(token, 'again')).status, 400);
});

test('the link stops working after 30 minutes, and guesses are refused', async () => {
    const token = await mailedToken();
    const { Reset_Expires } = await User.findById(user.id);
    assert.ok(Math.abs(Reset_Expires - Date.now() - 30 * 60 * 1000) < 5000);
    await User.updateOne({ _id: user.id }, { Reset_Expires: new Date(Date.now() - 1) });
    for (const t of [token, 'nope', { $ne: null }, undefined]) assert.equal((await reset(t, 'late')).status, 400);
});

test('the 4th request for one email in an hour is refused', async () => {
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await forgot('nobody@test.example')).status);
    assert.deepEqual(statuses, [200, 200, 200, 429]);
});
