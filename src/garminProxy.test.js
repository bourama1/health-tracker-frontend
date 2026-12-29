import garminProxy from '../api/garmin-proxy';

const TOKEN_PATH =
  '/personalapitoken-service/personal-api/personal-api-key/token';

const call = async (method, path, authorization = 'Bearer t') => {
  const res = { setHeader: jest.fn(), json: jest.fn(), send: jest.fn() };
  res.status = jest.fn(() => res);
  await garminProxy(
    { method, query: { path }, headers: { authorization, cookie: 'private' } },
    res
  );
  return res;
};

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({
    status: 429,
    headers: { get: (name) => (name === 'retry-after' ? '60' : null) },
    arrayBuffer: async () => new ArrayBuffer(0),
  });
});

test('passes on only the Garmin login, and the answer as it is', async () => {
  const res = await call('GET', '/sleep-service/sleep?startDate=2026-01-01');
  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe(
    'https://personal.connectapi.garmin.com/sleep-service/sleep?startDate=2026-01-01'
  );
  expect(options.headers).toEqual({ authorization: 'Bearer t' });
  expect(res.status).toHaveBeenCalledWith(429);
  expect(res.setHeader).toHaveBeenCalledWith('retry-after', '60');
  expect(res.setHeader).toHaveBeenCalledWith(
    'Cache-Control',
    'private, no-store'
  );
});

test('cannot be used for anything else', async () => {
  const refused = [
    await call('GET', '.evil.com/x-service/'),
    await call('GET', '@evil.com/x-service/'),
    await call('GET', undefined),
    await call('GET', ['/a-service/x', '/b-service/x']),
    await call('GET', '/sleep-service/sleep', ''),
    await call('POST', '/weight-service/weight'),
    await call('DELETE', '/weight-service/weight'),
  ];
  refused.forEach((res) => expect(res.status).toHaveBeenCalledWith(400));
  expect(global.fetch).not.toHaveBeenCalled();

  await call('POST', TOKEN_PATH);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
