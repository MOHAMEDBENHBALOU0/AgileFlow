// Runs the real server against a real MySQL server. Skipped unless TEST_DB_PORT is set:
//   TEST_DB_PORT=3306 TEST_DB_USER=root TEST_DB_PASSWORD=... node --test tests/database.integration.test.js
// It only ever uses its own database, agileflow_test, which it creates and drops.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');
const http = require('http');
const { io } = require('socket.io-client');

const DATABASE = 'agileflow_test';
const db = { host: process.env.TEST_DB_HOST || '127.0.0.1', port: Number(process.env.TEST_DB_PORT), user: process.env.TEST_DB_USER || 'root', password: process.env.TEST_DB_PASSWORD || '' };
const PORT = Number(process.env.TEST_PORT || 3098);
const API = `http://127.0.0.1:${PORT}/api`;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(64, 3)]);
const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');

test('database integration', { skip: !process.env.TEST_DB_PORT && 'TEST_DB_PORT is not set', timeout: 90000 }, async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agileflow-test-'));
  const attachmentsDir = path.join(root, 'attachments');
  const imagesDir = path.join(root, 'images');
  const connection = await mysql.createConnection({ ...db, multipleStatements: true });
  let server;

  // Stands in for Expo, so no test ever sends anything to a real phone.
  const pushed = [];
  const deadPhones = new Set();
  const expo = http.createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part;
    const messages = JSON.parse(text);
    pushed.push(...messages);
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ data: messages.map(({ to }, index) => (deadPhones.has(to) ? { status: 'error', message: `"${to}" is not registered`, details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: `receipt-${pushed.length}-${index}` })) }));
  });
  await new Promise((resolve) => { expo.listen(0, '127.0.0.1', resolve); });

  // The schema and migrations name the real database, so the name is replaced before anything runs.
  const runSql = async (file) => connection.query(fs.readFileSync(path.join(__dirname, '../../database', file), 'utf8').replace(/\bagileflow\b/g, DATABASE));
  const count = async (sql, values = []) => Number((await connection.query(`SELECT COUNT(*) AS n FROM ${sql}`, values))[0][0].n);
  const files = (directory) => fs.readdirSync(directory).length;

  async function startServer() {
    // Started from another folder on purpose: it must not depend on the working directory or read .env.
    server = spawn(process.execPath, [path.join(__dirname, '../server.js')], {
      cwd: root,
      env: { ...process.env, NODE_ENV: 'test', PORT: String(PORT), DB_HOST: db.host, DB_PORT: String(db.port), DB_USER: db.user, DB_PASSWORD: db.password, DB_NAME: DATABASE, JWT_SECRET: 'integration-test-only', UPLOAD_DIR: attachmentsDir, IMAGE_UPLOAD_DIR: imagesDir, EMAIL_DELIVERY_MODE: 'console', EXPO_PUSH_API_URL: `http://127.0.0.1:${expo.address().port}` },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await new Promise((resolve, reject) => {
      server.stdout.on('data', (data) => { if (String(data).includes('listening')) resolve(); });
      server.stderr.on('data', () => {});
      server.once('exit', (code) => reject(new Error(`server exited with ${code}`)));
    });
    server.removeAllListeners('exit');
  }
  const stopServer = () => new Promise((resolve) => { server.once('exit', resolve); server.kill(); });

  const call = async (token, method, url, body) => {
    const isForm = body instanceof FormData;
    const response = await fetch(`${API}${url}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) }, body: isForm ? body : body && JSON.stringify(body) });
    return { status: response.status, body: await response.json().catch(() => null) };
  };
  const upload = (token, url, field, content, name, type, fields = {}) => {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => form.append(key, value));
    form.append(field, new Blob([content], { type }), name);
    return call(token, 'POST', url, form);
  };
  const ok = (response) => { assert.ok(response.status < 300, `${response.status} ${JSON.stringify(response.body)}`); return response.body; };

  t.after(async () => {
    if (server && server.exitCode === null) await stopServer();
    await connection.query(`DROP DATABASE IF EXISTS ${DATABASE}`);
    await connection.end();
    expo.close();
    fs.rmSync(root, { recursive: true, force: true });
  });

  await connection.query(`DROP DATABASE IF EXISTS ${DATABASE}`);
  await runSql('agileflow.sql');
  const names = ['Olivia Owner', 'Adam Admin', 'Mia Member', 'Sam Stranger'];
  const hash = await bcrypt.hash('Passw0rd1', 10);
  for (const name of names) await connection.query(`INSERT INTO ${DATABASE}.users (full_name, email, password_hash, is_email_verified) VALUES (?, ?, ?, TRUE)`, [name, `${name.split(' ')[0].toLowerCase()}@example.test`, hash]);
  await startServer();
  const login = async (name) => ok(await call(null, 'POST', '/auth/login', { email: `${name}@example.test`, password: 'Passw0rd1' })).token;
  const [owner, admin, member, stranger] = [await login('olivia'), await login('adam'), await login('mia'), await login('sam')];

  // Builds a workspace that uses every feature, so a deletion has something to leave behind.
  async function buildWorkspace(name) {
    const id = ok(await call(owner, 'POST', '/workspaces', { name })).workspace.id;
    const { joinCode } = ok(await call(owner, 'POST', `/workspaces/${id}/join-codes`, { maxUses: 10 }));
    for (const [token, role] of [[admin, 'Admin'], [member, 'Member']]) {
      ok(await call(token, 'POST', '/workspaces/join-requests', { joinCode }));
      const { requests } = ok(await call(owner, 'GET', `/workspaces/${id}/join-requests`));
      ok(await call(owner, 'POST', `/workspaces/${id}/join-requests/${requests[0].id}/decision`, { decision: 'Approved' }));
      if (role === 'Admin') ok(await call(owner, 'PATCH', `/workspaces/${id}/members/${requests[0].userId}/role`, { role }));
    }
    const members = ok(await call(owner, 'GET', `/workspaces/${id}/members`)).members;
    const memberId = members.find((item) => item.role === 'Member').id;
    const projectId = ok(await call(owner, 'POST', `/workspaces/${id}/projects`, { name: 'Project', status: 'active', priority: 'high', start_date: '2026-12-01', deadline: '2027-01-31' })).project.id;
    const base = `/workspaces/${id}/projects/${projectId}`;
    const taskId = ok(await call(owner, 'POST', `${base}/tasks`, { title: 'Task', description: 'Work', priority: 'High', status: 'To Do', assignee_id: memberId, start_date: '2026-12-01' })).task.id;
    ok(await call(member, 'POST', `${base}/tasks/${taskId}/comments`, { body: 'Hello' }));
    ok(await upload(member, `${base}/tasks/${taskId}/attachments`, 'file', PDF, 'spec.pdf', 'application/pdf'));
    ok(await upload(owner, `/workspaces/${id}/image`, 'image', PNG, 'w.png', 'image/png'));
    ok(await upload(owner, `${base}/image`, 'image', JPG, 'p.jpg', 'image/jpeg'));
    const sprintId = ok(await call(owner, 'POST', `${base}/sprints`, { name: 'Sprint', goal: 'Ship', start_date: '2026-12-01', end_date: '2026-12-14', duration_weeks: 2, status: 'Active' })).sprint.id;
    ok(await call(owner, 'POST', `${base}/sprints/${sprintId}/tasks/${taskId}`));
    const conversation = ok(await call(member, 'GET', `/workspaces/${id}/chat/conversations/group`)).conversation;
    ok(await call(member, 'POST', `/workspaces/${id}/chat/conversations/${conversation.id}/messages`, { content: 'Hi all' }));
    return { id, projectId, taskId, memberId, base, conversationId: conversation.id, joinCode };
  }

  const kept = await buildWorkspace('Kept');
  const doomed = await buildWorkspace('Doomed');
  const attachments = `${kept.base}/tasks/${kept.taskId}/attachments`;

  await t.test('migration 007 can be applied to an older database and run twice', async () => {
    await connection.query(`ALTER TABLE ${DATABASE}.users DROP COLUMN avatar_url`);
    await runSql('migrations/007_user_avatar.sql');
    await runSql('migrations/007_user_avatar.sql');
    assert.equal(await count("INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = 'avatar_url'", [DATABASE]), 1);
  });

  await t.test('migration 008 upgrades an older database without changing its dates, and runs twice', async () => {
    await connection.query(`ALTER TABLE ${DATABASE}.tasks DROP COLUMN completed_at`);
    await connection.query(`ALTER TABLE ${DATABASE}.sprints DROP COLUMN completed_at, DROP COLUMN final_task_count, DROP COLUMN final_done_count`);
    await connection.query(`UPDATE ${DATABASE}.tasks SET status = 'Done', updated_at = '2026-12-05 10:00:00' WHERE id = ?`, [doomed.taskId]);
    await connection.query(`UPDATE ${DATABASE}.sprints SET status = 'Completed', updated_at = '2026-12-14 10:00:00' WHERE project_id = ?`, [doomed.projectId]);
    await runSql('migrations/008_scrum_statistics.sql');
    await runSql('migrations/008_scrum_statistics.sql');
    assert.equal(await count(`${DATABASE}.tasks WHERE id = ? AND completed_at = '2026-12-05 10:00:00' AND updated_at = completed_at`, [doomed.taskId]), 1);
    assert.equal(await count(`${DATABASE}.sprints WHERE project_id = ? AND completed_at = '2026-12-14 10:00:00' AND updated_at = completed_at AND final_task_count = 1 AND final_done_count = 1`, [doomed.projectId]), 1);
    assert.equal(await count(`${DATABASE}.tasks WHERE status <> 'Done' AND completed_at IS NOT NULL`), 0);
  });

  await t.test('a sprint can be completed, its open tasks replanned, and its statistics read', async () => {
    const base = ok(await call(owner, 'POST', '/workspaces', { name: 'Scrum' })).workspace;
    const project = ok(await call(owner, 'POST', `/workspaces/${base.id}/projects`, { name: 'P', status: 'active', priority: 'high', start_date: '2026-12-01', deadline: '2027-01-31' })).project.id;
    const url = `/workspaces/${base.id}/projects/${project}`;
    const ownerId = ok(await call(owner, 'GET', `/workspaces/${base.id}/members`)).members[0].id;
    const today = (await connection.query("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS d, DATE_FORMAT(CURRENT_DATE + INTERVAL 6 DAY, '%Y-%m-%d') AS e"))[0][0];
    const tasks = [];
    for (const title of ['A', 'B', 'C']) tasks.push(ok(await call(owner, 'POST', `${url}/tasks`, { title, description: '', priority: 'Low', status: 'To Do', assignee_id: ownerId, start_date: today.d })).task.id);
    const start = async (name) => ok(await call(owner, 'POST', `${url}/sprints`, { name, start_date: today.d, end_date: today.e, duration_weeks: 1, status: 'Active' })).sprint.id;
    const first = await start('One');
    for (const id of tasks) ok(await call(owner, 'POST', `${url}/sprints/${first}/tasks/${id}`));
    const setStatus = async (id, status) => ok(await call(owner, 'PATCH', `${url}/tasks/${id}`, { status }));
    await setStatus(tasks[0], 'Done'); await setStatus(tasks[1], 'Done'); await setStatus(tasks[1], 'In Review');
    assert.equal(await count(`${DATABASE}.tasks WHERE id IN (?) AND completed_at IS NOT NULL`, [tasks]), 1, 'reopening clears the completion time');
    let { statistics } = ok(await call(owner, 'GET', `${url}/statistics`));
    assert.deepEqual(statistics.burndown.slice(0, 3).map((point) => point.remaining), [3, 2, null]);
    assert.equal(statistics.burndown.length, 8);
    assert.deepEqual(statistics.members.map((item) => [item.taskCount, item.completedTaskCount, item.activeTaskCount]), [[3, 1, 1]]);

    const closed = await Promise.all([1, 2].map(() => call(owner, 'PATCH', `${url}/sprints/${first}`, { status: 'Completed' })));
    assert.deepEqual(closed.map((item) => item.status).sort(), [200, 409], 'a double tap completes it once');
    assert.equal(ok(await call(owner, 'GET', `${url}/sprints/${first}/review`)).review.remaining_tasks, 2);
    const second = await start('Two');
    ok(await call(owner, 'POST', `${url}/sprints/${second}/tasks/${tasks[1]}`));
    await setStatus(tasks[0], 'To Do');
    ok(await call(owner, 'POST', `${url}/sprints/${second}/tasks/${tasks[0]}`));
    statistics = ok(await call(owner, 'GET', `${url}/statistics?sprintId=${first}`)).statistics;
    assert.deepEqual([statistics.sprint.taskCount, statistics.sprint.completedTaskCount], [3, 1]);
    assert.deepEqual(statistics.velocity, { sprints: [{ id: first, name: 'One', planned: 3, completed: 1 }], average: 1 });
    assert.equal((await call(stranger, 'GET', `${url}/statistics`)).status, 404);
    ok(await call(owner, 'DELETE', `/workspaces/${base.id}`));
  });

  await t.test('migration 009 upgrades an older database twice, and codes work on MySQL', async () => {
    for (const table of ['email_verifications', 'password_resets']) await connection.query(`ALTER TABLE ${DATABASE}.${table} DROP COLUMN attempts`);
    await runSql('migrations/009_auth_codes.sql');
    await runSql('migrations/009_auth_codes.sql');
    const { createAuthService } = require('../src/services/authService');
    const { createAuthRepository } = require('../src/models/authModel');
    const pool = mysql.createPool({ ...db, database: DATABASE });
    t.after(() => pool.end());
    const sent = [];
    const keep = async (details) => sent.push(details);
    const auth = createAuthService({ repository: createAuthRepository(pool), emailService: { sendVerificationEmail: keep, sendPasswordResetEmail: keep } });
    const email = 'codes@example.test';
    await auth.register({ fullName: 'Codes', email, password: 'Passw0rd1' });
    const wrong = { email, code: sent[0].code === '000000' ? '000001' : '000000' };
    await assert.rejects(auth.verifyEmail(wrong), { code: 'INVALID_CODE' });
    assert.equal(await count(`${DATABASE}.email_verifications WHERE attempts = 1`), 1, 'a wrong attempt is saved');
    await auth.verifyEmail(sent[0]);
    await assert.rejects(auth.verifyEmail(sent[0]), { code: 'INVALID_CODE' });
    await Promise.all([1, 2, 3].map(() => auth.forgotPassword({ email })));
    assert.equal(sent.length, 2, 'three quick requests send one email');
    await Promise.all(Array.from({ length: 8 }, () => auth.resetPassword({ ...wrong, code: sent[1].code === '000000' ? '000001' : '000000', password: 'Passw0rd2' }).catch(() => {})));
    assert.equal(await count(`${DATABASE}.password_resets WHERE attempts = 5`), 1, 'parallel guesses stop at five');
    await assert.rejects(auth.resetPassword({ email, code: sent[1].code, password: 'Passw0rd2' }), { code: 'INVALID_CODE' });
    await connection.query(`UPDATE ${DATABASE}.password_resets SET created_at = created_at - INTERVAL 2 MINUTE`);
    await auth.forgotPassword({ email });
    await auth.resetPassword({ email, code: sent[2].code, password: 'Passw0rd2' });
    assert.ok((await auth.login({ email, password: 'Passw0rd2' })).token);
  });

  const documents = [
    ['report.pdf', 'application/pdf', PDF], ['photo.png', 'image/png', PNG], ['photo.jpg', 'image/jpg', JPG], ['photo.jpeg', 'image/jpeg', JPG],
    ['letter.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ZIP], ['sheet.xlsx', 'application/octet-stream', ZIP],
    ['deck.pptx', 'application/zip', ZIP], ['notes.txt', 'text/plain', Buffer.from('héllo')], ['data.csv', 'text/comma-separated-values', Buffer.from('a,b\n1,2')],
    ['Q4 report #2 (100% final) & more.pdf', 'application/pdf', PDF], ['Résumé été 日本.pdf', 'application/pdf', PDF]
  ];
  const stored = [];
  await t.test('uploads and downloads every supported type and awkward file names unchanged', async () => {
    for (const [name, type, content] of documents) {
      // The phone sends a cached copy with a generated name and the real name beside it.
      const { attachment } = ok(await upload(member, attachments, 'file', content, `0f9c1b2a${path.extname(name)}`, type, { file_name: name }));
      assert.equal(attachment.fileName, name);
      stored.push([attachment.id, name, content]);
    }
    // Clients that only send the multipart name keep working, accents included.
    assert.equal(ok(await upload(member, attachments, 'file', PDF, 'Déjà vu.pdf', 'application/pdf')).attachment.fileName, 'Déjà vu.pdf');
  });

  const assertDownloads = async () => {
    for (const [id, name, content] of stored) {
      const response = await fetch(`${API}${attachments}/${id}/download`, { headers: { Authorization: `Bearer ${member}` } });
      assert.equal(response.status, 200, name);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), content, name);
    }
  };
  await t.test('files are still there after the server restarts', async () => {
    await assertDownloads();
    await stopServer();
    await startServer();
    await assertDownloads();
  });

  await t.test('accepts a file at the size limit and explains a larger one', async () => {
    const limit = 10 * 1024 * 1024;
    assert.equal(ok(await upload(member, attachments, 'file', Buffer.alloc(limit, 65), 'big.txt', 'text/plain')).attachment.fileSize, limit);
    const refused = await upload(member, attachments, 'file', Buffer.alloc(limit + 1, 65), 'bigger.txt', 'text/plain');
    assert.deepEqual([refused.status, refused.body.code], [413, 'FILE_TOO_LARGE']);
  });

  await t.test('refuses wrong content, renamed types and people without access', async () => {
    const before = files(attachmentsDir);
    assert.equal((await upload(member, attachments, 'file', PDF, 'fake.png', 'image/png')).status, 422);
    assert.equal((await upload(member, attachments, 'file', PDF, 'a.pdf', 'application/pdf', { file_name: 'a.exe' })).status, 422);
    assert.equal(files(attachmentsDir), before);
    const url = `${attachments}/${stored[0][0]}/download`;
    assert.equal((await call(null, 'GET', url)).status, 401);
    assert.ok([403, 404].includes((await call(stranger, 'GET', url)).status));
    assert.equal((await call(owner, 'GET', url.replace(`/workspaces/${kept.id}/`, `/workspaces/${doomed.id}/`))).status, 404);
    assert.equal((await upload(stranger, attachments, 'file', PDF, 'a.pdf', 'application/pdf')).status >= 400, true);
    // A metadata record cannot be used to reach, or later delete, somebody else's file.
    const [[row]] = await connection.query(`SELECT storage_key FROM ${DATABASE}.attachments WHERE id = ?`, [stored[0][0]]);
    assert.equal((await call(owner, 'POST', `${doomed.base}/tasks/${doomed.taskId}/attachments`, { file_name: 'x.pdf', mime_type: 'application/pdf', storage_key: row.storage_key })).status, 422);
  });

  await t.test('profile photo is stored, replaced and returned with every identity', async () => {
    const before = files(imagesDir);
    const first = ok(await upload(member, '/users/me/avatar', 'image', PNG, 'me.png', 'image/png')).user.avatarUrl;
    const second = ok(await upload(member, '/users/me/avatar', 'image', JPG, 'me.jpg', 'image/jpeg')).user.avatarUrl;
    assert.notEqual(first, second);
    assert.equal(files(imagesDir), before + 1);
    assert.equal((await fetch(API.replace('/api', first))).status, 404);
    assert.equal((await fetch(API.replace('/api', second))).status, 200);
    // A refused upload keeps the current photo.
    assert.equal((await upload(member, '/users/me/avatar', 'image', PDF, 'me.png', 'image/png')).status, 422);
    assert.equal((await upload(member, '/users/me/avatar', 'image', PDF, 'me.pdf', 'application/pdf')).status, 422);
    assert.equal((await upload(member, '/users/me/avatar', 'image', Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]), 'me.png', 'image/png')).status, 413);
    assert.equal((await upload(null, '/users/me/avatar', 'image', PNG, 'me.png', 'image/png')).status, 401);
    assert.equal(files(imagesDir), before + 1);
    assert.equal(ok(await call(member, 'GET', '/users/me')).user.avatarUrl, second);
    assert.equal(ok(await call(null, 'POST', '/auth/login', { email: 'mia@example.test', password: 'Passw0rd1' })).user.avatarUrl, second);
    assert.equal(ok(await call(owner, 'GET', `/workspaces/${kept.id}/members`)).members.find((item) => item.id === kept.memberId).avatarUrl, second);
    assert.equal(ok(await call(owner, 'GET', `${kept.base}/tasks`)).tasks[0].assignee.avatarUrl, second);
    assert.equal(ok(await call(owner, 'GET', `${kept.base}/tasks/${kept.taskId}/comments`)).comments[0].authorAvatarUrl, second);
    assert.equal(ok(await call(owner, 'GET', `/workspaces/${kept.id}/chat/conversations/${kept.conversationId}/messages`)).messages[0].senderAvatarUrl, second);
  });

  await t.test('renewing a join code returns the new code', async () => {
    const { joinCodes } = ok(await call(owner, 'GET', `/workspaces/${kept.id}/join-codes`));
    assert.match(ok(await call(owner, 'POST', `/workspaces/${kept.id}/join-codes/${joinCodes[0].id}/renew`, {})).joinCode, /^[A-Z0-9]{6,}$/);
  });

  // Opens a socket and records everything it receives.
  async function connectSocket(token) {
    const socket = io(`http://127.0.0.1:${PORT}`, { auth: { token }, transports: ['websocket'], reconnection: false });
    const received = [];
    socket.onAny((event, payload) => received.push([event, payload]));
    await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); });
    return { socket, names: () => received.map(([event]) => event), clear: () => received.splice(0), ask: (event, payload) => socket.timeout(5000).emitWithAck(event, payload) };
  }
  const userIdOf = async (name) => (await connection.query(`SELECT id FROM ${DATABASE}.users WHERE email = ?`, [`${name}@example.test`]))[0][0].id;

  await t.test('the same person can be refused, removed and accepted again without errors or duplicates', async () => {
    const id = ok(await call(owner, 'POST', '/workspaces', { name: 'Rejoin' })).workspace.id;
    const newCode = async () => ok(await call(owner, 'POST', `/workspaces/${id}/join-codes`, { maxUses: 20 })).joinCode;
    const [codeA, codeB] = [await newCode(), await newCode()];
    const strangerId = await userIdOf('sam');
    const submit = (joinCode = codeA) => call(stranger, 'POST', '/workspaces/join-requests', { joinCode });
    const pending = async () => ok(await call(owner, 'GET', `/workspaces/${id}/join-requests`)).requests;
    const decide = (requestId, decision, token = owner) => call(token, 'POST', `/workspaces/${id}/join-requests/${requestId}/decision`, { decision });
    const conflict = (response, code) => assert.deepEqual([response.status, response.body.code], [409, code]);
    const members = () => count(`${DATABASE}.workspace_members WHERE workspace_id = ? AND user_id = ?`, [id, strangerId]);

    // Refused twice, on two requests. Each refused request stays closed.
    for (let round = 0; round < 2; round += 1) {
      ok(await submit());
      conflict(await submit(), 'REQUEST_ALREADY_PENDING');
      const [request] = await pending();
      assert.equal((await decide(request.id, 'Rejected')).status, 200, `refusal ${round + 1}`);
      conflict(await decide(request.id, 'Rejected'), 'REQUEST_ALREADY_DECIDED');
      conflict(await decide(request.id, 'Approved'), 'REQUEST_ALREADY_DECIDED');
      assert.equal(await members(), 0);
      assert.equal((await pending()).length, 0);
    }

    // Accepted, removed and accepted again, always as a plain Member.
    for (let round = 0; round < 3; round += 1) {
      ok(await submit());
      const [request] = await pending();
      assert.ok([403, 404].includes((await decide(request.id, 'Approved', stranger)).status), 'nobody accepts their own request');
      assert.equal((await decide(request.id, 'Approved')).status, 200, `acceptance ${round + 1}`);
      conflict(await decide(request.id, 'Approved'), 'REQUEST_ALREADY_DECIDED');
      conflict(await decide(request.id, 'Rejected'), 'REQUEST_ALREADY_DECIDED');
      conflict(await submit(), 'ALREADY_MEMBER');
      assert.equal(await members(), 1);
      assert.equal(ok(await call(stranger, 'GET', `/workspaces/${id}`)).workspace.id, id);
      assert.equal(await count(`${DATABASE}.workspace_members WHERE workspace_id = ? AND user_id = ? AND role = 'Member'`, [id, strangerId]), 1);
      ok(await call(owner, 'PATCH', `/workspaces/${id}/members/${strangerId}/role`, { role: 'Admin' }));
      ok(await call(owner, 'DELETE', `/workspaces/${id}/members/${strangerId}`));
      assert.equal((await call(owner, 'DELETE', `/workspaces/${id}/members/${strangerId}`)).status, 404);
      assert.equal((await call(stranger, 'GET', `/workspaces/${id}`)).status, 404);
    }

    // The same actions at the same moment.
    const submitted = await Promise.all([submit(codeA), submit(codeB)]);
    assert.deepEqual(submitted.map((item) => item.status).sort(), [201, 409]);
    const [last] = await pending();
    const decided = await Promise.all([decide(last.id, 'Approved'), decide(last.id, 'Rejected'), decide(last.id, 'Approved')]);
    assert.deepEqual(decided.map((item) => item.status).sort(), [200, 409, 409]);
    assert.equal((await pending()).length, 0);
    ok(await call(owner, 'DELETE', `/workspaces/${id}`));
  });

  await t.test('a removed member stops receiving live events at once, and gets them back when accepted again', async () => {
    const id = ok(await call(owner, 'POST', '/workspaces', { name: 'Live' })).workspace.id;
    const { joinCode } = ok(await call(owner, 'POST', `/workspaces/${id}/join-codes`, { maxUses: 20 }));
    const accept = async (token) => {
      ok(await call(token, 'POST', '/workspaces/join-requests', { joinCode }));
      const [request] = ok(await call(owner, 'GET', `/workspaces/${id}/join-requests`)).requests;
      ok(await call(owner, 'POST', `/workspaces/${id}/join-requests/${request.id}/decision`, { decision: 'Approved' }));
    };
    await accept(member); await accept(stranger);
    const [memberId, strangerId] = [await userIdOf('mia'), await userIdOf('sam')];
    const projectId = ok(await call(owner, 'POST', `/workspaces/${id}/projects`, { name: 'Live', status: 'active', priority: 'low', start_date: '2026-12-01' })).project.id;
    const tasks = `/workspaces/${id}/projects/${projectId}/tasks`;
    const taskId = ok(await call(owner, 'POST', tasks, { title: 'Secret plan', description: '', priority: 'Low', status: 'To Do', assignee_id: memberId, start_date: '2026-12-01' })).task.id;
    const group = { workspaceId: id, conversationId: ok(await call(owner, 'GET', `/workspaces/${id}/chat/conversations/group`)).conversation.id };
    const direct = { workspaceId: id, conversationId: ok(await call(owner, 'POST', `/workspaces/${id}/chat/conversations/private`, { user_id: memberId })).conversation.id };
    const memberNotifications = () => count(`${DATABASE}.notifications WHERE recipient_user_id = ? AND workspace_id = ?`, [memberId, id]);

    const [a, b, c] = [await connectSocket(owner), await connectSocket(member), await connectSocket(stranger)];
    try {
      const joinAll = async (client, conversations) => {
        for (const conversation of conversations) assert.equal((await client.ask('chat:join', conversation)).ok, true);
        assert.equal((await client.ask('task:workspace_join', { workspaceId: id })).ok, true);
      };
      await joinAll(a, [group, direct]); await joinAll(b, [group, direct]); await joinAll(c, [group]);
      // One of everything a workspace sends live. The last call answers after all of it was sent.
      const activity = async (status) => {
        [a, b, c].forEach((client) => client.clear());
        a.socket.emit('chat:typing', { ...group, isTyping: true });
        assert.equal((await a.ask('chat:send', { ...group, content: 'For members only' })).ok, true);
        assert.equal((await a.ask('chat:send', { ...direct, content: 'Just for you' })).ok, true);
        ok(await call(owner, 'PATCH', `${tasks}/${taskId}`, { status }));
        ok(await call(owner, 'POST', `${tasks}/${taskId}/comments`, { body: 'Private comment' }));
        // A socket keeps its order, so an answer proves that earlier events have arrived.
        for (const client of [a, b, c]) await client.ask('chat:join', { workspaceId: id, conversationId: 0 });
        return [b.names(), c.names()];
      };
      const live = ['chat:message', 'chat:typing', 'task:comment_added', 'task:updated'];
      const seen = (names) => live.filter((name) => names.includes(name));

      let [removed, colleague] = await activity('In Progress');
      assert.deepEqual([seen(removed), seen(colleague)], [live, live]);

      ok(await call(owner, 'DELETE', `/workspaces/${id}/members/${memberId}`));
      await b.ask('chat:join', group);
      assert.deepEqual(b.names().slice(-1), ['workspace:member_removed'], 'their app is told');
      const before = await memberNotifications();
      [removed, colleague] = await activity('In Review');
      assert.deepEqual(removed, [], 'nothing from the workspace reaches a removed member');
      assert.deepEqual(seen(colleague), live, 'other members still receive everything');
      assert.equal(await memberNotifications(), before, 'no notification quotes the workspace either');
      assert.equal(b.socket.connected, true);
      assert.equal((await b.ask('chat:join', group)).ok, false);
      assert.equal((await b.ask('chat:send', { ...group, content: 'Still here?' })).ok, false);
      assert.equal((await b.ask('task:workspace_join', { workspaceId: id })).ok, false);

      // Asking to join is not enough: access returns only with the acceptance.
      ok(await call(member, 'POST', '/workspaces/join-requests', { joinCode }));
      assert.equal((await b.ask('chat:join', group)).ok, false);
      const [request] = ok(await call(owner, 'GET', `/workspaces/${id}/join-requests`)).requests;
      ok(await call(owner, 'POST', `/workspaces/${id}/join-requests/${request.id}/decision`, { decision: 'Approved' }));
      await joinAll(b, [group, direct]);
      [removed, colleague] = await activity('To Do');
      assert.deepEqual([seen(removed), seen(colleague)], [live, live]);

      // Leaving by yourself ends access the same way.
      ok(await call(stranger, 'POST', `/workspaces/${id}/leave`));
      [removed, colleague] = await activity('Done');
      assert.deepEqual([seen(removed), colleague], [live, []]);
      assert.equal(await count(`${DATABASE}.workspace_members WHERE workspace_id = ? AND user_id = ?`, [id, strangerId]), 0);
    } finally { [a, b, c].forEach((client) => client.socket.disconnect()); }
    ok(await call(owner, 'DELETE', `/workspaces/${id}`));
  });

  await t.test('a push reaches the right phones only, and dead or signed-out phones are dropped', async () => {
    const id = ok(await call(owner, 'POST', '/workspaces', { name: 'Push' })).workspace.id;
    const { joinCode } = ok(await call(owner, 'POST', `/workspaces/${id}/join-codes`, { maxUses: 20 }));
    const [memberId, strangerId] = [await userIdOf('mia'), await userIdOf('sam')];
    const phone = (name) => `ExponentPushToken[${name}]`;
    const register = (token, name, platform = 'android') => call(token, 'POST', '/notifications/push-tokens', { token: phone(name), platform });
    const active = async (userId) => (await connection.query(`SELECT token FROM ${DATABASE}.notification_push_tokens WHERE user_id = ? AND is_active = TRUE ORDER BY token`, [userId]))[0].map((row) => row.token);
    // Pushes leave after the answer, so wait until the expected number has arrived, then make sure no more follow.
    const pushes = async (expected) => {
      for (let tries = 0; pushed.length < expected && tries < 100; tries += 1) await new Promise((resolve) => { setTimeout(resolve, 20); });
      await new Promise((resolve) => { setTimeout(resolve, 100); });
      return pushed.splice(0).map(({ to, data, channelId }) => [to, data.type, channelId]).sort();
    };
    await pushes(0);

    assert.equal((await register(null, 'x')).status, 401);
    assert.equal((await call(member, 'POST', '/notifications/push-tokens', { token: 'not-a-token', platform: 'ios' })).status, 422);
    assert.equal((await register(member, 'x', 'windows')).status, 422);
    for (const [token, name, platform] of [[owner, 'olivia'], [member, 'mia-android'], [member, 'mia-iphone', 'ios'], [stranger, 'sam'], [member, 'mia-android']]) ok(await register(token, name, platform));
    assert.deepEqual(await active(memberId), [phone('mia-android'), phone('mia-iphone')], 'registering twice keeps one row');

    ok(await call(member, 'POST', '/workspaces/join-requests', { joinCode }));
    const [request] = ok(await call(owner, 'GET', `/workspaces/${id}/join-requests`)).requests;
    ok(await call(owner, 'POST', `/workspaces/${id}/join-requests/${request.id}/decision`, { decision: 'Approved' }));
    assert.deepEqual(await pushes(2), [[phone('mia-android'), 'join_request_accepted', 'default'], [phone('mia-iphone'), 'join_request_accepted', 'default']]);

    const conversationId = ok(await call(owner, 'GET', `/workspaces/${id}/chat/conversations/group`)).conversation.id;
    const say = async (content) => ok(await call(owner, 'POST', `/workspaces/${id}/chat/conversations/${conversationId}/messages`, { content }));
    deadPhones.add(phone('mia-iphone'));
    await say('Hello');
    assert.deepEqual(await pushes(2), [[phone('mia-android'), 'chat_message_received', 'messages'], [phone('mia-iphone'), 'chat_message_received', 'messages']], 'neither the sender nor a stranger');
    assert.deepEqual(await active(memberId), [phone('mia-android')], 'the phone Expo no longer knows is dropped');

    // An open conversation needs no push, until it is left.
    const reader = await connectSocket(member);
    try {
      assert.equal((await reader.ask('chat:join', { workspaceId: id, conversationId })).ok, true);
      await say('You are reading this');
      assert.deepEqual(await pushes(0), []);
      reader.socket.emit('chat:leave', { conversationId });
      await reader.ask('chat:join', { workspaceId: id, conversationId: 0 });
      await say('You are not reading this');
      assert.equal((await pushes(1)).length, 1);
    } finally { reader.socket.disconnect(); }

    // Somebody else signs in on the same phone: it must stop receiving for the previous person.
    ok(await register(stranger, 'mia-android'));
    assert.deepEqual([await active(memberId), await active(strangerId)], [[], [phone('mia-android'), phone('sam')]]);
    ok(await call(member, 'DELETE', '/notifications/push-tokens', { token: phone('sam') }));
    assert.equal((await active(strangerId)).length, 2, 'nobody can sign out the phone of somebody else');
    ok(await call(stranger, 'DELETE', '/notifications/push-tokens', { token: phone('mia-android') }));
    assert.deepEqual(await active(strangerId), [phone('sam')]);

    // A late receipt must not end a registration that is newer than the message it is about.
    const { createNotificationRepository } = require('../src/models/notificationModel');
    const repository = createNotificationRepository({ execute: async (sql, values) => { await connection.query(`USE ${DATABASE}`); return connection.execute(sql, values); } });
    await repository.deactivatePushToken(strangerId, phone('sam'), 900);
    assert.deepEqual(await active(strangerId), [phone('sam')]);
    await connection.query(`UPDATE ${DATABASE}.notification_push_tokens SET last_seen_at = CURRENT_TIMESTAMP - INTERVAL 1 HOUR WHERE token = ?`, [phone('sam')]);
    await repository.deactivatePushToken(strangerId, phone('sam'), 900);
    assert.deepEqual(await active(strangerId), []);

    ok(await register(member, 'mia-android'));
    ok(await call(owner, 'DELETE', `/workspaces/${id}/members/${memberId}`));
    await say('Members only');
    assert.deepEqual(await pushes(0), [], 'a removed member gets nothing');
    ok(await call(owner, 'DELETE', `/workspaces/${id}`));
  });

  await t.test('only an owner or admin can delete a workspace', async () => {
    assert.equal((await call(null, 'DELETE', `/workspaces/${doomed.id}`)).status, 401);
    assert.equal((await call(member, 'DELETE', `/workspaces/${doomed.id}`)).status, 403);
    assert.ok([403, 404].includes((await call(stranger, 'DELETE', `/workspaces/${doomed.id}`)).status));
    assert.equal(await count(`${DATABASE}.workspaces WHERE id = ?`, [doomed.id]), 1);
  });

  await t.test('deleting a workspace removes its rows and files and nothing else', async () => {
    // The kept workspace points at the same picture, so that file has to survive.
    const shared = ok(await call(owner, 'GET', `/workspaces/${doomed.id}`)).workspace.imageUrl;
    await connection.query(`UPDATE ${DATABASE}.projects SET image_url = ? WHERE id = ?`, [`http://192.168.1.5:3000${shared}`, kept.projectId]);
    const tables = ['workspaces', 'workspace_members', 'join_codes', 'join_requests', 'projects', 'tasks', 'comments', 'attachments', 'sprints', 'sprint_tasks', 'chat_conversations', 'chat_messages', 'notifications', 'users'];
    const [existing] = await connection.query('SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ?', [DATABASE]);
    const present = tables.filter((name) => existing.some((row) => row.name === name));
    assert.ok(present.length >= 12, `only found ${present.join(', ')}`);
    const keptRows = {};
    const own = {
      workspaces: 'id = ?', workspace_members: 'workspace_id = ?', join_codes: 'workspace_id = ?', join_requests: 'workspace_id = ?', projects: 'workspace_id = ?', chat_conversations: 'workspace_id = ?', notifications: 'workspace_id = ?',
      tasks: 'project_id = ?', sprints: 'project_id = ?', comments: 'task_id = ?', attachments: 'task_id = ?', sprint_tasks: 'task_id = ?', chat_messages: 'conversation_id = ?', users: '1 = 1 OR id = ?'
    };
    const keyOf = (name, workspace) => (/task_id/.test(own[name]) ? workspace.taskId : /project_id/.test(own[name]) ? workspace.projectId : /conversation_id/.test(own[name]) ? workspace.conversationId : workspace.id);
    for (const name of present) {
      keptRows[name] = await count(`${DATABASE}.${name} WHERE ${own[name]}`, [keyOf(name, kept)]);
      assert.ok(await count(`${DATABASE}.${name} WHERE ${own[name]}`, [keyOf(name, doomed)]) > 0, `${name} had nothing to delete`);
    }
    const attachmentFiles = files(attachmentsDir);
    const imageFiles = files(imagesDir);

    const socket = io(`http://127.0.0.1:${PORT}`, { auth: { token: member }, transports: ['websocket'], reconnection: false });
    await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); });
    const announced = new Promise((resolve) => { socket.once('workspace:deleted', resolve); });

    ok(await call(admin, 'DELETE', `/workspaces/${doomed.id}`));

    assert.equal((await announced).workspaceId, doomed.id);
    socket.disconnect();
    for (const name of present) {
      if (name !== 'users') assert.equal(await count(`${DATABASE}.${name} WHERE ${own[name]}`, [keyOf(name, doomed)]), 0, `${name} left orphans`);
      assert.equal(await count(`${DATABASE}.${name} WHERE ${own[name]}`, [keyOf(name, kept)]), keptRows[name], `${name} of the other workspace changed`);
    }
    assert.equal(files(attachmentsDir), attachmentFiles - 1);
    assert.equal(files(imagesDir), imageFiles - 1);
    assert.equal((await fetch(API.replace('/api', shared))).status, 200);
    await assertDownloads();
    assert.equal((await call(owner, 'GET', `/workspaces/${doomed.id}`)).status >= 403, true);
    assert.equal((await call(owner, 'DELETE', `/workspaces/${doomed.id}`)).status >= 403, true);
  });

  await t.test('deleting a task removes its attachment files', async () => {
    ok(await call(owner, 'DELETE', `${kept.base}/tasks/${kept.taskId}`));
    assert.equal(files(attachmentsDir), 0);
  });
});
