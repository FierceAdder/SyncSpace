const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, stopApp, call, makeUser, makeGroup, makeResource } = require('./helpers');

let owner, outsider, group, resource;

before(async () => {
    await startApp();
    [owner, outsider] = await Promise.all([makeUser('Owner'), makeUser('Outsider')]);
    group = await makeGroup(owner);
    resource = await makeResource(owner, group);
});
after(stopApp);

test('member can list the shelf, outsider gets 403', async () => {
    const mine = await call('GET', `/api/resources/${group.id}`, { token: owner.token });
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.body.resources.map(r => r._id), [resource.id]);
    assert.equal((await call('GET', `/api/resources/${group.id}`, { token: outsider.token })).status, 403);
});
