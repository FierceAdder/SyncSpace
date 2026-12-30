const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const { startApp, stopApp, call, makeUser, makeGroup, makeResource } = require('./helpers');

let owner, member, mine, theirs, a, b, foreign;
before(async () => {
    await startApp();
    [owner, member] = [await makeUser('Owner'), await makeUser('Member')];
    [mine, theirs] = [await makeGroup(owner, member), await makeGroup(owner)];
    [a, b, foreign] = [await makeResource(owner, mine), await makeResource(owner, mine), await makeResource(owner, theirs)];
});
beforeEach(() => User.updateMany({}, { Bookmarks: [] }));
after(stopApp);

const save = (user, id, saved = true) => call('PUT', `/api/user/bookmarks/${id}`, { token: user.token, body: { saved } });
const list = async user => (await call('GET', '/api/user/bookmarks', { token: user.token })).body;

test('saving twice stores once, newest first, and can be undone', async () => {
    for (const r of [a, b, a]) assert.equal((await save(member, r.id)).status, 200);
    const { ids, resources } = await list(member);
    assert.deepEqual(ids, [b.id, a.id]);
    assert.deepEqual(resources.map(r => r._id), [b.id, a.id]);
    assert.equal(resources[0].Group_Posted_In._id, mine.id);
    await save(member, b.id, false);
    assert.deepEqual((await list(member)).ids, [a.id]);
    assert.deepEqual((await list(owner)).ids, []);
});

test('you cannot save from a group you are not in', async () => {
    assert.equal((await save(member, foreign.id)).status, 403);
});

test('import skips deleted, malformed, foreign and repeated ids', async () => {
    const ids = [a.id, 'nope', { $ne: 1 }, null, foreign.id, '64b000000000000000000000', b.id, a.id];
    assert.equal((await call('POST', '/api/user/bookmarks/import', { token: member.token, body: { ids } })).status, 200);
    assert.deepEqual((await list(member)).ids.sort(), [a.id, b.id].sort());
    assert.equal((await call('POST', '/api/user/bookmarks/import', { token: member.token, body: { ids: 'x' } })).status, 400);
});

test('groups you left and deleted resources drop off the list', async () => {
    const leaver = await makeUser('Leaver');
    await call('POST', '/api/groups/join', { token: leaver.token, body: { Join_Code: mine.code } });
    const gone = await makeResource(owner, mine);
    await save(leaver, a.id);
    await save(owner, gone.id);
    await call('PUT', `/api/groups/${mine.id}/leave`, { token: leaver.token });
    await call('DELETE', `/api/resources/${gone.id}`, { token: owner.token });
    assert.deepEqual(await list(leaver), { ids: [], resources: [] });
    assert.deepEqual((await User.findById(owner.id)).Bookmarks.length, 0);
});
