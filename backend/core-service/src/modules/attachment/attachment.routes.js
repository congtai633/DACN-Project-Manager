const { Router } = require('express');
const multer     = require('multer');
const svc        = require('./attachment.service');
const response   = require('../../shared/utils/response');

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 50 * 1024 * 1024 }, // 50MB
});

const router = Router();

const setFileResponseHeaders = (res, att, disposition = 'inline') => {
  const fileName = att.originalName || att.filename || 'attachment';
  const asciiName = String(fileName).replace(/[\r\n"]/g, '_');
  const encodedName = encodeURIComponent(fileName);
  res.setHeader('Content-Type', att.mimeType || 'application/octet-stream');
  if (att.data?.length) res.setHeader('Content-Length', String(att.data.length));
  res.setHeader('Content-Disposition', `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`);
  res.setHeader('Cache-Control', 'private, no-store');
};

// GET  /core/attachments?targetId=xxx&targetType=task
router.get('/', async (req, res, next) => {
  try {
    const { targetId, targetType } = req.query;
    return response.ok(res, await svc.getAttachments(targetId, targetType));
  } catch (e) { next(e); }
});

// GET /core/attachments/storage — PHẢI đứng trước /:id tránh Express match 'storage' vào :id
router.get('/storage', async (req, res, next) => {
  try {
    const used = await svc.getWorkspaceStorageUsed(req.user.workspaceId);
    return response.ok(res, { usedBytes: used });
  } catch (e) { next(e); }
});

// POST /core/attachments
router.post('/', upload.single('file'), async (req, res, next) => {
  try {
    return response.created(res, await svc.uploadAttachment(req.user, req.file, req.body));
  } catch (e) { next(e); }
});



// GET /core/attachments/:id/download-page
// Browser helper page used by the mobile app. It avoids adding new Expo download
// dependencies and gives iOS/Android browsers a real clickable download link.
router.get('/:id/download-page', async (req, res, next) => {
  try {
    const att = await svc.getAttachmentFile(req.params.id);
    const fileName = att.originalName || att.filename || 'attachment';
    const encodedName = encodeURIComponent(fileName);
    const token = String(req.query.access_token || req.query.token || '').trim();
    const tokenQuery = token ? `?access_token=${encodeURIComponent(token)}` : '';
    const downloadUrl = `/api/core/attachments/${encodeURIComponent(req.params.id)}/download${tokenQuery}`;

    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self';");

    return res.status(200).type('html').send(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Download attachment</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 28px; background: #f8fafc; color: #0f172a; }
    .card { max-width: 520px; margin: 40px auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 28px; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08); }
    h1 { margin: 0 0 12px; font-size: 28px; }
    p { color: #64748b; line-height: 1.55; overflow-wrap: anywhere; }
    a.button { display: block; text-align: center; margin-top: 18px; padding: 14px 18px; border-radius: 14px; background: #0ea5a8; color: #fff; text-decoration: none; font-weight: 800; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Tải tệp đính kèm</h1>
    <p><strong>${fileName}</strong></p>
    <p>Nếu tệp không tự tải xuống, hãy bấm nút bên dưới rồi chọn Save/Download trong trình duyệt.</p>
    <a id="downloadLink" class="button" href="${downloadUrl}" download="${encodedName}">Download file</a>
  </div>
  <script>
    setTimeout(function () { document.getElementById('downloadLink').click(); }, 300);
  </script>
</body>
</html>`);
  } catch (e) { next(e); }
});

// GET /core/attachments/:id/view
router.get('/:id/view', async (req, res, next) => {
  try {
    const att = await svc.getAttachmentFile(req.params.id);
    setFileResponseHeaders(res, att, 'inline');
    return res.send(att.data);
  } catch (e) { next(e); }
});

// GET /core/attachments/:id/download
router.get('/:id/download', async (req, res, next) => {
  try {
    const att = await svc.getAttachmentFile(req.params.id);
    setFileResponseHeaders(res, att, 'attachment');
    return res.send(att.data);
  } catch (e) { next(e); }
});

// DELETE /core/attachments/:id
router.delete('/:id', async (req, res, next) => {
  try {
    await svc.deleteAttachment(req.user, req.params.id);
    return response.ok(res, null, 'Attachment deleted');
  } catch (e) { next(e); }
});

module.exports = router;
