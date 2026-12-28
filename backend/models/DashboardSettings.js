const mongoose = require('mongoose');

const dashboardSettingsSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Dashboard Layout
  layout: {
    theme: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'light'
    },
    compactMode: {
      type: Boolean,
      default: false
    },
    sidebarCollapsed: {
      type: Boolean,
      default: false
    }
  },

  // Widget Visibility & Order
  widgets: {
    visible: [{
      type: String,
      enum: ['stats', 'sections', 'assignments', 'calendar', 'students', 'recent-activity', 'at-risk-students', 'upcoming-classes']
    }],
    order: [String] // Array of widget IDs in display order
  },

  // Notification Preferences
  notifications: {
    email: {
      newMessages: { type: Boolean, default: true },
      assignmentSubmissions: { type: Boolean, default: true },
      upcomingDeadlines: { type: Boolean, default: true },
      systemUpdates: { type: Boolean, default: false }
    },
    push: {
      newMessages: { type: Boolean, default: true },
      assignmentSubmissions: { type: Boolean, default: false },
      upcomingDeadlines: { type: Boolean, default: true },
      systemUpdates: { type: Boolean, default: false }
    },
    inApp: {
      newMessages: { type: Boolean, default: true },
      assignmentSubmissions: { type: Boolean, default: true },
      upcomingDeadlines: { type: Boolean, default: true },
      systemUpdates: { type: Boolean, default: true }
    }
  },

  // Display Preferences
  display: {
    defaultView: {
      type: String,
      enum: ['grid', 'list', 'compact'],
      default: 'grid'
    },
    itemsPerPage: {
      type: Number,
      default: 10,
      min: 5,
      max: 50
    },
    showStudentPhotos: {
      type: Boolean,
      default: true
    },
    dateFormat: {
      type: String,
      enum: ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'],
      default: 'DD/MM/YYYY'
    },
    timeFormat: {
      type: String,
      enum: ['12h', '24h'],
      default: '12h'
    }
  },

  // Default Filters
  defaultFilters: {
    studentFilter: {
      type: String,
      enum: ['all', 'struggling', 'high'],
      default: 'all'
    },
    assignmentStatus: {
      type: String,
      enum: ['all', 'pending', 'graded'],
      default: 'all'
    },
    timeRange: {
      type: String,
      enum: ['week', 'month', 'semester'],
      default: 'week'
    }
  },

  // Quick Actions
  quickActions: [{
    id: String,
    label: String,
    icon: String,
    action: String,
    enabled: Boolean
  }],

  // Pinned Sections
  pinnedSections: [{
    type: String // Section IDs
  }],

  // AI Preferences
  aiPreferences: {
    autoGenerateInsights: {
      type: Boolean,
      default: false
    },
    insightsFrequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly'],
      default: 'weekly'
    },
    enablePredictiveAnalytics: {
      type: Boolean,
      default: true
    }
  },

  // Privacy Settings
  privacy: {
    showOnlineStatus: {
      type: Boolean,
      default: true
    },
    allowStudentMessages: {
      type: Boolean,
      default: true
    },
    shareProgressWithAdmin: {
      type: Boolean,
      default: true
    }
  }

}, {
  timestamps: true
});

// Default settings for new users
dashboardSettingsSchema.statics.getDefaultSettings = function(userId) {
  return {
    userId,
    layout: {
      theme: 'light',
      compactMode: false,
      sidebarCollapsed: false
    },
    widgets: {
      visible: ['stats', 'sections', 'assignments', 'students', 'at-risk-students'],
      order: ['stats', 'sections', 'assignments', 'students', 'at-risk-students']
    },
    notifications: {
      email: {
        newMessages: true,
        assignmentSubmissions: true,
        upcomingDeadlines: true,
        systemUpdates: false
      },
      push: {
        newMessages: true,
        assignmentSubmissions: false,
        upcomingDeadlines: true,
        systemUpdates: false
      },
      inApp: {
        newMessages: true,
        assignmentSubmissions: true,
        upcomingDeadlines: true,
        systemUpdates: true
      }
    },
    display: {
      defaultView: 'grid',
      itemsPerPage: 10,
      showStudentPhotos: true,
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '12h'
    },
    defaultFilters: {
      studentFilter: 'all',
      assignmentStatus: 'all',
      timeRange: 'week'
    },
    quickActions: [
      { id: 'create-assignment', label: 'Create Assignment', icon: 'FileText', action: 'openAssignmentModal', enabled: true },
      { id: 'view-messages', label: 'Messages', icon: 'MessageCircle', action: 'openMessaging', enabled: true },
      { id: 'ai-insights', label: 'AI Insights', icon: 'Sparkles', action: 'openAIInsights', enabled: true }
    ],
    pinnedSections: [],
    aiPreferences: {
      autoGenerateInsights: false,
      insightsFrequency: 'weekly',
      enablePredictiveAnalytics: true
    },
    privacy: {
      showOnlineStatus: true,
      allowStudentMessages: true,
      shareProgressWithAdmin: true
    }
  };
};

module.exports = mongoose.model('DashboardSettings', dashboardSettingsSchema);
