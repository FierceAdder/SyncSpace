const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, stopApp, call, makeUser, makeGroup, makeResource } = require('./helpers');
const Exam = require('../models/Exam');

let owner, member, outsider, group, a, b, foreign;
before(async () => {
    await startApp();
    [owner, member, outsider] = await Promise.all(['Owner', 'Member', 'Outsider'].map(makeUser));
    group = await makeGroup(owner, member);
    const other = await makeGroup(owner);
    [a, b, foreign] = [await makeResource(owner, group, { Name: 'A' }), await makeResource(member, group, { Name: 'B' }), await makeResource(owner, other)];
});
beforeEach(() => Exam.deleteMany());
after(stopApp);

const as = user => (method, path, body) => call(method, `/api/exams${path}`, { token: user.token, body });
const add = (user, fields) => as(user)('POST', `/group/${group.id}`, { Title: 'Midterm', Date: '2027-03-08', items: [a.id, b.id], ...fields });
const list = async user => (await as(user)('GET', `/group/${group.id}`)).body.exams;
const tick = (user, exam, resource, done = true) => as(user)('PUT', `/${exam}/items/${resource}`, { done });
const only = async () => String((await Exam.findOne())._id);

test('only the owner creates, edits and deletes; outsiders see nothing', async () => {
    for (const user of [member, outsider]) assert.equal((await add(user)).status, 403);
    assert.equal((await add(owner)).status, 201);
    const id = await only();
    for (const user of [member, outsider]) {
        assert.equal((await as(user)('PUT', `/${id}`, { Title: 'x', Date: '2027-01-01', items: [] })).status, 403);
        assert.equal((await as(user)('DELETE', `/${id}`)).status, 403);
    }
    assert.equal((await as(outsider)('GET', `/group/${group.id}`)).status, 403);
    assert.equal((await tick(outsider, id, a.id)).status, 403);
    assert.equal((await as(owner)('DELETE', '/nope')).status, 404);
    assert.equal((await as(owner)('DELETE', `/${id}`)).status, 200);
    assert.deepEqual(await list(member), []);
});

test('bad input is refused', async () => {
    const bad = [{ Title: ' ' }, { Title: { a: 1 } }, { Date: '08/03/2027' }, { Date: '2027-02-31' }, { Date: undefined }, { items: 'x' }, { items: [foreign.id] }, { items: ['nope'] }, { items: Array(51).fill(a.id) }];
    for (const fields of bad) assert.equal((await add(owner, fields)).status, 400, JSON.stringify(fields).slice(0, 60));
    assert.equal(await Exam.countDocuments(), 0);
});

test('ticks count once each and never say whose they are', async () => {
    await add(owner);
    const id = await only();
    for (const user of [member, member, owner]) assert.equal((await tick(user, id, a.id)).status, 200);
    await tick(member, id, b.id);
    await tick(member, id, b.id, false);
    const [exam] = await list(member);
    assert.deepEqual(exam.items.map(i => [i.resource.Name, i.doneCount, i.doneByMe]), [['A', 2, true], ['B', 0, false]]);
    assert.equal(exam.memberCount, 2);
    assert.ok(!JSON.stringify(exam).includes('Done_By'));
    assert.equal((await tick(member, id, foreign.id)).status, 404);
});

test('editing the list keeps ticks on what stays', async () => {
    await add(owner);
    const id = await only();
    await tick(member, id, a.id);
    await as(owner)('PUT', `/${id}`, { Title: 'Final', Date: '2027-05-01', items: [b.id, a.id] });
    const [exam] = await list(member);
    assert.deepEqual([exam.Title, exam.Date], ['Final', '2027-05-01']);
    assert.deepEqual(exam.items.map(i => [i.resource.Name, i.doneCount]), [['B', 0], ['A', 1]]);
});

test('ticks from someone who left stop counting', async () => {
    const leaver = await makeUser('Leaver');
    await call('POST', '/api/groups/join', { token: leaver.token, body: { Join_Code: group.code } });
    await add(owner);
    await tick(leaver, await only(), a.id);
    await call('PUT', `/api/groups/${group.id}/leave`, { token: leaver.token });
    assert.equal((await list(member))[0].items[0].doneCount, 0);
});

test('a deleted resource leaves the exam', async () => {
    const gone = await makeResource(owner, group, { Name: 'Gone' });
    await add(owner, { items: [a.id, gone.id] });
    await call('DELETE', `/api/resources/${gone.id}`, { token: owner.token });
    assert.deepEqual((await list(member))[0].items.map(i => i.resource.Name), ['A']);
});

test('members hear about a new exam, and lose it with the exam', async () => {
    await call('PUT', '/api/notifications/read', { token: member.token, body: { all: true } });
    await add(owner);
    const inbox = async () => (await call('GET', '/api/notifications', { token: member.token })).body.notifications.filter(n => n.Type === 'exam' && !n.Read);
    assert.deepEqual((await inbox()).map(n => n.Exam.Title), ['Midterm']);
    await as(owner)('DELETE', `/${await only()}`);
    assert.deepEqual(await inbox(), []);
});

test('the next exam across your groups', async () => {
    await add(owner, { Title: 'Past', Date: '2020-01-01' });
    await add(owner, { Title: 'Later', Date: '2090-01-02' });
    await add(owner, { Title: 'Sooner', Date: '2090-01-01' });
    const next = (user, from = '2026-01-01') => as(user)('GET', `/next?from=${from}`);
    const { exam } = (await next(member)).body;
    assert.deepEqual([exam.Title, exam.group.id, exam.items.length], ['Sooner', group.id, 2]);
    assert.equal((await next(outsider)).body.exam, null);
    assert.equal((await next(member, 'x')).status, 400);
});
