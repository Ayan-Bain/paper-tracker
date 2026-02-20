const mongoose = require('mongoose');

const HistorySchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now }
});

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  remainingPages: { type: Number, default: 250 },
  history: [HistorySchema],
  isFirstLogin: { type: Boolean, default: true }
});

// Since Vercel caches files, prevent recompiling models multiple times
module.exports = mongoose.models.User || mongoose.model('User', UserSchema);
