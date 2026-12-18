const { cookies, tokenRequest, sessionCookie } = require('../lib');
exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const fail = (e) => ({ statusCode: 302, headers: { Location: '/?error=' + encodeURIComponent(e) }, body: '' });
  if (q.error) return fail(q.error);
  if (!q.code) return fail('no_code');
  const expected = cookies(event).lastseen_state;
  if (!expected || q.state !== expected) return fail('state_mismatch');
  try {
    const t = await tokenRequest({ grant_type: 'authorization_code', code: q.code });
    const session = { access_token: t.access_token, refresh_token: t.refresh_token,
      expires_at: Date.now() + (t.expires_in || 3600) * 1000,
      user_id: t.user_id, username: t.username, profile_pic: t.profile_pic || null };
    return { statusCode: 302, headers: { Location: '/', 'Cache-Control': 'no-store' },
      multiValueHeaders: { 'Set-Cookie': [sessionCookie(session),
        'lastseen_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'] }, body: '' };
  } catch (e) { console.error(e.message); return fail('token_exchange_failed'); }
};
