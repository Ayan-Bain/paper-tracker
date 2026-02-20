const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
require('dotenv').config();

const User = require('./api/models/User');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/papertracker';

async function seed() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    
    // Clear existing users
    await User.deleteMany({});
    console.log('Cleared existing users.');

    const passwordAyan = await bcrypt.hash('password123', 10);
    const passwordCharan = await bcrypt.hash('password123', 10);

    const users = [
      {
        username: 'ayan',
        passwordHash: passwordAyan,
        remainingPages: 250,
        history: [],
        isFirstLogin: true
      },
      {
        username: 'charan',
        passwordHash: passwordCharan,
        remainingPages: 250,
        history: [],
        isFirstLogin: true
      }
    ];

    await User.insertMany(users);
    console.log('Database seeded successfully with users "Ayan" and "Charan" (password for both is "password123").');
  } catch (error) {
    console.error('Error seeding database:', error);
  } finally {
    mongoose.connection.close();
  }
}

seed();
