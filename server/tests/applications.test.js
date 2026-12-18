process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
const request = require('supertest');
const createApp = require('../src/app');
const Application = require('../src/models/Application');
const db = require('./setup');

const app = createApp();
const API = '/api/applications';
const yesterday = new Date(Date.now() - 86_400_000).toISOString();

const valid = (overrides = {}) => ({
  company: 'Acme',
  role: 'Intern',
  status: 'applied',
  appliedDate: yesterday,
  ...overrides,
});

let agent; // logged-in client (keeps the session cookie between requests)
let userId;

// Creates applications directly in the DB, owned by the logged-in user.
const seed = (docs) =>
  Application.create(Array.isArray(docs) ? docs.map((d) => ({ ...d, owner: userId })) : { ...docs, owner: userId });

beforeAll(db.connect);
beforeEach(async () => {
  agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'Tester', email: 'tester@example.com', password: 'secret123' })
    .expect(201);
  userId = res.body.data.id;
});
afterEach(db.clear);
afterAll(db.close);

describe('POST /api/applications', () => {
  it('creates an application and persists it', async () => {
    const res = await agent.post(API).send(valid({ notes: 'hello' })).expect(201);

    expect(res.body.data).toMatchObject({ company: 'Acme', role: 'Intern', status: 'applied', notes: 'hello' });
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data._id).toBeUndefined();
    expect(res.body.data.owner).toBe(userId);

    const inDb = await Application.findById(res.body.data.id);
    expect(inDb.company).toBe('Acme');
  });

  it('defaults status to wishlist and trims strings', async () => {
    const res = await agent.post(API).send({ company: '  Globex ', role: ' Dev ' }).expect(201);
    expect(res.body.data).toMatchObject({ company: 'Globex', role: 'Dev', status: 'wishlist' });
  });

  it('rejects missing required fields with field-level details', async () => {
    const res = await agent.post(API).send({}).expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['company', 'role']));
    expect(await Application.countDocuments()).toBe(0);
  });

  it.each([
    ['invalid status', { status: 'ghosted' }, 'status'],
    ['invalid url', { jobUrl: 'not a url' }, 'jobUrl'],
    ['negative salary', { salary: -5 }, 'salary'],
    ['future applied date', { appliedDate: new Date(Date.now() + 864e5 * 3).toISOString() }, 'appliedDate'],
  ])('rejects %s', async (_label, override, field) => {
    const res = await agent.post(API).send(valid(override)).expect(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });

  it('requires appliedDate once status is past wishlist', async () => {
    const res = await agent.post(API).send(valid({ appliedDate: '' })).expect(400);
    expect(res.body.error.details[0].field).toBe('appliedDate');
  });

  it('rejects a follow-up date before the applied date', async () => {
    const res = await agent
      .post(API)
      .send(valid({ followUpDate: new Date(Date.now() - 864e5 * 5).toISOString() }))
      .expect(400);
    expect(res.body.error.details[0].field).toBe('followUpDate');
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await agent
      .post(API)
      .set('Content-Type', 'application/json')
      .send('{"company": ')
      .expect(400);
    expect(res.body.error.message).toMatch(/malformed json/i);
  });

  it('strips unknown fields, including an attempt to set the owner', async () => {
    const res = await agent
      .post(API)
      .send(valid({ isAdmin: true, owner: '507f1f77bcf86cd799439011' }))
      .expect(201);
    expect(res.body.data.isAdmin).toBeUndefined();
    expect(res.body.data.owner).toBe(userId);
  });
});

describe('GET /api/applications', () => {
  beforeEach(async () => {
    await seed([
      { company: 'Acme', role: 'Frontend Intern', status: 'applied', appliedDate: yesterday },
      { company: 'Globex', role: 'Backend Intern', status: 'rejected', appliedDate: yesterday },
      { company: 'Initech', role: 'Frontend Dev', status: 'wishlist' },
    ]);
  });

  it('lists all applications with pagination metadata', async () => {
    const res = await agent.get(API).expect(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 3, pages: 1 });
  });

  it('filters by status', async () => {
    const res = await agent.get(`${API}?status=rejected`).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Globex']);
  });

  it('searches company and role case-insensitively (partial match)', async () => {
    const res = await agent.get(`${API}?search=front`).expect(200);
    expect(res.body.data.map((a) => a.company).sort()).toEqual(['Acme', 'Initech']);
  });

  it('treats regex characters in search literally', async () => {
    const res = await agent.get(`${API}?search=.*`).expect(200);
    expect(res.body.data).toHaveLength(0);
  });

  it('sorts and paginates', async () => {
    const res = await agent.get(`${API}?sort=company&limit=2&page=2`).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Initech']);
    expect(res.body.pagination).toMatchObject({ page: 2, pages: 2, total: 3 });
  });

  it('rejects invalid query params', async () => {
    await agent.get(`${API}?status=nope`).expect(400);
    await agent.get(`${API}?sort=password`).expect(400);
    await agent.get(`${API}?limit=1000`).expect(400);
  });
});

