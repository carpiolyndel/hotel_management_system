const { createHmac, randomUUID } = require('node:crypto');

let redisPackage;
let rabbitPackage;
try { redisPackage = require('redis'); } catch { redisPackage = null; }
try { rabbitPackage = require('amqplib'); } catch { rabbitPackage = null; }

// Small dependency-free adapters for the capstone prototype. They keep the
// same boundaries as Redis (TTL cache) and RabbitMQ (durable-ish queue + DLQ)
// while allowing the system to run without external services.
function createPlatform({ ttlMs = 10 * 60 * 1000, maxRequests = 120, windowMs = 60 * 1000, secret = 'change-me' } = {}) {
  const cache = new Map();
  const rate = new Map();
  const queue = [];
  const deadLetterQueue = [];
  const audit = [];
  const external = { redis: 'disabled', rabbitmq: 'disabled' };
  let redisClient = null;
  let rabbitChannel = null;
  const redisEnabled = process.env.REDIS_ENABLED === 'true';
  const rabbitEnabled = process.env.RABBITMQ_ENABLED === 'true';
  const base64url = value => Buffer.from(value).toString('base64url');
  const signJwt = payload => {
    const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64url(JSON.stringify(payload));
    const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
    return `${header}.${body}.${signature}`;
  };
  const verifyJwt = token => {
    try {
      const [header, body, signature] = String(token || '').split('.');
      if (!header || !body || !signature) return null;
      const expected = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
      if (signature !== expected) return null;
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
    } catch { return null; }
  };
  const allowRequest = key => {
    const now = Date.now();
    const existing = rate.get(key) || [];
    const recent = existing.filter(timestamp => timestamp > now - windowMs);
    if (recent.length >= maxRequests) { rate.set(key, recent); return false; }
    recent.push(now); rate.set(key, recent); return true;
  };
  const cacheGet = key => {
    const item = cache.get(key);
    if (!item || item.expires <= Date.now()) { cache.delete(key); return undefined; }
    return item.value;
  };
  const cacheSet = (key, value) => {
    cache.set(key, { value, expires: Date.now() + ttlMs });
    if (redisClient?.isReady) redisClient.set(key, JSON.stringify(value), { EX: Math.ceil(ttlMs / 1000) }).catch(() => {});
    return value;
  };
  const cacheDelete = key => cache.delete(key);
  const publish = (event, handler) => {
    const item = { id: randomUUID(), event, handler, attempts: 0 };
    queue.push(item);
    if (rabbitChannel) rabbitChannel.publish(process.env.RABBITMQ_EXCHANGE || 'hms.events', 'hotel.records.updated', Buffer.from(JSON.stringify({ id: item.id, event }))).catch?.(() => {});
    return item.id;
  };
  const processQueue = async () => {
    while (queue.length) {
      const item = queue.shift();
      try { await item.handler(item.event); }
      catch (error) {
        item.attempts += 1;
        if (item.attempts < 3) queue.push(item);
        else deadLetterQueue.push({ ...item, error: error.message, failedAt: new Date().toISOString() });
      }
    }
  };
  const recordAudit = entry => audit.push({ ...entry, createdAt: new Date().toISOString() });
  const ready = (async () => {
    if (redisEnabled) {
      if (!redisPackage) external.redis = 'package-missing';
      else {
        try {
          redisClient = redisPackage.createClient({ url: process.env.REDIS_URL || 'redis://127.0.0.1:6379' });
          redisClient.on('error', () => { external.redis = 'unavailable'; });
          await redisClient.connect();
          external.redis = 'connected';
        } catch { external.redis = 'unavailable'; redisClient = null; }
      }
    }
    if (rabbitEnabled) {
      if (!rabbitPackage) external.rabbitmq = 'package-missing';
      else {
        try {
          const connection = await rabbitPackage.connect(process.env.RABBITMQ_URL || 'amqp://127.0.0.1:5672');
          rabbitChannel = await connection.createConfirmChannel();
          await rabbitChannel.assertExchange(process.env.RABBITMQ_EXCHANGE || 'hms.events', 'topic', { durable: true });
          external.rabbitmq = 'connected';
        } catch { external.rabbitmq = 'unavailable'; rabbitChannel = null; }
      }
    }
  })();
  return { signJwt, verifyJwt, allowRequest, cacheGet, cacheSet, cacheDelete, publish, processQueue, recordAudit, cache, queue, deadLetterQueue, audit, external, ready };
}

module.exports = { createPlatform };
