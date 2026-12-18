// Runs a local MongoDB on port 27017 without installing MongoDB or Docker,
// using the mongod binary that mongodb-memory-server downloads.
// Data is kept in server/.local-db so it survives restarts. Stop with Ctrl+C.
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { MongoBinary } = require('mongodb-memory-server-core');

const PORT = 27017;
const dbPath = path.join(__dirname, '..', '.local-db');

(async () => {
  fs.mkdirSync(dbPath, { recursive: true });
  const binary = await MongoBinary.getPath();

  const mongod = spawn(binary, ['--port', String(PORT), '--bind_ip', '127.0.0.1', '--dbpath', dbPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  // mongod logs JSON lines; show only startup success and errors.
  let ready = false;
  mongod.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (!ready && line.includes('Waiting for connections')) {
        ready = true;
        console.log(`Local MongoDB is running at mongodb://127.0.0.1:${PORT}`);
        console.log('Keep this window open. Press Ctrl+C to stop.');
      } else if (/"s":"(E|F)"/.test(line)) {
        const msg = line.match(/"msg":"([^"]*)"/)?.[1] || line;
        console.error(`MongoDB error: ${msg}`);
      }
    }
  });
  mongod.stderr.on('data', (d) => process.stderr.write(d));

  mongod.on('exit', (code) => {
    console.error(`\nMongoDB stopped (exit code ${code}).`);
    if (!ready) {
      console.error(`Is something else already using port ${PORT}? Is another "npm run db:local" window open?`);
    }
    process.exit(code || 0);
  });

  const stop = () => mongod.kill();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((err) => {
  console.error('Could not start local MongoDB:', err.message);
  process.exit(1);
});
