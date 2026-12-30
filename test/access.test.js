const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const Group = require('../models/Group');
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

const guarded = [
    ['read comments', 'GET', id => `/api/comments/${id}`],
    ['post a comment', 'POST', id => `/api/comments/${id}`, { content: 'hi' }],
    ['upvote', 'PUT', id => `/api/resources/${id}/upvote`],
    ['downvote', 'PUT', id => `/api/resources/${id}/downvote`],
    ['download', 'GET', id => `/api/resources/${id}/presign-download`],
];
for (const [name, method, path, body] of guarded) {
    test(`outsider cannot ${name}`, async () => {
        assert.equal((await call(method, path(resource.id), { token: outsider.token, body })).status, 403);
    });
    test(`${name} with a malformed id is 404`, async () => {
        assert.equal((await call(method, path('nope'), { token: owner.token, body })).status, 404);
    });
}

test('member can still comment, vote and download', async () => {
    const token = owner.token;
    const File_Key = `resources/${group.id}/1-notes.pdf`;
    const file = await makeResource(owner, group, { Resource_Type: 'file', File_Key, File_Name: 'notes.pdf' });
    assert.equal((await call('POST', `/api/comments/${file.id}`, { token, body: { content: 'hi' } })).status, 201);
    assert.equal((await call('GET', `/api/comments/${file.id}`, { token })).body.comments.length, 1);
    assert.equal((await call('PUT', `/api/resources/${file.id}/upvote`, { token })).status, 200);
    const download = await call('GET', `/api/resources/${file.id}/presign-download`, { token });
    assert.match(download.body.downloadUrl, /1-notes\.pdf/);
});

test('only members get an upload address for a group', async () => {
    const body = { fileName: 'a.pdf', contentType: 'application/pdf', groupId: group.id };
    assert.equal((await call('POST', '/api/resources/presign-upload', { token: outsider.token, body })).status, 403);
    assert.equal((await call('POST', '/api/resources/presign-upload', { token: owner.token, body })).status, 200);
});

test('a file from another group cannot be attached', async () => {
    const own = await makeGroup(outsider);
    const body = { groupToPost: own.id, Resource_Type: 'file', Name: 'Stolen', File_Key: `resources/${group.id}/1-notes.pdf` };
    assert.equal((await call('POST', '/api/resources/add', { token: outsider.token, body })).status, 400);
});

test('a join code must be text, not a database query', async () => {
    const res = await call('POST', '/api/groups/join', { token: outsider.token, body: { Join_Code: { $ne: null } } });
    assert.equal(res.status, 400);
    const members = (await Group.findById(group.id)).Members.map(String);
    assert.deepEqual(members, [owner.id]);
});

test('login fields must be text', async () => {
    const res = await call('POST', '/api/user/login', { body: { Email: { $ne: null }, Password: owner.Password } });
    assert.equal(res.status, 400);
});
