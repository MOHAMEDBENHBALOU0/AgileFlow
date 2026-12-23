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

  // The schema and migrations name the real database, so the name is replaced before anything runs.
  const runSql = async (file) => connection.query(fs.readFileSync(path.join(__dirname, '../../database', file), 'utf8').replace(/\bagileflow\b/g, DATABASE));
  const count = async (sql, values = []) => Number((await connection.query(`SELECT COUNT(*) AS n FROM ${sql}`, values))[0][0].n);
  const files = (directory) => fs.readdirSync(directory).length;

  async function startServer() {
    // Started from another folder on purpose: it must not depend on the working directory or read .env.
    server = spawn(process.execPath, [path.join(__dirname, '../server.js')], {
      cwd: root,
      env: { ...process.env, NODE_ENV: 'test', PORT: String(PORT), DB_HOST: db.host, DB_PORT: String(db.port), DB_USER: db.user, DB_PASSWORD: db.password, DB_NAME: DATABASE, JWT_SECRET: 'integration-test-only', UPLOAD_DIR: attachmentsDir, IMAGE_UPLOAD_DIR: imagesDir, EMAIL_DELIVERY_MODE: 'console' },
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
