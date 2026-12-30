const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const Comment = require('../models/Comment');
const Resource = require('../models/Resources');
const User = require('../models/User');
const { startApp, stopApp, call, makeUser, makeGroup, makeResource } = require('./helpers');

let owner;
before(async () => { await startApp(); owner = await makeUser('Owner'); });
after(stopApp);

const chatted = async group => {
    const resource = await makeResource(owner, group);
    await call('POST', `/api/comments/${resource.id}`, { token: owner.token, body: { content: 'hi' } });
    return resource;
};

test('deleting a resource deletes its comments and no others', async () => {
    const group = await makeGroup(owner);
    const [gone, kept] = [await chatted(group), await chatted(group)];
    assert.equal((await call('DELETE', `/api/resources/${gone.id}`, { token: owner.token })).status, 200);
    assert.deepEqual((await Comment.find()).map(c => String(c.Resource_Id)), [kept.id]);
    assert.equal(await Resource.countDocuments(), 1);
});

test('deleting a group deletes its resources and comments and no others', async () => {
    const [group, other] = [await makeGroup(owner), await makeGroup(owner)];
    const [gone, kept] = [await chatted(group), await chatted(other)];
    assert.equal((await call('DELETE', `/api/groups/${group.id}/delete`, { token: owner.token })).status, 200);
    assert.equal(await Comment.countDocuments({ Resource_Id: gone.id }), 0);
    assert.equal(await Comment.countDocuments({ Resource_Id: kept.id }), 1);
    assert.equal(await Resource.countDocuments({ Group_Posted_In: group.id }), 0);
    const groups = (await User.findById(owner.id)).Groups_Part_Of.map(String);
    assert.ok(!groups.includes(group.id) && groups.includes(other.id));
});
