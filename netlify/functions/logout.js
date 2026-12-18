const { COOKIE } = require('../lib');
exports.handler = async () => ({ statusCode: 302, headers: {
  Location: '/?demo=1', 'Cache-Control': 'no-store',
  'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }, body: '' });
