const mongoose = require('mongoose');

async function connectDB() {
    if (!process.env.MONGODB_URI || !process.env.DB_NAME)
        throw new Error('Database configuration required');

    await mongoose.connect(process.env.MONGODB_URI, {
        dbName: process.env.DB_NAME
    });
}

module.exports = connectDB;