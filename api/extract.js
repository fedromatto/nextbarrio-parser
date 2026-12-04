const { timingSafeEqual } = require('node:crypto');
const { callClaude, buildSupabaseRow, getEnv, readJson, requirePost, sendError, sendJson } = require('./_lib');

// Internal extraction only: the portal controls privacy, deduplication and saving.
module.exports = async function handler(req, res) {
  if (!requirePost(req, res)) return;
  const expected = process.env.PARSER_PORTAL_SECRET;
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!expected || Buffer.byteLength(token) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) return sendJson(res, 401, { error: 'Unauthorized' });
  try {
    const body = await readJson(req);
    if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 100000) return sendJson(res, 400, { error: 'Invalid listing text' });
    const parsed = await callClaude({ apiKey: getEnv().claudeApiKey, listingText: body.text, listingUrl: body.url || '' });
    const row = buildSupabaseRow({ parsed, url: body.url, images: Array.isArray(body.images) ? body.images.slice(0,40) : [], title: body.title || '' });
    sendJson(res, 200, { row });
  } catch (error) { sendError(res, error); }
};
