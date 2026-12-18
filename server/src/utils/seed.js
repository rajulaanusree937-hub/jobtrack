// Populates the database with sample data: `npm run seed`
require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const Application = require('../models/Application');
const User = require('../models/User');

const DEMO_USER = { name: 'Demo User', email: 'demo@jobtrack.dev', password: 'demo1234' };

// Dates are stored as calendar days (UTC midnight), matching what the form sends.
const day = (offset) => new Date(new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10));
const daysAgo = (n) => day(-n);
const daysAhead = (n) => day(n);

const samples = [
  { company: 'Frigga Cloud', role: 'Software Developer Intern', status: 'interviewing', location: 'Remote', appliedDate: daysAgo(10), followUpDate: daysAhead(2), notes: 'Practical MERN assessment in progress.' },
  { company: 'Acme Corp', role: 'Frontend Intern', status: 'applied', location: 'Bengaluru', appliedDate: daysAgo(5), followUpDate: daysAhead(5) },
  { company: 'Globex', role: 'Backend Intern', status: 'rejected', location: 'Hyderabad', appliedDate: daysAgo(30) },
  { company: 'Initech', role: 'Full Stack Intern', status: 'offer', location: 'Pune', salary: 25000, appliedDate: daysAgo(40) },
  { company: 'Umbrella Labs', role: 'Data Engineering Intern', status: 'wishlist', jobUrl: 'https://example.com/jobs/123' },
];

(async () => {
  await connectDB(process.env.MONGODB_URI);
  await Promise.all([Application.deleteMany({}), User.deleteMany({})]);
  const user = await User.create(DEMO_USER);
  await Application.insertMany(samples.map((s) => ({ ...s, owner: user._id })));
  console.log(`Seeded ${samples.length} applications.`);
  console.log(`Log in with ${DEMO_USER.email} / ${DEMO_USER.password}`);
  await disconnectDB();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
