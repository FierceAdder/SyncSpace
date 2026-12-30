const { test, before, after, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { io: connect } = require('socket.io-client');
const { startApp, stopApp, call, makeUser, makeGroup, makeResource } = require('./helpers');
const Notification = require('../models/Notification');

let app, owner, poster, talker, quiet, group, resource;
before(async () => {
    app = await startApp();
    [owner, poster, talker, quiet] = await Promise.all(['Owner', 'Poster', 'Talker', 'Quiet'].map(makeUser));
    group = await makeGroup(owner, poster, talker, quiet);
    resource = await makeResource(poster, group, { Name: 'Paging' });
});
const open = [];
beforeEach(() => Notification.deleteMany());
afterEach(() => open.splice(0).forEach(s => s.disconnect()));
after(stopApp);

const say = (user, content = 'hi', id = resource.id) => call('POST', `/api/comments/${id}`, { token: user.token, body: { content } });
const inbox = async user => (await call('GET', '/api/notifications', { token: user.token })).body;
const read = (user, body) => call('PUT', '/api/notifications/read', { token: user.token, body });
const brief = ({ notifications }) => notifications.map(n => [n.Type, n.Actor.UserName, n.Count]);

test('a comment reaches the poster and earlier commenters, not its author or others', async () => {
    await say(talker);
    await say(owner);
    assert.deepEqual(brief(await inbox(poster)), [['comment', 'Owner', 2]]);
    assert.deepEqual(brief(await inbox(talker)), [['comment', 'Owner', 1]]);
    assert.deepEqual(brief(await inbox(owner)), []);
    assert.deepEqual(brief(await inbox(quiet)), []);
    const [n] = (await inbox(poster)).notifications;
    assert.deepEqual([n.Resource.Name, n.Group._id, n.Read], ['Paging', group.id, false]);
});

test('five comments at once make one notification, and reading it starts a new one', async () => {
    await Promise.all([1, 2, 3, 4, 5].map(() => say(talker)));
    assert.deepEqual(brief(await inbox(poster)), [['comment', 'Talker', 5]]);
    await read(poster, { resource: resource.id });
    assert.deepEqual((await inbox(poster)).unread, []);
    await say(talker);
    assert.deepEqual(brief(await inbox(poster)), [['comment', 'Talker', 1], ['comment', 'Talker', 5]]);
});

test('a new resource reaches every other member', async () => {
    const added = await makeResource(owner, group);
    for (const user of [poster, talker, quiet]) {
        assert.deepEqual((await inbox(user)).unread, [{ group: group.id, resource: added.id, type: 'resource' }]);
    }
    assert.deepEqual((await inbox(owner)).unread, []);
});

test('opening a group leaves unread chats unread, and only touches your own', async () => {
    await makeResource(owner, group);
    await say(talker);
    await read(poster, { group: group.id });
    assert.deepEqual((await inbox(poster)).unread.map(u => u.type), ['comment']);
    assert.deepEqual((await inbox(talker)).unread.map(u => u.type), ['resource']);
    await read(poster, { all: true });
    assert.deepEqual((await inbox(poster)).unread, []);
    assert.equal((await inbox(talker)).unread.length, 1);
    for (const bad of [{}, { group: { $ne: null } }, { resource: 'nope' }]) assert.equal((await read(talker, bad)).status, 400);
});

test('someone who left gets nothing new and sees nothing old', async () => {
    const leaver = await makeUser('Leaver');
    await call('POST', '/api/groups/join', { token: leaver.token, body: { Join_Code: group.code } });
    await say(leaver);
    await say(owner);
    assert.equal((await inbox(leaver)).unread.length, 1);
    await call('PUT', `/api/groups/${group.id}/leave`, { token: leaver.token });
    await say(owner);
    assert.deepEqual(await inbox(leaver), { notifications: [], unread: [] });
    assert.equal((await Notification.findOne({ User: leaver.id })).Count, 1);
});

test('it arrives live, except to someone reading that chat', async () => {
    const live = async user => {
        const socket = connect(app.url, { auth: { token: user.token }, forceNew: true });
        open.push(socket);
        socket.pings = 0;
        socket.on('notification', () => socket.pings++);
        await once(socket, 'connect');
        return socket;
    };
    const [away, reading] = [await live(poster), await live(talker)];
    await say(talker);
    await wait(100);
    const before = away.pings;
    reading.emit('join_resource', resource.id);
    await wait(100);
    await say(owner);
    await wait(100);
    assert.deepEqual([before, away.pings, reading.pings], [1, 2, 0]);
    assert.deepEqual((await inbox(talker)).unread, []);
});

test('a failed notification never fails the comment', async () => {
    const broken = mock.method(Notification, 'bulkWrite', async () => { throw new Error('test failure'); });
    assert.equal((await say(talker)).status, 201);
    broken.mock.restore();
});

test('deleting a resource deletes its notifications', async () => {
    const gone = await makeResource(owner, group);
    await call('DELETE', `/api/resources/${gone.id}`, { token: owner.token });
    assert.deepEqual((await inbox(poster)).notifications, []);
});
