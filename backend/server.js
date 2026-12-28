require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');

// Initialize express
const app = express();

// Connect to database
connectDB();

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api', require('./routes/collabRoutes'));
app.use('/api', require('./routes/hubRoutes'));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/academic', require('./routes/academicRoutes'));
app.use('/api/teacher', require('./routes/teacherRoutes'));
app.use('/api/student', require('./routes/studentRoutes'));
app.use('/api/syllabus', require('./routes/syllabusRoutes'));
app.use('/api/assignments', require('./routes/assignmentRoutes'));
app.use('/api/resources', require('./routes/resourceRoutes'));
app.use('/api/communication', require('./routes/communicationRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/live-class', require('./routes/liveClassRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/youtube', require('./routes/youtubeRoutes'));
app.use('/api/chirpgpt', require('./routes/chirpGPTRoutes'));
app.use('/api/ai-content', require('./routes/aiContentRoutes'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'LrnNest API is running',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Start server
const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
app.set('io', require('./realtime/rooms').attach(server, process.env.CLIENT_URL || 'http://localhost:3000'));
server.listen(PORT, () => {
  require('./services/reminders').start();
  console.log(`Server running on port ${PORT}`);
});
