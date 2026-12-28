require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

const seedUsers = async () => {
  try {
    await connectDB();

    // Clear existing users
    await User.deleteMany({});
    console.log('Cleared existing users');

    // Create Admin Account
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@lrnnest.com',
      password: 'admin123',
      role: 'admin',
      isActive: true
    });
    console.log('✅ Admin created:', admin.email);

    // Create Teacher Account
    const teacher = await User.create({
      name: 'John Teacher',
      email: 'teacher@lrnnest.com',
      password: 'teacher123',
      role: 'teacher',
      isActive: true
    });
    console.log('✅ Teacher created:', teacher.email);

    // Create Personal Student Account
    const studentPersonal = await User.create({
      name: 'Alice Student',
      email: 'student@lrnnest.com',
      password: 'student123',
      role: 'student',
      accountType: 'personal',
      isActive: true
    });
    console.log('✅ Personal Student created:', studentPersonal.email);

    // Create Academic Student Account (created by admin)
    const studentAcademic = await User.create({
      name: 'Bob Academic',
      email: 'academic@lrnnest.com',
      password: 'academic123',
      role: 'student',
      accountType: 'academic',
      academicAccountCreatedBy: admin._id,
      isActive: true
    });
    console.log('✅ Academic Student created:', studentAcademic.email);

    console.log('\n========================================');
    console.log('SEEDING COMPLETE! Test Accounts Created:');
    console.log('========================================\n');

    console.log('🔑 ADMIN ACCOUNT');
    console.log('   Email: admin@lrnnest.com');
    console.log('   Password: admin123');
    console.log('   Role: admin\n');

    console.log('👨‍🏫 TEACHER ACCOUNT');
    console.log('   Email: teacher@lrnnest.com');
    console.log('   Password: teacher123');
    console.log('   Role: teacher\n');

    console.log('👨‍🎓 PERSONAL STUDENT ACCOUNT');
    console.log('   Email: student@lrnnest.com');
    console.log('   Password: student123');
    console.log('   Role: student');
    console.log('   Type: Personal Account\n');

    console.log('🎓 ACADEMIC STUDENT ACCOUNT');
    console.log('   Email: academic@lrnnest.com');
    console.log('   Password: academic123');
    console.log('   Role: student');
    console.log('   Type: Academic Account');
    console.log('   Created by: Admin\n');

    console.log('========================================\n');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding users:', error);
    process.exit(1);
  }
};

seedUsers();
