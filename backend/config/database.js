const mongoose = require('mongoose');
const { initGridFS } = require('./gridfs');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);

    console.log(`MongoDB Connected: ${conn.connection.host}`);
    
    // Initialize GridFS
    initGridFS(conn.connection);
    console.log('GridFS initialized for syllabus file storage');
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
