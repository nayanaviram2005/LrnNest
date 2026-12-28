const DashboardSettings = require('../models/DashboardSettings');

// Get user's dashboard settings
exports.getSettings = async (req, res) => {
  try {
    const userId = req.user.userId;

    let settings = await DashboardSettings.findOne({ userId });

    // If no settings exist, create default settings
    if (!settings) {
      const defaultSettings = DashboardSettings.getDefaultSettings(userId);
      settings = await DashboardSettings.create(defaultSettings);
    }

    res.json({
      success: true,
      settings
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard settings'
    });
  }
};

// Update dashboard settings
exports.updateSettings = async (req, res) => {
  try {
    const userId = req.user.userId;
    const updates = req.body;

    let settings = await DashboardSettings.findOne({ userId });

    if (!settings) {
      // Create new settings if they don't exist
      const defaultSettings = DashboardSettings.getDefaultSettings(userId);
      settings = await DashboardSettings.create({
        ...defaultSettings,
        ...updates
      });
    } else {
      // Update existing settings
      Object.keys(updates).forEach(key => {
        if (typeof updates[key] === 'object' && !Array.isArray(updates[key])) {
          // Deep merge for nested objects
          settings[key] = { ...settings[key], ...updates[key] };
        } else {
          settings[key] = updates[key];
        }
      });
      await settings.save();
    }

    res.json({
      success: true,
      message: 'Settings updated successfully',
      settings
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update dashboard settings'
    });
  }
};

// Update specific setting category
exports.updateCategory = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { category } = req.params;
    const updates = req.body;

    const validCategories = ['layout', 'widgets', 'notifications', 'display', 'defaultFilters', 'aiPreferences', 'privacy'];
    
    if (!validCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid settings category'
      });
    }

    let settings = await DashboardSettings.findOne({ userId });

    if (!settings) {
      const defaultSettings = DashboardSettings.getDefaultSettings(userId);
      settings = await DashboardSettings.create(defaultSettings);
    }

    settings[category] = { ...settings[category], ...updates };
    await settings.save();

    res.json({
      success: true,
      message: `${category} settings updated successfully`,
      settings
    });
  } catch (error) {
    console.error('Error updating category settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update settings category'
    });
  }
};

// Reset settings to default
exports.resetSettings = async (req, res) => {
  try {
    const userId = req.user.userId;

    const defaultSettings = DashboardSettings.getDefaultSettings(userId);
    
    let settings = await DashboardSettings.findOne({ userId });
    
    if (settings) {
      // Update existing with defaults
      Object.keys(defaultSettings).forEach(key => {
        settings[key] = defaultSettings[key];
      });
      await settings.save();
    } else {
      // Create new with defaults
      settings = await DashboardSettings.create(defaultSettings);
    }

    res.json({
      success: true,
      message: 'Settings reset to default',
      settings
    });
  } catch (error) {
    console.error('Error resetting settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset settings'
    });
  }
};

// Toggle quick action
exports.toggleQuickAction = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { actionId, enabled } = req.body;

    let settings = await DashboardSettings.findOne({ userId });

    if (!settings) {
      const defaultSettings = DashboardSettings.getDefaultSettings(userId);
      settings = await DashboardSettings.create(defaultSettings);
    }

    const actionIndex = settings.quickActions.findIndex(a => a.id === actionId);
    
    if (actionIndex !== -1) {
      settings.quickActions[actionIndex].enabled = enabled;
    } else {
      return res.status(404).json({
        success: false,
        message: 'Quick action not found'
      });
    }

    await settings.save();

    res.json({
      success: true,
      message: 'Quick action updated',
      settings
    });
  } catch (error) {
    console.error('Error toggling quick action:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update quick action'
    });
  }
};

// Pin/Unpin section
exports.togglePinnedSection = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { sectionId } = req.body;

    let settings = await DashboardSettings.findOne({ userId });

    if (!settings) {
      const defaultSettings = DashboardSettings.getDefaultSettings(userId);
      settings = await DashboardSettings.create(defaultSettings);
    }

    const pinnedIndex = settings.pinnedSections.indexOf(sectionId);
    
    if (pinnedIndex !== -1) {
      // Unpin
      settings.pinnedSections.splice(pinnedIndex, 1);
    } else {
      // Pin
      settings.pinnedSections.push(sectionId);
    }

    await settings.save();

    res.json({
      success: true,
      message: pinnedIndex !== -1 ? 'Section unpinned' : 'Section pinned',
      settings
    });
  } catch (error) {
    console.error('Error toggling pinned section:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle pinned section'
    });
  }
};

// Update widget order
exports.updateWidgetOrder = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { order } = req.body;

    if (!Array.isArray(order)) {
      return res.status(400).json({
        success: false,
        message: 'Order must be an array'
      });
    }

    let settings = await DashboardSettings.findOne({ userId });

    if (!settings) {
      const defaultSettings = DashboardSettings.getDefaultSettings(userId);
      settings = await DashboardSettings.create(defaultSettings);
    }

    settings.widgets.order = order;
    await settings.save();

    res.json({
      success: true,
      message: 'Widget order updated',
      settings
    });
  } catch (error) {
    console.error('Error updating widget order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update widget order'
    });
  }
};

// Toggle widget visibility
exports.toggleWidgetVisibility = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { widgetId, visible } = req.body;

    let settings = await DashboardSettings.findOne({ userId });

    if (!settings) {
      const defaultSettings = DashboardSettings.getDefaultSettings(userId);
      settings = await DashboardSettings.create(defaultSettings);
    }

    if (visible) {
      // Add to visible list if not already present
      if (!settings.widgets.visible.includes(widgetId)) {
        settings.widgets.visible.push(widgetId);
      }
    } else {
      // Remove from visible list
      const index = settings.widgets.visible.indexOf(widgetId);
      if (index !== -1) {
        settings.widgets.visible.splice(index, 1);
      }
    }

    await settings.save();

    res.json({
      success: true,
      message: visible ? 'Widget shown' : 'Widget hidden',
      settings
    });
  } catch (error) {
    console.error('Error toggling widget visibility:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle widget visibility'
    });
  }
};
