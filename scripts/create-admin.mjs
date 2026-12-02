import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import readline from 'node:readline/promises';
const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
try {
  const args = new Map();
  for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1]);
  if ([...args.keys()].some(key => !['--name', '--email', '--institution'].includes(key))) throw new Error('Supported options: --name, --email, --institution. Passwords must use the hidden prompt or GATE_ADMIN_PASSWORD.');
  const name = (args.get('--name') ?? await prompt.question('Administrator name: ')).trim();
  const email = (args.get('--email') ?? await prompt.question('Administrator email: ')).trim().toLowerCase();
  const institution = (args.get('--institution') ?? (args.size ? '' : await prompt.question('Institution (blank for central administration): '))).trim();
  let password = process.env.GATE_ADMIN_PASSWORD;
  if (!password) {
    prompt.close();
    process.stdout.write('Administrator password (12–128 characters; hidden): ');
    if (!process.stdin.isTTY) throw new Error('Set GATE_ADMIN_PASSWORD for non-interactive provisioning.');
    password = await new Promise(resolve => {
      let value = ''; process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
      const read = chunk => {
        for (const c of chunk) {
          if (c === '\u0003') { process.stdin.setRawMode(false); process.exit(1); }
          if (c === '\r' || c === '\n') { process.stdin.off('data', read); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write('\n'); resolve(value); return; }
          if (c === '\u007f' || c === '\b') value = value.slice(0, -1); else value += c;
        }
      }; process.stdin.on('data', read);
    });
  }
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) throw new Error('A name, valid email, and password of 12–128 characters are required.');
  const filename = path.resolve(process.env.GATE_DB_PATH || path.join(process.cwd(), '.local', 'gate-pharma.sqlite'));
  mkdirSync(path.dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL,data TEXT NOT NULL)');
  if (db.prepare('SELECT id FROM accounts WHERE email=?').get(email)) throw new Error('This email already exists. Existing accounts are never overwritten by this command.');
  const user = { id: randomUUID(), name, email, institution, role: 'SUPER_ADMIN', status: 'ACTIVE', createdAt: new Date().toISOString(), lastActive: new Date().toISOString() };
  const salt = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO accounts(id,email,password,data) VALUES(?,?,?,?)').run(user.id, email, `${salt}:${scryptSync(password, salt, 64).toString('hex')}`, JSON.stringify(user));
  db.close(); console.log(`Administrator created for ${email}. Sign in through the application.`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { prompt.close(); }
