// Runs on Vercel. The backend's outgoing address is shared with other Render
// customers and Garmin limits requests per address, so the backend asks through
// here: /api/garmin-proxy?path=/some-service/...  with its own Garmin key or token.
const GARMIN = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH =
  '/personalapitoken-service/personal-api/personal-api-key/token';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const { path } = req.query;
  const { authorization } = req.headers;
  const allowed =
    typeof path === 'string' &&
    /^\/[a-z0-9-]+-service\//.test(path) &&
    (req.method === 'GET' || (req.method === 'POST' && path === TOKEN_PATH));
  if (!allowed || !authorization) {
    return res.status(400).json({ error: 'Not a Garmin request' });
  }

  try {
    const answer = await fetch(GARMIN + path, {
      method: req.method,
      headers: { authorization },
      redirect: 'manual',
    });
    for (const name of ['content-type', 'retry-after']) {
      const value = answer.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.status(answer.status).send(Buffer.from(await answer.arrayBuffer()));
  } catch (err) {
    console.error('Garmin proxy:', err.message);
    res.status(502).json({ error: 'Garmin does not answer' });
  }
};
