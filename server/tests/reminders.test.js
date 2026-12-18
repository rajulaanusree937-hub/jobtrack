process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.REMINDER_TIMEZONE = 'Asia/Kolkata';
const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const Application = require('../src/models/Application');
const mailer = require('../src/services/mailer');
const { runReminders } = require('../src/services/reminderService');
const { calendarDay } = require('../src/utils/dates');
const db = require('./setup');

// Fake email transport that records what would have been sent.
let sent;
let failNext = false;
mailer.setTransport({
  sendMail: async (msg) => {
    if (failNext) {
      failNext = false;
      throw new Error('SMTP down');
    }
    sent.push(msg);
    return { messageId: 'test' };
  },
});

// 2026-03-10 09:00 in India (03:30 UTC)
const NOW = new Date('2026-03-10T03:30:00Z');
const day = (ymd) => new Date(`${ymd}T00:00:00Z`);
const TODAY = day('2026-03-10');
const TOMORROW = day('2026-03-11');
const applied = day('2026-03-01');

let user;
const make = (fields) =>
  Application.create({ owner: user._id, company: 'Acme', role: 'Intern', status: 'applied', appliedDate: applied, ...fields });

beforeAll(db.connect);
beforeEach(async () => {
  sent = [];
  user = await User.create({ name: 'Alice', email: 'alice@example.com', password: 'wonder123' });
});
afterEach(db.clear);
afterAll(db.close);

describe('calendarDay', () => {
  it('uses the configured timezone to decide what "today" is', () => {
    // 20:00 UTC on 9 March is already 10 March in India
    const lateUtc = new Date('2026-03-09T20:00:00Z');
    expect(calendarDay(lateUtc, 'UTC').toISOString()).toBe('2026-03-09T00:00:00.000Z');
    expect(calendarDay(lateUtc, 'Asia/Kolkata').toISOString()).toBe('2026-03-10T00:00:00.000Z');
  });
});

describe('runReminders', () => {
  it('sends one digest for follow-ups due today and tomorrow', async () => {
    await make({ company: 'TodayCo', followUpDate: TODAY });
    await make({ company: 'TomorrowCo', followUpDate: TOMORROW, status: 'interviewing' });
    await make({ company: 'LaterCo', followUpDate: day('2026-03-15') });

    const summary = await runReminders({ now: NOW });

    expect(summary).toMatchObject({ emailsSent: 1, remindersSent: 2, failed: 0 });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('alice@example.com');
    expect(sent[0].text).toMatch(/Today: Intern at TodayCo/);
    expect(sent[0].text).toMatch(/Tomorrow: Intern at TomorrowCo/);
    expect(sent[0].text).not.toMatch(/LaterCo/);
  });

  it('never sends the same reminder twice', async () => {
    await make({ followUpDate: TOMORROW });
    await runReminders({ now: NOW });
    await runReminders({ now: NOW });
    expect(sent).toHaveLength(1);
  });

  it('sends the day-before reminder, then the day-of reminder the next day', async () => {
    await make({ followUpDate: TOMORROW });
    await runReminders({ now: NOW });
    await runReminders({ now: new Date('2026-03-11T03:30:00Z') });
    expect(sent.map((m) => m.subject)).toEqual([
      expect.stringMatching(/tomorrow/i),
      expect.stringMatching(/today/i),
    ]);
  });

  it('re-arms reminders when the follow-up date changes', async () => {
    const a = await make({ followUpDate: TOMORROW });
    await runReminders({ now: NOW });

    a.followUpDate = TODAY;
    await a.save();
    await runReminders({ now: NOW });
    expect(sent).toHaveLength(2);
  });

  it('ignores closed applications and users who turned reminders off', async () => {
    await make({ followUpDate: TODAY, status: 'rejected' });
    await make({ followUpDate: TODAY, status: 'offer' });
    const bob = await User.create({ name: 'Bob', email: 'bob@example.com', password: 'builder123', emailReminders: false });
    await Application.create({ owner: bob._id, company: 'X', role: 'Y', status: 'applied', appliedDate: applied, followUpDate: TODAY });

    const summary = await runReminders({ now: NOW });
    expect(sent).toHaveLength(0);
    expect(summary.skipped).toBe(1);
  });

  it('skips legacy applications that have no owner instead of crashing', async () => {
    // Inserted directly: bypasses schema validation, like data from before accounts existed.
    await Application.collection.insertOne({ company: 'Orphan', role: 'Intern', status: 'applied', followUpDate: TODAY });
    await make({ followUpDate: TODAY });

    const summary = await runReminders({ now: NOW });
    expect(summary).toMatchObject({ emailsSent: 1, remindersSent: 1, failed: 0 });
    expect(sent[0].text).not.toMatch(/Orphan/);
  });

  it('retries on the next run if sending fails', async () => {
    await make({ followUpDate: TODAY });
    failNext = true;
    const first = await runReminders({ now: NOW });
    expect(first.failed).toBe(1);
    expect(sent).toHaveLength(0);

    await runReminders({ now: NOW });
    expect(sent).toHaveLength(1);
  });

  it('escapes user content in the HTML email', async () => {
    await make({ company: '<script>alert(1)</script>', followUpDate: TODAY });
    await runReminders({ now: NOW });
    expect(sent[0].html).not.toContain('<script>');
    expect(sent[0].html).toContain('&lt;script&gt;');
  });
});

describe('notification endpoints', () => {
  it('sends a test email to the logged-in user', async () => {
    const agent = request.agent(createApp());
    await agent.post('/api/auth/login').send({ email: 'alice@example.com', password: 'wonder123' }).expect(200);
    const res = await agent.post('/api/notifications/test').expect(200);
    expect(res.body.data.sentTo).toBe('alice@example.com');
    expect(sent[0].to).toBe('alice@example.com');
  });

  it('requires login', async () => {
    await request(createApp()).post('/api/notifications/test').expect(401);
  });

  describe('when reminders run on a schedule (deployed app)', () => {
    beforeEach(() => { process.env.DISABLE_REMINDER_JOB = 'true'; });
    afterEach(() => { delete process.env.DISABLE_REMINDER_JOB; });

    const loggedIn = async () => {
      const agent = request.agent(createApp());
      await agent.post('/api/auth/login').send({ email: 'alice@example.com', password: 'wonder123' }).expect(200);
      return agent;
    };

    it('reports scheduled mode in the status', async () => {
      const res = await (await loggedIn()).get('/api/notifications/status').expect(200);
      expect(res.body.data.scheduled).toBe(true);
    });

    it('turns off the manual test email and check, so no reminder is marked sent without an email', async () => {
      const agent = await loggedIn();
      await make({ followUpDate: TODAY });
      await agent.post('/api/notifications/test').expect(409);
      await agent.post('/api/notifications/check').expect(409);
      expect(sent).toHaveLength(0);
      const app = await Application.findOne({});
      expect(app.remindersSent).toHaveLength(0);
    });
  });
});
