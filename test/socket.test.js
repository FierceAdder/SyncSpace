const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { io: connect } = require('socket.io-client');
const { startApp, stopApp, call, makeUser, makeGroup, makeResource } = require('./helpers');

let app, owner, member, outsider, group, resource;
const open = [];

before(async () => {
    app = await startApp();
    [owner, member, outsider] = await Promise.all(['Owner', 'Member', 'Outsider'].map(makeUser));
    group = await makeGroup(owner, member);
    resource = await makeResource(owner, group);
});
afterEach(() => open.splice(0).forEach(s => s.disconnect()));
after(stopApp);

async function socketFor(user) {
    const socket = connect(app.url, { auth: { token: user?.token }, forceNew: true, reconnection: false, transports: ['websocket'] });
    open.push(socket);
    await Promise.race([once(socket, 'connect'), once(socket, 'connect_error').then(([e]) => { throw e; })]);
    return socket;
}

async function inChat(user) {
    const socket = await socketFor(user);
    socket.seen = [];
    socket.onAny((event, data) => socket.seen.push([event, data]));
    socket.emit('join_resource', resource.id);
    await wait(100);
    return socket;
}

const say = content => call('POST', `/api/comments/${resource.id}`, { token: owner.token, body: { content } });
const heard = socket => socket.seen.filter(([e]) => e === 'new_comment').map(([, c]) => c.Content);

test('a connection without a valid token is refused', async () => {
    await assert.rejects(socketFor(null));
    await assert.rejects(socketFor({ token: 'nonsense' }));
});

test('members hear new comments, outsiders do not', async () => {
    const [inside, outside] = [await inChat(member), await inChat(outsider)];
    await say('hello');
    await wait(100);
    assert.deepEqual(heard(inside), ['hello']);
    assert.deepEqual(heard(outside), []);
});

test('typing shows the account name, not the one sent', async () => {
    const [a, b] = [await inChat(owner), await inChat(member)];
    b.emit('typing', { resourceId: resource.id, userName: 'Owner' });
    await wait(100);
    assert.deepEqual(a.seen, [['user_typing', { userName: 'Member' }]]);
});

test('typing in a chat you have not joined is ignored', async () => {
    const [a, b] = [await inChat(owner), await socketFor(outsider)];
    b.emit('typing', { resourceId: resource.id, userName: 'x' });
    b.emit('stop_typing', { resourceId: resource.id });
    await wait(100);
    assert.deepEqual(a.seen, []);
});

test('leaving straight after joining leaves', async () => {
    const socket = await inChat(member);
    socket.emit('leave_resource', resource.id);
    socket.emit('join_resource', resource.id);
    socket.emit('leave_resource', resource.id);
    await wait(100);
    await say('anyone?');
    await wait(100);
    assert.deepEqual(heard(socket), []);
});

test('someone removed or leaving stops hearing the chat', async () => {
    const leaver = await makeUser('Leaver');
    await call('POST', '/api/groups/join', { token: leaver.token, body: { Join_Code: group.code } });
    const [removed, left] = [await inChat(member), await inChat(leaver)];
    assert.equal((await call('DELETE', `/api/groups/${group.id}/members/${member.id}`, { token: owner.token })).status, 200);
    assert.equal((await call('PUT', `/api/groups/${group.id}/leave`, { token: leaver.token })).status, 200);
    await say('secret');
    await wait(100);
    assert.deepEqual([heard(removed), heard(left)], [[], []]);
});

test('an empty typing message does not crash the server', async () => {
    let crash;
    process.once('uncaughtException', err => { crash = err; });
    const socket = await socketFor(outsider);
    socket.emit('typing');
    socket.emit('join_resource', { bad: 1 });
    await wait(100);
    assert.equal(crash, undefined);
});
