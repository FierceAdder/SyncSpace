const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const Resource = require('../models/Resources');
const { startApp, stopApp, call, makeUser, makeGroup, makeResource } = require('./helpers');

let owner, poster, member, group, site;
before(async () => {
    await startApp();
    [owner, poster, member] = await Promise.all(['Owner', 'Poster', 'Member'].map(makeUser));
    group = await makeGroup(owner, poster, member);
    // A web page to link to, so previews need no internet
    site = http.createServer((req, res) => {
        res.setHeader('Content-Type', 'text/html');
        res.end(`<html><head><meta property="og:title" content="Page ${req.url}"></head><body>x</body></html>`);
    });
    await new Promise(resolve => site.listen(0, '127.0.0.1', resolve));
});
after(() => { site.close(); return stopApp(); });

const edit = (user, id, body) => call('PUT', `/api/resources/${id}`, { token: user.token, body });

test('the poster can edit, nobody else can', async () => {
    const { id } = await makeResource(poster, group, { Name: 'Old', Content: 'old' });
    for (const other of [owner, member]) assert.equal((await edit(other, id, { Name: 'Hacked' })).status, 403);
    const res = await edit(poster, id, { Name: ' New ', Description: 'd', Category: 'c', Content: 'new' });
    assert.equal(res.status, 200);
    const { Name, Description, Category, Content } = await Resource.findById(id);
    assert.deepEqual({ Name, Description, Category, Content }, { Name: 'New', Description: 'd', Category: 'c', Content: 'new' });
});

test('fields that decide access cannot be edited', async () => {
    const { id } = await makeResource(poster, group);
    const was = (await Resource.findById(id)).toObject();
    await edit(poster, id, { Name: 'N', Group_Posted_In: '64b000000000000000000000', File_Key: 'x', Posted_By: owner.id, Upvotes: [owner.id], Article_Body: 'x' });
    const now = (await Resource.findById(id)).toObject();
    for (const field of ['Group_Posted_In', 'File_Key', 'Posted_By', 'Upvotes', 'Article_Body']) assert.deepEqual(now[field], was[field], field);
});

test('an empty name or non-text value is refused', async () => {
    const { id } = await makeResource(poster, group);
    for (const body of [{ Name: '  ' }, { Name: { a: 1 } }, { Content: '' }, { Description: 'x'.repeat(101) }]) {
        assert.equal((await edit(poster, id, body)).status, 400, JSON.stringify(body));
    }
});

test('changing a link refreshes its preview', async () => {
    const url = `http://127.0.0.1:${site.address().port}`;
    const { id } = await makeResource(poster, group, { Resource_Type: 'link', Content: `${url}/one` });
    assert.equal((await Resource.findById(id)).Original_title, 'Page /one');
    await edit(poster, id, { Content: `${url}/two` });
    assert.equal((await Resource.findById(id)).Original_title, 'Page /two');
});
