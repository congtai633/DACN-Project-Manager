const env = require('../config/environment');

/**
 * Gửi email qua SMTP.
 * Nếu SMTP_HOST chưa cấu hình thì email sẽ được in ra terminal Docker để demo/local test.
 */
const createMailerError = (err) => {
  const message =
    err?.code === 'EAUTH'
      ? 'Không gửi được email PIN: SMTP_USER/SMTP_PASS không đúng hoặc Gmail App Password chưa hợp lệ.'
      : err?.code === 'ECONNECTION' || err?.code === 'ETIMEDOUT'
        ? 'Không gửi được email PIN: container không kết nối được SMTP server. Kiểm tra mạng/proxy/firewall.'
        : `Không gửi được email PIN: ${err?.message || 'SMTP error'}`;

  const mailError = new Error(message);
  mailError.statusCode = 500;
  mailError.isOperational = true;
  return mailError;
};

const createTransporter = () => {
  const smtpPort = Number(env.SMTP_PORT) || 587;
  const isGmail = String(env.SMTP_HOST || '').toLowerCase().includes('gmail');

  const baseConfig = {
    host: env.SMTP_HOST,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  };

  // Gmail ổn định hơn khi khai báo service. Vẫn giữ host/port để không phá SMTP khác.
  if (isGmail) {
    return require('nodemailer').createTransport({
      service: 'gmail',
      auth: baseConfig.auth,
    });
  }

  return require('nodemailer').createTransport(baseConfig);
};

const sendMail = async ({ to, subject, html, text }) => {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    console.log('[MAILER] ----------------------------');
    console.log(`[MAILER] To:      ${to}`);
    console.log(`[MAILER] Subject: ${subject}`);
    console.log(`[MAILER] Body:    ${html}`);
    console.log('[MAILER] ----------------------------');
    console.log('[MAILER] SMTP is not fully configured, email logged to console instead.');
    return { loggedOnly: true };
  }

  const transporter = createTransporter();

  try {
    await transporter.verify();
    await transporter.sendMail({
      from: env.EMAIL_FROM || env.SMTP_USER,
      to,
      subject,
      html,
      text,
    });
    console.log(`[MAILER] Email successfully sent to ${to}`);
    return { sent: true };
  } catch (err) {
    console.error(`[MAILER] Error sending email to ${to}:`, err);
    throw createMailerError(err);
  }
};

const sendResetPasswordPinEmail = async (to, pin, expiresMinutes = 10) => {
  // Dev/demo fallback: nếu email chưa tới, bạn vẫn thấy PIN trong Docker logs.
  if (env.NODE_ENV !== 'production') {
    console.log(`[RESET PIN DEBUG] ${to} => ${pin}`);
  }

  return sendMail({
    to,
    subject: 'Your password reset PIN',
    text: `Your password reset PIN is ${pin}. This PIN expires in ${expiresMinutes} minutes.`,
    html: `
      <h2>Password Reset Request</h2>
      <p>Use the 4-digit PIN below to continue resetting your password in the app.</p>
      <div style="font-size: 32px; letter-spacing: 8px; font-weight: bold; color: #0EA5A8; margin: 18px 0;">
        ${pin}
      </div>
      <p>This PIN expires in ${expiresMinutes} minutes.</p>
      <p>If you did not request this, please ignore this email.</p>
    `,
  });
};

// Kept for compatibility with older code paths.
const sendResetPasswordEmail = (to, resetLink) =>
  sendMail({
    to,
    subject: 'Reset your password',
    text: `Open this link to reset your password: ${resetLink}`,
    html: `
      <h2>Password Reset Request</h2>
      <p>Click the link below to reset your password. The link expires in 15 minutes.</p>
      <a href="${resetLink}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">Click here</a>
      <p style="margin-top: 20px;">If the button does not work, copy and open this link:</p>
      <p><a href="${resetLink}" target="_blank" rel="noopener noreferrer">${resetLink}</a></p>
      <p style="margin-top: 20px;">If you did not request this, please ignore this email.</p>
    `,
  });

module.exports = { sendMail, sendResetPasswordEmail, sendResetPasswordPinEmail };
