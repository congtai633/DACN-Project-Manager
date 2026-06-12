const crypto    = require('crypto');
const userRepo  = require('../user/user.repository');
const { hash, compare }           = require('../../shared/utils/hash');
const { generateTokenPair,
        verifyRefreshToken }       = require('../../shared/utils/jwt.helper');
const { sendResetPasswordPinEmail } = require('../../shared/utils/mailer');
const AppError                    = require('../../shared/utils/AppError');
const env                         = require('../../shared/config/environment');

const RESET_PIN_EXPIRES_MINUTES = 10;
const RESET_TOKEN_EXPIRES_MINUTES = 15;

const generateResetPin = () =>
  crypto.randomInt(0, 10000).toString().padStart(4, '0');

// ─── Register ─────────────────────────────────────────────────────────────────
const register = async ({ fullName, email, password }) => {
  const existing = await userRepo.findByEmail(email);
  if (existing) throw new AppError('Email already in use', 409);

  const hashedPassword = await hash(password);
  const user           = await userRepo.create({ fullName, email, password: hashedPassword });

  const tokens = generateTokenPair(user);

  const rtHash = await hash(tokens.refreshToken);
  await userRepo.updateById(user._id, { refreshTokenHash: rtHash });

  return { user, ...tokens };
};

// ─── Login ────────────────────────────────────────────────────────────────────
const login = async ({ email, password }) => {
  const user = await userRepo.findByEmailWithPassword(email);
  if (!user)          throw new AppError('Invalid email or password', 401);
  if (!user.isActive) throw new AppError('Account has been deactivated', 403);

  const isMatch = await compare(password, user.password);
  if (!isMatch) throw new AppError('Invalid email or password', 401);

  const tokens = generateTokenPair(user);

  const rtHash = await hash(tokens.refreshToken);
  await userRepo.updateById(user._id, {
    refreshTokenHash: rtHash,
    lastLoginAt:      new Date(),
  });

  const cleanUser = await userRepo.findById(user._id);
  return { user: cleanUser, ...tokens };
};

// ─── Refresh Token ────────────────────────────────────────────────────────────
const refreshToken = async (token) => {
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = await userRepo.findByIdWithPassword(payload.userId);
  if (!user || !user.refreshTokenHash)
    throw new AppError('Invalid refresh token', 401);

  const isValid = await compare(token, user.refreshTokenHash);
  if (!isValid) throw new AppError('Invalid refresh token', 401);

  const tokens = generateTokenPair(user);
  const rtHash = await hash(tokens.refreshToken);
  await userRepo.updateById(user._id, { refreshTokenHash: rtHash });

  return tokens;
};

// ─── Logout ───────────────────────────────────────────────────────────────────
const logout = async (userId) => {
  await userRepo.updateById(userId, { refreshTokenHash: null });
};

// ─── Forgot Password: gửi mã PIN 4 số qua email ──────────────────────────────
const forgotPassword = async (email) => {
  const user = await userRepo.findByEmail(email);
  if (!user) {
    if (env.NODE_ENV !== 'production') {
      console.log(`[RESET PIN DEBUG] No account found for email: ${email}`);
    }
    return; // không tiết lộ email có tồn tại hay không
  }

  const pin = generateResetPin();
  const pinHash = await hash(pin);
  const expires = new Date(Date.now() + RESET_PIN_EXPIRES_MINUTES * 60 * 1000);

  await userRepo.updateById(user._id, {
    resetPasswordToken:   pinHash,
    resetPasswordExpires: expires,
  });

  await sendResetPasswordPinEmail(user.email, pin, RESET_PIN_EXPIRES_MINUTES);
};

// ─── Verify Reset PIN: PIN đúng thì cấp resetToken tạm thời ──────────────────
const verifyResetPin = async ({ email, pin }) => {
  const user = await userRepo.findByEmailWithResetToken(email);

  if (!user || !user.resetPasswordToken || !user.resetPasswordExpires) {
    throw new AppError('Invalid or expired reset PIN', 400);
  }

  if (user.resetPasswordExpires.getTime() <= Date.now()) {
    throw new AppError('Invalid or expired reset PIN', 400);
  }

  let isPinValid = false;
  try {
    isPinValid = await compare(String(pin), user.resetPasswordToken);
  } catch {
    isPinValid = false;
  }
  if (!isPinValid) throw new AppError('Invalid or expired reset PIN', 400);

  const resetToken = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + RESET_TOKEN_EXPIRES_MINUTES * 60 * 1000);

  await userRepo.updateById(user._id, {
    resetPasswordToken:   resetToken,
    resetPasswordExpires: expires,
  });

  return { resetToken, expiresAt: expires };
};

// ─── Reset Password ───────────────────────────────────────────────────────────
const resetPassword = async ({ token, password }) => {
  const user = await userRepo.findByResetToken(token);
  if (!user) throw new AppError('Invalid or expired reset token', 400);

  const hashedPassword = await hash(password);
  await userRepo.updateById(user._id, {
    password:             hashedPassword,
    resetPasswordToken:   null,
    resetPasswordExpires: null,
    refreshTokenHash:     null, // force logout tất cả thiết bị
  });
};

// ─── Change Password ──────────────────────────────────────────────────────────
const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await userRepo.findByIdWithPassword(userId);
  if (!user) throw new AppError('User not found', 404);

  const isMatch = await compare(currentPassword, user.password);
  if (!isMatch) throw new AppError('Current password is incorrect', 400);

  const hashedPassword = await hash(newPassword);
  await userRepo.updateById(userId, {
    password:         hashedPassword,
    refreshTokenHash: null, // force logout
  });
};

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  forgotPassword,
  verifyResetPin,
  resetPassword,
  changePassword,
};
