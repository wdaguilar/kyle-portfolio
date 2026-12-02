// Saves the edited content (and any uploaded images / CV) as ONE commit to the
// GitHub repo. Vercel sees the commit and redeploys the site automatically.
import { requireAuth, gh, branch, send, fail } from './_lib.js';

const FILE_RE = /^uploads\/[a-z0-9][a-z0-9-]{0,80}\.(jpg|jpeg|png|webp|pdf)$/;
const MAX_FILE_BYTES = 3.5 * 1024 * 1024;
const REQUIRED = ['site', 'highlights', 'about', 'skills', 'experience', 'projects', 'education', 'training'];

function validate(content) {
  if (!content || typeof content !== 'object' || Array.isArray(content)) throw Object.assign(new Error('Content must be an object'), { status: 400 });
  for (const k of REQUIRED) {
    if (!(k in content)) throw Object.assign(new Error(`Content is missing "${k}"`), { status: 400 });
  }
  const json = JSON.stringify(content, null, 2);
  if (json.length > 400_000) throw Object.assign(new Error('Content is too large'), { status: 400 });
  return json + '\n';
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
    requireAuth(req);
    const { content, files = [] } = req.body || {};
    const json = validate(content);
    if (!Array.isArray(files) || files.length > 10) throw Object.assign(new Error('Too many files in one save'), { status: 400 });

    const ref = branch();
    const head = await gh(`/git/ref/heads/${encodeURIComponent(ref)}`);
    const parentSha = head.object.sha;
    const parent = await gh(`/git/commits/${parentSha}`);

    const tree = [];
    const jsonBlob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: json, encoding: 'utf-8' }) });
    tree.push({ path: 'content.json', mode: '100644', type: 'blob', sha: jsonBlob.sha });

    for (const f of files) {
      if (!f || !FILE_RE.test(f.path || '')) throw Object.assign(new Error(`Bad file name: ${f && f.path}`), { status: 400 });
      const data = String(f.data || '');
      if (!/^[A-Za-z0-9+/=]+$/.test(data)) throw Object.assign(new Error(`Bad file data: ${f.path}`), { status: 400 });
      if (Buffer.byteLength(data, 'base64') > MAX_FILE_BYTES) throw Object.assign(new Error(`File too large: ${f.path}`), { status: 400 });
      const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: data, encoding: 'base64' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }

    const newTree = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: parent.tree.sha, tree }) });
    const commit = await gh('/git/commits', {
      method: 'POST',
      body: JSON.stringify({ message: `Update portfolio content${files.length ? ` (+${files.length} file${files.length > 1 ? 's' : ''})` : ''}`, tree: newTree.sha, parents: [parentSha] })
    });
    await gh(`/git/refs/heads/${encodeURIComponent(ref)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });

    send(res, 200, { ok: true, commit: commit.sha });
  } catch (err) {
    fail(res, err);
  }
}
