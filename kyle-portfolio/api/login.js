import { passwordMatches, issueToken, send, fail } from './_lib.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
    const { password } = req.body || {};
    if (!passwordMatches(password)) {
      await new Promise((r) => setTimeout(r, 800)); // slow down guessing
      return send(res, 401, { error: 'Wrong password' });
    }
    send(res, 200, { token: issueToken() });
  } catch (err) {
    fail(res, err);
  }
}
