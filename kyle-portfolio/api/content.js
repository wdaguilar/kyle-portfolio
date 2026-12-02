// Returns the latest content.json straight from GitHub, so the editor never
// loads an older copy while Vercel is still redeploying a previous save.
import { requireAuth, gh, branch, send, fail } from './_lib.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'GET') return send(res, 405, { error: 'Use GET' });
    requireAuth(req);
    const file = await gh(`/contents/content.json?ref=${encodeURIComponent(branch())}`);
    const content = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
    send(res, 200, { content });
  } catch (err) {
    fail(res, err);
  }
}
