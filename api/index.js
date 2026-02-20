const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config();

const connectToDatabase = require('./db');
const User = require('./models/User');

const app = express();
app.use(express.json());

// Serve static frontend files (useful for local development)
app.use(express.static(path.join(__dirname, '../public')));

const JWT_SECRET = process.env.JWT_SECRET || 'default_local_jwt_secret_key_123';

// Middleware to verify JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token.' });
    req.user = user;
    next();
  });
};

// Login API
app.post('/api/login', async (req, res) => {
  try {
    await connectToDatabase();
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, username: user.username, isFirstLogin: user.isFirstLogin });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get User Dashboard Data API
app.get('/api/me', authenticateToken, async (req, res) => {
  try {
    await connectToDatabase();
    const user = await User.findById(req.user.userId).select('-passwordHash');
    if (!user) return res.status(404).json({ error: 'User not found.' });

    // Sort history chronologically (newest first or oldest first. The prompt says "chronological list... logged 5 pages on Oct 24")
    // Let's send it descending (newest first) as it's typically preferred, or we can just send it as is and let frontend format.
    const sortedHistory = user.history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    res.json({
      username: user.username,
      remainingPages: user.remainingPages,
      history: sortedHistory,
      isFirstLogin: user.isFirstLogin
    });
  } catch (error) {
    console.error('Fetch user error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Log Usage API
app.post('/api/usage', authenticateToken, async (req, res) => {
  try {
    await connectToDatabase();
    const { amount } = req.body;

    // Validation
    const parsedAmount = parseInt(amount, 10);
    if (isNaN(parsedAmount) || parsedAmount <= 0 || parsedAmount.toString() !== String(amount)) {
      return res.status(400).json({ error: 'Amount must be a strictly positive integer.' });
    }

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    // Overdraft protection
    if (parsedAmount > user.remainingPages) {
      return res.status(400).json({ error: `You only have ${user.remainingPages} pages left.` });
    }

    // Update data
    user.remainingPages -= parsedAmount;
    user.history.push({ amount: parsedAmount, timestamp: new Date() });
    await user.save();

    const sortedHistory = user.history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.json({
      message: 'Usage logged successfully.',
      remainingPages: user.remainingPages,
      history: sortedHistory
    });
  } catch (error) {
    console.error('Log usage error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Change Password API
app.post('/api/change-password', authenticateToken, async (req, res) => {
  try {
    await connectToDatabase();
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Incorrect current password.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.isFirstLogin = false;
    await user.save();

    res.json({ message: 'Password changed successfully.' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Export the Express API
module.exports = app;

// Local development server fallback
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Development server running on http://localhost:${PORT}`);
  });
}
