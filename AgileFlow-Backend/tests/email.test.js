const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { createEmailService } = require('../src/services/emailService');

// A small mail server on this computer. It accepts one password and keeps what it receives.
async function startMailServer() {
  const mails = [];
  const server = net.createServer((socket) => {
    let data = null;
    socket.write('220 test\r\n');
    let buffer = '';
    socket.on('error', () => {});
    socket.on('data', (chunk) => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        if (data) { if (line === '.') { mails.push(data.join('\n')); data = null; socket.write('250 ok\r\n'); } else data.push(line); continue; }
        if (/^EHLO/i.test(line)) socket.write('250-test\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH PLAIN/i.test(line)) socket.write(Buffer.from(line.split(' ')[2], 'base64').toString().endsWith('\0right') ? '235 ok\r\n' : '535 bad credentials\r\n');
        else if (/^DATA/i.test(line)) { data = []; socket.write('354 go\r\n'); }
        else if (/^QUIT/i.test(line)) socket.end('221 bye\r\n');
        else socket.write('250 ok\r\n');
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { mails, server, port: server.address().port };
}

test('SMTP mode emails the code, and startup reports a wrong password without printing it', async () => {
  const mail = await startMailServer();
  const logs = [];
  const logger = { info: (line) => logs.push(line), error: (line) => logs.push(line) };
  const service = (password) => createEmailService({ logger, config: { nodeEnv: 'development', auth: { emailDeliveryMode: 'smtp', devAuthEmails: true }, smtp: { host: '127.0.0.1', port: mail.port, secure: false, user: 'app@example.test', password, from: 'AgileFlow <app@example.test>' } } });
  assert.equal(await service('right').checkDelivery(), true);
  await service('right').sendPasswordResetEmail({ email: 'alex@example.test', code: '012345', expiresAt: new Date(Date.now() + 600000) });
  assert.match(mail.mails[0], /To: alex@example\.test/);
  assert.match(mail.mails[0], /Subject: 012345 is your AgileFlow code/);
  assert.match(mail.mails[0], /password reset code is 012345\. It works once, for 10 minutes/);
  assert.equal(logs.join().includes('012345'), false, 'a code that is emailed is not printed');
  assert.equal(await service('wrong-secret').checkDelivery(), false);
  await assert.rejects(service('wrong-secret').sendVerificationEmail({ email: 'alex@example.test', code: '012345', expiresAt: new Date() }));
  assert.equal(logs.join().includes('wrong-secret'), false);
  mail.server.close();
});