describe('GET /api/applications/stats', () => {
  it('returns counts per status and the response rate', async () => {
    await seed([
      { company: 'A', role: 'r', status: 'applied', appliedDate: yesterday },
      { company: 'B', role: 'r', status: 'interviewing', appliedDate: yesterday },
      { company: 'C', role: 'r', status: 'rejected', appliedDate: yesterday },
      { company: 'D', role: 'r', status: 'applied', appliedDate: yesterday },
      { company: 'E', role: 'r', status: 'wishlist' },
    ]);
    const res = await agent.get(`${API}/stats`).expect(200);
    expect(res.body.data).toMatchObject({
      total: 5,
      byStatus: { wishlist: 1, applied: 2, interviewing: 1, offer: 0, rejected: 1 },
      responseRate: 50, // 2 responses out of 4 submitted
    });
  });

  it('handles an empty database', async () => {
    const res = await agent.get(`${API}/stats`).expect(200);
    expect(res.body.data).toMatchObject({ total: 0, responseRate: 0 });
  });
});

describe('GET /api/applications/upcoming', () => {
  const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const range = `from=${day(0)}&to=${day(7)}`;

  it('returns active follow-ups in the range, sorted, regardless of list filters', async () => {
    await seed([
      { company: 'Later', role: 'r', status: 'interviewing', appliedDate: yesterday, followUpDate: day(5) },
      { company: 'Soon', role: 'r', status: 'applied', appliedDate: yesterday, followUpDate: day(1) },
      { company: 'TooFar', role: 'r', status: 'applied', appliedDate: yesterday, followUpDate: day(9) },
      { company: 'Closed', role: 'r', status: 'rejected', appliedDate: yesterday, followUpDate: day(2) },
      { company: 'NoDate', role: 'r', status: 'applied', appliedDate: yesterday },
    ]);
    const res = await agent.get(`${API}/upcoming?${range}`).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Soon', 'Later']);
  });

  it("does not include other users' applications", async () => {
    const other = await Application.create({
      owner: '507f1f77bcf86cd799439011', company: 'Other', role: 'r', status: 'applied',
      appliedDate: yesterday, followUpDate: day(1),
    });
    const res = await agent.get(`${API}/upcoming?${range}`).expect(200);
    expect(res.body.data.map((a) => a.id)).not.toContain(other.id);
  });

  it('validates the date range', async () => {
    await agent.get(`${API}/upcoming`).expect(400);
    await agent.get(`${API}/upcoming?from=${day(5)}&to=${day(0)}`).expect(400);
    await agent.get(`${API}/upcoming?from=${day(0)}&to=${day(60)}`).expect(400);
  });
});

describe('single-application routes', () => {
  let id;
  beforeEach(async () => {
    ({ id } = await seed({ company: 'Acme', role: 'Intern' }));
  });

  it('gets one by id', async () => {
    const res = await agent.get(`${API}/${id}`).expect(200);
    expect(res.body.data.company).toBe('Acme');
  });

  it('returns 400 for a malformed id and 404 for an unknown id', async () => {
    await agent.get(`${API}/abc`).expect(400);
    await agent.get(`${API}/507f1f77bcf86cd799439011`).expect(404);
    await agent.patch(`${API}/507f1f77bcf86cd799439011`).send({ notes: 'x' }).expect(404);
    await agent.delete(`${API}/507f1f77bcf86cd799439011`).expect(404);
  });

  it('partially updates without touching other fields', async () => {
    const res = await agent.patch(`${API}/${id}`).send({ notes: 'updated' }).expect(200);
    expect(res.body.data).toMatchObject({ company: 'Acme', notes: 'updated', status: 'wishlist' });
  });

  it('checks business rules against the merged document on update', async () => {
    // Moving to "applied" without an appliedDate on file must fail...
    await agent.patch(`${API}/${id}`).send({ status: 'applied' }).expect(400);
    // ...but succeeds when the date is supplied in the same request.
    const res = await agent
      .patch(`${API}/${id}`)
      .send({ status: 'applied', appliedDate: yesterday })
      .expect(200);
    expect(res.body.data.status).toBe('applied');
  });

  it('rejects an empty update body', async () => {
    await agent.patch(`${API}/${id}`).send({}).expect(400);
  });

  it('deletes and removes from the database', async () => {
    await agent.delete(`${API}/${id}`).expect(204);
    expect(await Application.findById(id)).toBeNull();
  });
});

describe('misc', () => {
  it('reports health', async () => {
    const res = await agent.get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await agent.get('/api/nope').expect(404);
    expect(res.body.error.message).toMatch(/route not found/i);
  });
});
