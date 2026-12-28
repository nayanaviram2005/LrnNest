const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/lrnnest', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const User = require('../models/User');

async function migrateUsers() {
  try {
    console.log('Starting migration...');
    
    // Update all academic students
    const academicResult = await User.updateMany(
      { role: 'student', accountType: 'academic', college: { $exists: false } },
      { $set: { college: 'Trident Academy of Technology' } }
    );
    console.log(`Updated ${academicResult.modifiedCount} academic student accounts`);
    
    // Update all teachers
    const teacherResult = await User.updateMany(
      { role: 'teacher', college: { $exists: false } },
      { $set: { college: 'Trident Academy of Technology' } }
    );
    console.log(`Updated ${teacherResult.modifiedCount} teacher accounts`);
    
    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateUsers();
