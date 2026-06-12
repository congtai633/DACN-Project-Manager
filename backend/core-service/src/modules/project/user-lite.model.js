const mongoose = require('mongoose');

const UserLiteSchema = new mongoose.Schema(
  {
    email: { type: String, lowercase: true, trim: true },
    fullName: { type: String, trim: true },
    workspaceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    isActive: { type: Boolean, default: true },
  },
  { collection: 'users', strict: false }
);

module.exports = mongoose.models.User || mongoose.model('User', UserLiteSchema);
