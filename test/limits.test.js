const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, stopApp, call, makeUser } = require('./helpers');

let app, one, two;
before(async () => {
    app = await startApp();
    [one, two] = [await makeUser('One'), await makeUser('Two')];
});
after(stopApp);

const login = (user, Password) => call('POST', '/api/user/login', { body: { Email: user.Email, Password } });
const join = user => call('POST', '/api/groups/join', { token: user.token, body: { Join_Code: 'wrong1' } });
const statuses = async (n, fn) => {
    const seen = [];
    for (let i = 0; i < n; i++) seen.push((await fn()).status);
    return seen;
};

test('the 11th login for one email in 15 minutes is refused, others are not', async () => {
    // makeUser already logged in once
    assert.ok((await statuses(9, () => login(one, 'nope'))).every(s => s === 400 || s === 401));
    const blocked = await login(one, one.Password);
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /try again/i);
    assert.equal((await login({ Email: one.Email.toUpperCase() }, 'nope')).status, 429);
    assert.equal((await login(two, two.Password)).status, 200);
});

test('the 11th join attempt by one user is refused, others are not', async () => {
    assert.deepEqual(await statuses(11, () => join(one)), [...Array(10).fill(400), 429]);
    assert.equal((await join(two)).status, 400);
});

test('one address can make 10 accounts an hour', async () => {
    const register = i => call('POST', '/api/user/register', { body: { Email: `n${i}@test.example`, Password: 'password-1', UserName: `N${i}` } });
    let i = 0;
    assert.deepEqual(await statuses(9, () => register(i++)), [...Array(8).fill(201), 429]);
});

test('a broken request gets a JSON message', async () => {
    const res = await fetch(app.url + '/api/user/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
    assert.equal(res.status, 400);
    assert.ok((await res.json()).message);
});
