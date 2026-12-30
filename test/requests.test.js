const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, stopApp, call, makeUser, makeGroup } = require('./helpers');
const Request = require('../models/Request');
const Resource = require('../models/Resources');

let owner, asker, helper, outsider, group;
before(async () => {
    await startApp();
    [owner, asker, helper, outsider] = await Promise.all(['Owner', 'Asker', 'Helper', 'Outsider'].map(makeUser));
    group = await makeGroup(owner, asker, helper);
});
beforeEach(() => Promise.all([Request.deleteMany(), Resource.deleteMany()]));
after(stopApp);

const as = user => (method, path, body) => call(method, `/api/requests${path}`, { token: user.token, body });
const ask = (user, Text = '2024 midterm') => as(user)('POST', `/group/${group.id}`, { Text });
const list = async user => (await as(user)('GET', `/group/${group.id}`)).body.requests;
const fill = (user, requestId, Name = 'Midterm 2024') => call('POST', '/api/resources/add', {
    token: user.token, body: { groupToPost: group.id, Resource_Type: 'note', Content: 'x', Name, requestId }
});
const inbox = async (user, type) => (await call('GET', '/api/notifications', { token: user.token })).body.notifications.filter(n => n.Type === type);

test('members ask and see open requests; outsiders cannot', async () => {
    assert.equal((await ask(asker, '  2024 midterm ')).status, 201);
    const [r] = await list(helper);
    assert.deepEqual([r.Text, r.Asked_By.UserName], ['2024 midterm', 'Asker']);
    assert.equal((await ask(outsider)).status, 403);
    assert.equal((await as(outsider)('GET', `/group/${group.id}`)).status, 403);
    for (const bad of [' ', 'x'.repeat(121), { a: 1 }, undefined]) assert.equal((await as(asker)('POST', `/group/${group.id}`, { Text: bad })).status, 400);
    assert.deepEqual((await inbox(helper, 'request')).map(n => n.Request.Text), ['2024 midterm']);
    assert.deepEqual(await inbox(asker, 'request'), []);
});

test('the asker or the group owner can take it down', async () => {
    await ask(asker);
    await ask(asker);
    const [a, b] = await list(asker);
    for (const user of [helper, outsider]) assert.equal((await as(user)('DELETE', `/${a._id}`)).status, 403);
    assert.equal((await as(asker)('DELETE', `/${a._id}`)).status, 200);
    assert.equal((await as(owner)('DELETE', `/${b._id}`)).status, 200);
    assert.equal((await as(owner)('DELETE', '/nope')).status, 404);
    assert.deepEqual(await inbox(helper, 'request').then(l => l.filter(n => [a._id, b._id].includes(n.Request?._id))), []);
});

test('five open requests each, and filling one frees a place', async () => {
    for (let i = 0; i < 5; i++) assert.equal((await ask(asker, `r${i}`)).status, 201);
    assert.equal((await ask(asker, 'sixth')).status, 400);
    assert.equal((await ask(helper, 'mine')).status, 201);
    await fill(helper, (await list(asker)).find(r => r.Text === 'r0')._id);
    assert.equal((await ask(asker, 'sixth')).status, 201);
});

test('filling closes it and tells the asker once, not twice', async () => {
    await ask(asker);
    const [{ _id }] = await list(asker);
    const before = (await inbox(asker, 'resource')).length;
    assert.equal((await fill(helper, _id)).body.filled, true);
    assert.deepEqual(await list(asker), []);
    const [n] = await inbox(asker, 'filled');
    assert.deepEqual([n.Actor.UserName, n.Request.Text, n.Resource.Name], ['Helper', '2024 midterm', 'Midterm 2024']);
    assert.equal((await inbox(asker, 'resource')).length, before);
});

test('two people filling at once: one wins, both resources are posted', async () => {
    await ask(asker);
    const [{ _id }] = await list(asker);
    const results = await Promise.all([fill(helper, _id, 'One'), fill(owner, _id, 'Two')]);
    assert.deepEqual(results.map(r => r.status), [201, 201]);
    assert.deepEqual(results.map(r => r.body.filled).sort(), [false, true]);
    assert.equal(await Resource.countDocuments(), 2);
});

test('a request from another group, or nonsense, is not filled but the resource posts', async () => {
    const other = await makeGroup(outsider);
    await as(outsider)('POST', `/group/${other.id}`, { Text: 'theirs' });
    const theirs = await Request.findOne({ Text: 'theirs' });
    for (const id of [theirs.id, 'nope', { $ne: null }]) {
        const res = await fill(helper, id);
        assert.deepEqual([res.status, res.body.filled], [201, false]);
    }
    assert.equal((await Request.findById(theirs.id)).Filled_By_Resource, null);
});

test('deleting the resource that filled it opens it again', async () => {
    await ask(asker);
    await fill(helper, (await list(asker))[0]._id);
    const added = await Resource.findOne();
    await call('DELETE', `/api/resources/${added.id}`, { token: helper.token });
    assert.equal((await list(asker)).length, 1);
});
