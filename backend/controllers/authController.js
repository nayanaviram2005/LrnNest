const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    { 
      id: user._id || user.id,
      userId: user._id || user.id,
      role: user.role,
      email: user.email
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '30d' }
  );
};

// @desc    Register user (Personal account only)
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Only allow student personal account registration
    if (role && role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can self-register'
      });
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: 'student',
      accountType: 'personal'
    });

    // Generate token
    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: user.toAuthJSON()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password, accountType } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    // Find user and include password field
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // For students, check account type match
    if (user.role === 'student' && accountType) {
      if (user.accountType !== accountType) {
        return res.status(403).json({
          success: false,
          message: `This email is registered as ${user.accountType} account. Please select the correct account type.`
        });
      }
    }

    // Check password
    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate token
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: user.toAuthJSON()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    res.status(200).json({
      success: true,
      user: user.toAuthJSON()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create academic account (Admin only)
// @route   POST /api/auth/create-academic-account
// @access  Private (Admin)
exports.createAcademicAccount = async (req, res) => {
  try {
    const { name, email, password, college } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Create academic account
    const user = await User.create({
      name,
      email,
      password,
      role: 'student',
      accountType: 'academic',
      college,
      academicAccountCreatedBy: req.user.id
    });

    res.status(201).json({
      success: true,
      message: 'Academic account created successfully',
      user: user.toAuthJSON()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create teacher account (Admin only)
// @route   POST /api/auth/create-teacher
// @access  Private (Admin)
exports.createTeacher = async (req, res) => {
  try {
    const { name, email, password, college } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Create teacher account
    const user = await User.create({
      name,
      email,
      password,
      role: 'teacher',
      college
    });

    res.status(201).json({
      success: true,
      message: 'Teacher account created successfully',
      user: user.toAuthJSON()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
exports.logout = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
};

// @desc    Get users with filters (Admin only)
// @route   GET /api/auth/users
// @access  Private (Admin)
exports.getUsers = async (req, res) => {
  try {
    const { role, accountType, college } = req.query;
    const filter = {};

    if (role) filter.role = role;
    if (accountType) filter.accountType = accountType;
    if (college) filter.college = college;

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Google OAuth callback
// @route   GET /api/auth/google/callback
// @access  Public
exports.googleCallback = async (req, res) => {
  try {
    // User is attached to req by passport
    const user = req.user;
    
    if (!user) {
      return res.redirect(`${process.env.CLIENT_URL}/login/student?error=auth_failed`);
    }

    // Generate token
    const token = generateToken(user);

    // Redirect to frontend with token
    res.redirect(`${process.env.CLIENT_URL}/auth/success?token=${token}`);
  } catch (error) {
    console.error('Google OAuth Error:', error);
    res.redirect(`${process.env.CLIENT_URL}/login/student?error=server_error`);
  }
};
