const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./src/config/environment');

const authMiddleware = require('./src/middlewares/auth.middleware');
const { globalLimiter } = require('./src/middlewares/rateLimit.middleware');
const { invalidateCacheHandler } = require('./src/middlewares/internalCache.middleware');
const routes = require('./src/routes/index');

const app = express();

// ─── Security & Utility ───────────────────────────────────────────────────────
app.use(helmet());
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
// app.use(express.json());

// CORS: whitelist với callback — tường minh, dễ debug (từ V2)
const allowedOrigins = env.CORS_ORIGINS;
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

// ─── Global Rate Limit — trước auth để bảo vệ sớm nhất (từ V2) ───────────────
app.use(globalLimiter);

// ─── Health — trước auth, load balancer cần ping được ────────────────────────
app.get('/health', (_, res) =>
  res.json({ success: true, service: 'api-gateway', status: 'UP' })
);

// ─── Health aggregate — kiểm tra tất cả downstream services (từ V2) ──────────
app.get('/health/all', async (_, res) => {
  const axios = require('axios');
  const check = async (name, url) => {
    try {
      await axios.get(`${url}/health`, { timeout: 3000 });
      return { name, status: 'UP' };
    } catch {
      return { name, status: 'DOWN' };
    }
  };

  const results = await Promise.allSettled([
    check('iam-service', env.IAM_SERVICE_URL),
    check('core-service', env.CORE_SERVICE_URL),
    check('bff-service', env.BFF_SERVICE_URL),
  ]);

  const services = results.map((r) => r.value || { name: 'unknown', status: 'DOWN' });
  const allUp = services.every((s) => s.status === 'UP');

  return res.status(allUp ? 200 : 207).json({
    success: allUp,
    gateway: 'UP',
    services,
  });
});


// ─── Reset password browser landing page — public ────────────────────────────
// Email clients are safer with an HTTP link. This page redirects that link into
// the mobile app deep link: projectmanagementapp://reset-password?token=...
app.get('/reset-password', (req, res) => {
  const token = String(req.query.token || '').trim();
  const encodedToken = encodeURIComponent(token);

  const appendToken = (base) => {
    const cleanBase = String(base || '').trim().replace(/\/+$/, '');
    if (!cleanBase) return '';
    return `${cleanBase}${cleanBase.includes('?') ? '&' : '?'}token=${encodedToken}`;
  };

  const appLink = appendToken(env.RESET_PASSWORD_APP_LINK || 'projectmanagementapp://reset-password');
  const expoLink = appendToken(env.RESET_PASSWORD_EXPO_LINK || '');

  if (!token) {
    return res.status(400).send('<h2>Missing reset token</h2><p>Please open the reset password link from your email again.</p>');
  }

  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self';");

  return res.status(200).type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Open Reset Password</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 28px; background: #f8fafc; color: #0f172a; }
    .card { max-width: 520px; margin: 40px auto; background: white; border: 1px solid #e2e8f0; border-radius: 24px; padding: 28px; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08); }
    h1 { margin: 0 0 12px; font-size: 28px; }
    p { color: #64748b; line-height: 1.55; }
    a.button { display: block; text-align: center; margin: 14px 0; padding: 14px 18px; border-radius: 14px; text-decoration: none; font-weight: 800; }
    .primary { background: #0ea5a8; color: white; }
    .secondary { background: #e0f2fe; color: #0369a1; }
    code { display: block; overflow-wrap: anywhere; padding: 12px; background: #f1f5f9; border-radius: 12px; color: #334155; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Reset Password</h1>
    <p>Đang mở màn hình Reset Password trong app. Nếu app không tự mở, bấm nút bên dưới.</p>
    <a class="button primary" href="${appLink}">Open Reset Password in App</a>
    ${expoLink ? `<a class="button secondary" href="${expoLink}">Open in Expo Go</a>` : ''}
    <p>Nếu vẫn không mở được, copy token này rồi dán vào màn hình Reset Password:</p>
    <code>${token}</code>
  </div>
  <script>
    setTimeout(function () { window.location.href = ${JSON.stringify(appLink)}; }, 250);
  </script>
</body>
</html>`);
});

// ─── Internal cache invalidation — không qua auth (từ V1) ────────────────────
// IAM gọi endpoint này sau mỗi lần membership thay đổi
// Bảo vệ bằng x-internal-secret bên trong handler
app.post('/internal/cache/invalidate', express.json(), invalidateCacheHandler);

// ─── Auth ─────────────────────────────────────────────────────────────────────
app.use(authMiddleware);

// ─── Public API Routes ────────────────────────────────────────────────────────
app.use('/api', routes);

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((req, res) =>
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`,
  })
);

// ─── Error Handler ────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[GATEWAY ERROR]', err);
  res.status(500).json({ success: false, message: 'Internal gateway error' });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(env.PORT, () => {
  console.log(`[api-gateway] running on port ${env.PORT} (${env.NODE_ENV})`);
  console.log(`  /api/iam  → ${env.IAM_SERVICE_URL}`);
  console.log(`  /api/core → ${env.CORE_SERVICE_URL}`);
  console.log(`  /api/bff  → ${env.BFF_SERVICE_URL}`);
  console.log(`  Redis     → ${env.REDIS_URL}`);
});

// Export để dễ viết integration test (từ V2)
module.exports = app;
