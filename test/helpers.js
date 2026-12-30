// Set before anything loads the routes, so tests can never reach Atlas or S3
process.env.JWT_SECRET = 'test-secret';
process.env.AWS_ACCESS_KEY_ID = 'test';
process.env.AWS_SECRET_ACCESS_KEY = 'test';
process.env.AWS_S3_BUCKET = 'test-bucket';
process.env.AWS_REGION = 'us-east-1';

const mongoose = require('mongoose');
const { createApp } = require('../app');
const Group = require('../models/Group');
const Resource = require('../models/Resources');

const TEST_DB = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017/syncspace_test';

let running;

async function startApp() {
    if (!new URL(TEST_DB).pathname.endsWith('_test')) throw new Error('Refusing to empty a database not named *_test');
    await mongoose.connect(TEST_DB, { serverSelectionTimeoutMS: 3000 });
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map(m => m.init().then(() => m.syncIndexes())));
    running = createApp();
    await new Promise(resolve => running.server.listen(0, '127.0.0.1', resolve));
    running.url = `http://127.0.0.1:${running.server.address().port}`;
    return running;
}

async function stopApp() {
    await running.io.close();
    await mongoose.disconnect();
}

async function call(method, path, { token, body, headers } = {}) {
    const res = await fetch(running.url + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
        body: body && JSON.stringify(body)
    });
    return { status: res.status, body: await res.json() };
}

async function makeUser(name) {
    const creds = { Email: `${name.toLowerCase()}@test.example`, Password: 'password-1' };
    await call('POST', '/api/user/register', { body: { ...creds, UserName: name } });
    const { body: { token } } = await call('POST', '/api/user/login', { body: creds });
    const { body: { Profile } } = await call('GET', '/api/user/profile', { token });
    return { id: Profile._id, token, name, ...creds };
}

async function makeGroup(owner, ...members) {
    const Group_Name = `Group ${new mongoose.Types.ObjectId()}`;
    await call('POST', '/api/groups/create', { token: owner.token, body: { Group_Name } });
    const group = await Group.findOne({ Group_Name });
    for (const m of members) await call('POST', '/api/groups/join', { token: m.token, body: { Join_Code: group.Join_Code } });
    return { id: group.id, code: group.Join_Code };
}

// Notes by default: links would make the server fetch a web page
async function makeResource(user, group, fields = {}) {
    const Name = fields.Name || `Resource ${new mongoose.Types.ObjectId()}`;
    const res = await call('POST', '/api/resources/add', {
        token: user.token,
        body: { groupToPost: group.id, Resource_Type: 'note', Content: 'text', Category: 'Notes', ...fields, Name }
    });
    if (res.status >= 300) throw new Error(`makeResource: ${res.status} ${res.body.message}`);
    return { id: (await Resource.findOne({ Name })).id };
}

module.exports = { startApp, stopApp, call, makeUser, makeGroup, makeResource };
