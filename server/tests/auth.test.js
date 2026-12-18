process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../src/app');
const User = require('../src/models/User');
const Application = require('../src/models/Application');
const db = require('./setup');

const app = createApp();
const AUTH = '/api/auth';
const alice = { name: 'Alice', email: 'Alice@Example.com', password: 'wonder123' };

const register = (agent, user = alice) => agent.post(`${AUTH}/register`).send(user);

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('registration', () => {
  it('creates a user, hashes the password and logs them in', async () => {
    const agent = request.agent(app);
    const res = await register(agent).expect(201);

    expect(res.body.data).toMatchObject({ name: 'Alice', email: 'alice@example.com', emailReminders: true });
    expect(res.body.data.password).toBeUndefined();

    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/^token=/);
    expect(cookie).toMatch(/HttpOnly/i);

    const stored = await User.findOne({ email: 'alice@example.com' }).select('+password');
    expect(stored.password).not.toBe(alice.password);
    expect(stored.password).toMatch(/^\$2[aby]\$/); // bcrypt hash

    await agent.get(`${AUTH}/me`).expect(200);
  });

  it('rejects a duplicate email (case-insensitive) with 409', async () => {
    await register(request(app)).expect(201);
    const res = await register(request(app), { ...alice, email: 'ALICE@example.com' }).expect(409);
    expect(res.body.error.details[0].field).toBe('email');
  });

  it.each([
    ['invalid email', { email: 'not-an-email' }, 'email'],
    ['short password', { password: 'abc1' }, 'password'],
    ['password without a number', { password: 'onlyletters' }, 'password'],
    ['missing name', { name: '' }, 'name'],
  ])('rejects %s', async (_label, override, field) => {
    const res = await register(request(app), { ...alice, ...override }).expect(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });
});

describe('login / logout / me', () => {
  beforeEach(() => register(request(app)).expect(201));

  it('logs in with the right password (email is case-insensitive)', async () => {
    const agent = request.agent(app);
    await agent.post(`${AUTH}/login`).send({ email: 'ALICE@example.com', password: alice.password }).expect(200);
    const me = await agent.get(`${AUTH}/me`).expect(200);
    expect(me.body.data.email).toBe('alice@example.com');
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const wrong = await request(app).post(`${AUTH}/login`).send({ email: alice.email, password: 'nope12345' }).expect(401);
    const unknown = await request(app).post(`${AUTH}/login`).send({ email: 'bob@example.com', password: 'nope12345' }).expect(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it('logout clears the session', async () => {
    const agent = request.agent(app);
    await agent.post(`${AUTH}/login`).send(alice).expect(200);
    await agent.post(`${AUTH}/logout`).expect(204);
    await agent.get(`${AUTH}/me`).expect(401);
  });

  it('rejects missing, tampered and expired tokens', async () => {
    await request(app).get(`${AUTH}/me`).expect(401);
    await request(app).get(`${AUTH}/me`).set('Cookie', 'token=garbage').expect(401);

    const user = await User.findOne();
    const forged = jwt.sign({ sub: user.id }, 'wrong-secret');
    await request(app).get(`${AUTH}/me`).set('Cookie', `token=${forged}`).expect(401);

    const expired = jwt.sign({ sub: user.id, exp: Math.floor(Date.now() / 1000) - 10 }, 'test-secret');
    await request(app).get(`${AUTH}/me`).set('Cookie', `token=${expired}`).expect(401);
  });

  it('updates the reminder preference', async () => {
    const agent = request.agent(app);
    await agent.post(`${AUTH}/login`).send(alice).expect(200);
    const res = await agent.patch(`${AUTH}/me`).send({ emailReminders: false }).expect(200);
    expect(res.body.data.emailReminders).toBe(false);
    // email and password can't be changed through this endpoint
    await agent.patch(`${AUTH}/me`).send({ email: 'x@y.z' }).expect(400);
  });
});

describe('data isolation between users', () => {
  it('requires login for application routes', async () => {
    await request(app).get('/api/applications').expect(401);
    await request(app).post('/api/applications').send({ company: 'A', role: 'B' }).expect(401);
    await request(app).get('/api/applications/stats').expect(401);
  });

  it("a user can never see or change another user's applications", async () => {
    const a = request.agent(app);
    const b = request.agent(app);
    await register(a).expect(201);
    await register(b, { name: 'Bob', email: 'bob@example.com', password: 'builder123' }).expect(201);

    const created = await a.post('/api/applications').send({ company: 'Secret Co', role: 'Intern' }).expect(201);
    const id = created.body.data.id;

    const list = await b.get('/api/applications').expect(200);
    expect(list.body.data).toHaveLength(0);
    const stats = await b.get('/api/applications/stats').expect(200);
    expect(stats.body.data.total).toBe(0);

    // 404 (not 403) so B can't even tell the id exists
    await b.get(`/api/applications/${id}`).expect(404);
    await b.patch(`/api/applications/${id}`).send({ notes: 'hacked' }).expect(404);
    await b.delete(`/api/applications/${id}`).expect(404);

    const stored = await Application.findById(id);
    expect(stored.notes).toBe('');
    await a.get(`/api/applications/${id}`).expect(200);
  });
});
