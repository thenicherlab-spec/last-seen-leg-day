const crypto = require('node:crypto');
const { CLIENT_ID, redirectUri } = require('../lib');
exports.handler = async (event) => {
  const state = crypto.randomBytes(24).toString('base64url');
  const url = 'https://hevy.com/oauth/authorize?' + new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: redirectUri(event), state });
  return { statusCode: 302, headers: {
    Location: url,
    'Set-Cookie': `lastseen_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    'Cache-Control': 'no-store' }, body: '' };
};
