process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const connectDatabase = require('../config/mongoose');
const createApp = require('../config/express');
const setUpPassport = require('../config/passport');
const { ensureDemoUser, reset } = require('../scripts/reset');

let server, base;

test.before(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
    await mongoose.model('User').init(); // build the unique index on username
    setUpPassport();
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
    server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

// A tiny browser: keeps its session cookie and doesn't follow redirects.
function browser() {
    let cookie = '';
    const request = async (method, path, fields) => {
        const res = await fetch(base + path, {
            method,
            redirect: 'manual',
            headers: cookie ? { cookie } : {},
            body: fields ? new URLSearchParams(fields) : undefined,
        });
        const setCookie = res.headers.get('set-cookie');
        if (setCookie) cookie = setCookie.split(';')[0];
        return { status: res.status, location: res.headers.get('location'), html: await res.text() };
    };
    return { get: (path) => request('GET', path), post: (path, fields = {}) => request('POST', path, fields) };
}

async function signUp(username, password = 'correct horse') {
    const b = browser();
    const res = await b.post('/signup', { username, password });
    assert.equal(res.status, 302, res.html);
    assert.equal(res.location, '/');
    return b;
}

const Note = () => mongoose.model('Note');
const User = () => mongoose.model('User');

test('signed-out visitors are sent to sign in', async () => {
    for (const path of ['/', '/create', '/edit/123']) {
        const res = await browser().get(path);
        assert.equal(res.status, 302);
        assert.equal(res.location, '/signin');
    }
    assert.equal((await browser().post('/store', { subject: 'x', body: 'y' })).location, '/signin');
});

test('sign up, add, edit and delete a note, sign out', async () => {
    const b = await signUp('alice');
    assert.match((await b.get('/')).html, /You don't have any notes yet/);

    let res = await b.post('/store', { subject: 'Groceries', body: 'Milk' });
    assert.equal(res.location, '/');
    res = await b.get('/');
    assert.match(res.html, /Note created\./);
    assert.match(res.html, /Groceries/);

    const note = await Note().findOne({ subject: 'Groceries' });
    res = await b.post(`/update/${note._id}`, { subject: 'Groceries', body: 'Milk and eggs' });
    assert.equal(res.location, '/');
    assert.equal((await Note().findById(note._id)).body, 'Milk and eggs');

    res = await b.post(`/destroy/${note._id}`);
    assert.equal(res.location, '/');
    assert.equal(await Note().findById(note._id), null);

    res = await b.post('/signout');
    assert.equal(res.location, '/signin');
    assert.equal((await b.get('/')).location, '/signin');
});

test('passwords are stored hashed, and sign-in checks them', async () => {
    await signUp('bob', 'bobs password');
    const stored = await User().findOne({ username: 'bob' });
    assert.notEqual(stored.password, 'bobs password');

    const wrong = await browser().post('/signin', { username: 'bob', password: 'nope nope' });
    assert.equal(wrong.status, 401);
    assert.match(wrong.html, /Invalid username or password\./);

    const unknown = await browser().post('/signin', { username: 'nobody', password: 'whatever1' });
    assert.match(unknown.html, /Invalid username or password\./);

    const right = await browser().post('/signin', { username: 'bob', password: 'bobs password' });
    assert.equal(right.location, '/');
});

test("users can't see, change, reassign or delete other users' notes", async () => {
    const carol = await signUp('carol');
    const dave = await signUp('dave');
    await carol.post('/store', { subject: 'Carol secret', body: 'mine' });
    const note = await Note().findOne({ subject: 'Carol secret' });
    const daveUser = await User().findOne({ username: 'dave' });

    assert.doesNotMatch((await dave.get('/')).html, /Carol secret/);
    assert.equal((await dave.get(`/edit/${note._id}`)).location, '/');

    await dave.post(`/update/${note._id}`, { subject: 'hacked', body: 'hacked' });
    await dave.post(`/destroy/${note._id}`);
    const after = await Note().findById(note._id);
    assert.equal(after.subject, 'Carol secret');

    // A crafted user_id field is ignored, on create and on update.
    await carol.post(`/update/${note._id}`, { subject: 'Carol secret', body: 'mine', user_id: String(daveUser._id) });
    assert.equal(String((await Note().findById(note._id)).user_id), String(after.user_id));
    await dave.post('/store', { subject: 'Planted', body: 'x', user_id: String(after.user_id) });
    assert.equal(String((await Note().findOne({ subject: 'Planted' })).user_id), String(daveUser._id));
});

test('two users loading pages at the same time each see only their own notes', async () => {
    const erin = await signUp('erin');
    const frank = await signUp('frank');
    await erin.post('/store', { subject: 'Erin only', body: 'e' });
    await frank.post('/store', { subject: 'Frank only', body: 'f' });
    const pages = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? erin : frank).get('/')));
    pages.forEach((page, i) => {
        assert.match(page.html, i % 2 ? /Erin only/ : /Frank only/);
        assert.doesNotMatch(page.html, i % 2 ? /Frank only/ : /Erin only/);
    });
});

test('bad note ids and missing fields are handled, not crashed on', async () => {
    const b = await signUp('gina');
    for (const id of ['not-an-id', '000000000000000000000000']) {
        assert.equal((await b.get(`/edit/${id}`)).location, '/');
        assert.equal((await b.post(`/update/${id}`, { subject: 'a', body: 'b' })).location, '/');
        assert.equal((await b.post(`/destroy/${id}`)).location, '/');
    }
    const res = await b.post('/store', { subject: '', body: '' });
    assert.equal(res.status, 200);
    assert.match(res.html, /Subject is required\./);
    assert.match(res.html, /Body is required\./);
});

test('note text is escaped when shown', async () => {
    const b = await signUp('hank');
    await b.post('/store', { subject: '<script>alert(1)</script>', body: '<b>x</b>' });
    const html = (await b.get('/')).html;
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test('sign-up validation: taken username, short password, bad characters', async () => {
    await signUp('ivy');
    let res = await browser().post('/signup', { username: 'ivy', password: 'long enough' });
    assert.equal(res.status, 400);
    assert.match(res.html, /That username is taken/);
    res = await browser().post('/signup', { username: 'jack', password: 'short' });
    assert.match(res.html, /Password must be at least 8 characters\./);
    res = await browser().post('/signup', { username: 'bad name!', password: 'long enough' });
    assert.match(res.html, /Username may only use/);
    assert.match(res.html, /value="bad name!"/);
});

test('each user can have at most 100 notes', async () => {
    const b = await signUp('kim');
    const kim = await User().findOne({ username: 'kim' });
    await Note().insertMany(Array.from({ length: 100 }, (_, i) => ({ user_id: kim._id, subject: `n${i}`, body: 'x' })));
    const res = await b.post('/store', { subject: 'one more', body: 'x' });
    assert.match(res.html, /at most 100 notes/);
    assert.equal(await Note().countDocuments({ user_id: kim._id }), 100);
});

test('the demo user exists after startup, and the reset erases everything else', async () => {
    await ensureDemoUser();
    await ensureDemoUser(); // safe to run twice
    assert.equal(await User().countDocuments({ username: 'demo' }), 1);
    const demo = await browser().post('/signin', { username: 'demo', password: 'password' });
    assert.equal(demo.location, '/');

    await reset();
    assert.deepEqual((await User().find()).map((u) => u.username), ['demo']);
    assert.equal(await Note().countDocuments(), 3);
});

test('health check', async () => {
    assert.equal((await browser().get('/healthz')).html, 'ok');
});
