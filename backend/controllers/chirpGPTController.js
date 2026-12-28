const { getModel } = require('../services/gemini');
const StudentProgress = require('../models/StudentProgress');
const StudentAssignment = require('../models/StudentAssignment');
const Subject = require('../models/Subject');
const StudentNote = require('../models/StudentNote');
const ContentActivity = require('../models/ContentActivity');

// Initialize Gemini

// @desc    Chat with ChirpGPT
// @route   POST /api/chirpgpt/chat
// @access  Private
exports.chat = async (req, res) => {
  try {
    const { message, context, history = [] } = req.body;
    const userId = req.user._id;
    const userRole = req.user.role;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Message is required'
      });
    }

    // Gather user context
    let userContext = '';

    if (userRole === 'student') {
      // Get student's assignment and subjects
      const assignment = await StudentAssignment.findOne({
        student: userId,
        isActive: true
      }).populate('section academicYear branch college');

      if (assignment) {
        const subjects = await Subject.find({
          branch: assignment.branch._id,
          academicYear: assignment.academicYear._id,
          isActive: true
        }).lean();

        const progress = await StudentProgress.find({
          student: userId,
          section: assignment.section
        }).populate('subject');

        const notes = await StudentNote.find({
          student: userId
        }).populate('subject').limit(10);

        userContext = `
Student Profile:
- Name: ${req.user.name}
- College: ${assignment.college?.name || 'N/A'}
- Branch: ${assignment.branch?.name || 'N/A'}
- Year: ${assignment.academicYear?.year || 'N/A'}
- Section: ${assignment.section?.name || 'N/A'}
- Roll Number: ${assignment.rollNumber || 'N/A'}

Enrolled Subjects (${subjects.length}):
${subjects.map(s => `- ${s.name} (${s.code}) - ${s.credits} credits`).join('\n')}

Progress Data:
${progress.map(p => `- ${p.subject?.name || 'Unknown'}: ${p.overallCompletionPercentage}% complete, ${p.correctAnswers}/${p.totalQuestions} questions correct`).join('\n')}

Recent Notes: ${notes.length} notes saved

Current Page Context: ${context?.currentPage || 'Dashboard'}
${context?.subjectName ? `Current Subject: ${context.subjectName}` : ''}
${context?.moduleNumber ? `Current Module: ${context.moduleNumber}` : ''}
`;
      }
    } else if (userRole === 'teacher') {
      userContext = `
Teacher Profile:
- Name: ${req.user.name}
- Role: Teacher
- Current Page: ${context?.currentPage || 'Dashboard'}
`;
    } else if (userRole === 'admin') {
      userContext = `
Admin Profile:
- Name: ${req.user.name}
- Role: Administrator
- Current Page: ${context?.currentPage || 'Dashboard'}
`;
    }

    // Create prompt for Gemini
    const systemPrompt = `You are ChirpGPT, an intelligent AI assistant for LrnNest, an educational learning platform. You help students, teachers, and administrators with their learning and teaching tasks.

Your personality:
- Friendly, encouraging, and supportive
- Clear and concise in explanations
- Proactive in suggesting improvements
- Data-driven in your recommendations

${userContext}

Based on the user's context above, provide helpful, personalized responses. When discussing progress or weaknesses:
- Analyze completion percentages to identify weak areas
- Suggest specific modules or topics to focus on
- Encourage consistent effort
- Provide actionable study tips

Be conversational and natural. Use the user's name occasionally. Keep responses concise (2-3 paragraphs max) unless asked for detailed explanations.`;

    // Initialize Gemini model (using gemini-2.0-flash-exp for free tier)
    const model = getModel();

    // Build chat history for Gemini
    const chatHistory = [
      {
        role: 'user',
        parts: [{ text: systemPrompt }]
      },
      {
        role: 'model',
        parts: [{ text: 'Hello! I\'m ChirpGPT, your learning assistant. I\'m here to help you succeed in your studies. What would you like to know?' }]
      }
    ];

    // Add previous conversation history
    if (history && history.length > 0) {
      history.forEach(msg => {
        chatHistory.push({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.content }]
        });
      });
    }

    // Generate response
    const chat = model.startChat({
      history: chatHistory
    });

    const result = await chat.sendMessage(message);
    const response = result.response;
    const responseText = response.text();

    res.json({
      success: true,
      response: responseText,
      context: {
        role: userRole,
        hasProgress: userRole === 'student' && userContext.includes('Progress Data')
      }
    });

  } catch (error) {
    console.error('ChirpGPT Error:', error);
    
    // Handle specific Gemini errors
    if (error.message?.includes('API key')) {
      return res.status(500).json({
        success: false,
        message: 'AI service configuration error. Please contact administrator.',
        error: 'API key issue'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to generate response',
      error: error.message
    });
  }
};

// @desc    Get student's weak areas for targeted help
// @route   GET /api/chirpgpt/analysis
// @access  Private (Student)
exports.getWeakAreas = async (req, res) => {
  try {
    const userId = req.user._id;

    const assignment = await StudentAssignment.findOne({
      student: userId,
      isActive: true
    });

    if (!assignment) {
      return res.json({
        success: true,
        weakAreas: [],
        message: 'No assignment found'
      });
    }

    const progress = await StudentProgress.find({
      student: userId,
      section: assignment.section
    }).populate('subject');

    // Identify weak areas (< 50% completion or low accuracy)
    const weakAreas = progress
      .filter(p => {
        const completionLow = p.overallCompletionPercentage < 50;
        const accuracy = p.totalQuestions > 0 
          ? (p.correctAnswers / p.totalQuestions) * 100 
          : 0;
        const accuracyLow = accuracy < 60;
        
        return completionLow || accuracyLow;
      })
      .map(p => ({
        subject: p.subject?.name || 'Unknown',
        subjectId: p.subject?._id,
        completion: p.overallCompletionPercentage,
        accuracy: p.totalQuestions > 0 
          ? Math.round((p.correctAnswers / p.totalQuestions) * 100)
          : 0,
        totalQuestions: p.totalQuestions,
        correctAnswers: p.correctAnswers
      }));

    res.json({
      success: true,
      weakAreas,
      totalSubjects: progress.length,
      averageCompletion: Math.round(
        progress.reduce((sum, p) => sum + p.overallCompletionPercentage, 0) / (progress.length || 1)
      )
    });

  } catch (error) {
    console.error('Analysis Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze progress',
      error: error.message
    });
  }
};

// @desc    Get intelligent content suggestions (for toast notifications)
// @route   POST /api/chirpgpt/suggest
// @access  Private (Student)
exports.getSuggestions = async (req, res) => {
  try {
    const userId = req.user._id;
    const { subjectId, moduleNumber, topic, activityType } = req.body;

    if (!subjectId || !moduleNumber) {
      return res.status(400).json({
        success: false,
        message: 'Subject ID and module number are required'
      });
    }

    // Get subject details
    const subject = await Subject.findById(subjectId);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    // Get student's activity history for this topic/module
    const recentActivities = await ContentActivity.find({
      student: userId,
      subject: subjectId,
      moduleNumber
    }).sort({ createdAt: -1 }).limit(10);

    // Get student's quiz performance
    const quizActivities = recentActivities.filter(a => a.activityType === 'quiz_attempted');
    const notesGenerated = recentActivities.filter(a => a.activityType === 'ai_notes_generated');
    const videosWatched = recentActivities.filter(a => a.activityType === 'video_watched');

    // Intelligent suggestion logic
    const suggestions = [];

    // Suggestion 1: If watched video but no notes generated
    if (videosWatched.length > 0 && notesGenerated.length === 0) {
      suggestions.push({
        type: 'generate_notes',
        priority: 'high',
        title: '📝 Generate Study Notes',
        message: `You've watched videos on ${topic || 'this topic'}. Generate AI notes to reinforce your learning!`,
        action: 'generate_notes',
        icon: '📝'
      });
    }

    // Suggestion 2: If watched video or generated notes but no quiz taken
    if ((videosWatched.length > 0 || notesGenerated.length > 0) && quizActivities.length === 0) {
      suggestions.push({
        type: 'take_quiz',
        priority: 'high',
        title: '🎯 Test Your Knowledge',
        message: `Ready to test what you've learned about ${topic || 'this module'}? Take a quick quiz!`,
        action: 'generate_quiz',
        icon: '🎯'
      });
    }

    // Suggestion 3: If quiz score was low, suggest reviewing notes
    const lastQuiz = quizActivities[0];
    if (lastQuiz && lastQuiz.quizData?.score < 60) {
      suggestions.push({
        type: 'review_content',
        priority: 'critical',
        title: '🔄 Review Recommended',
        message: `Your last quiz score was ${lastQuiz.quizData.score}%. Review your notes or watch related videos to improve!`,
        action: 'review',
        icon: '🔄'
      });
    }

    // Suggestion 4: If quiz score was high, suggest advancing
    if (lastQuiz && lastQuiz.quizData?.score >= 80) {
      suggestions.push({
        type: 'advance',
        priority: 'medium',
        title: '🚀 Great Progress!',
        message: `Excellent score of ${lastQuiz.quizData.score}%! Ready to move to the next module?`,
        action: 'next_module',
        icon: '🚀'
      });
    }

    // Suggestion 5: If no recent activity, encourage engagement
    if (recentActivities.length === 0) {
      suggestions.push({
        type: 'get_started',
        priority: 'medium',
        title: '👋 Let\'s Get Started',
        message: `Start learning ${subject.name} by watching videos or generating study notes!`,
        action: 'explore',
        icon: '👋'
      });
    }

    // Suggestion 6: If only watched videos, suggest interactive learning
    if (videosWatched.length >= 3 && quizActivities.length === 0 && notesGenerated.length === 0) {
      suggestions.push({
        type: 'interactive_learning',
        priority: 'high',
        title: '💡 Try Interactive Learning',
        message: `You've watched ${videosWatched.length} videos. Enhance retention with notes and quizzes!`,
        action: 'interactive',
        icon: '💡'
      });
    }

    // Get AI-powered personalized suggestion
    let aiSuggestion = null;
    if (suggestions.length > 0) {
      try {
        const model = getModel();
        
        const prompt = `You are ChirpGPT, a friendly AI learning assistant. Based on this student's activity:

Subject: ${subject.name}
Module: ${moduleNumber}
Topic: ${topic || 'General'}
Videos Watched: ${videosWatched.length}
Notes Generated: ${notesGenerated.length}
Quizzes Attempted: ${quizActivities.length}
Last Quiz Score: ${lastQuiz?.quizData?.score || 'N/A'}

Provide ONE short, encouraging suggestion (max 15 words) to help them learn better. Be friendly and use emojis sparingly.`;

        const result = await model.generateContent(prompt);
        aiSuggestion = result.response.text().trim();
      } catch (error) {
        console.error('AI suggestion error:', error);
      }
    }

    // Sort suggestions by priority
    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    suggestions.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

    res.json({
      success: true,
      suggestions: suggestions.slice(0, 3), // Return top 3 suggestions
      aiSuggestion,
      activitySummary: {
        videosWatched: videosWatched.length,
        notesGenerated: notesGenerated.length,
        quizzesAttempted: quizActivities.length,
        lastQuizScore: lastQuiz?.quizData?.score || null
      }
    });

  } catch (error) {
    console.error('Suggestions Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate suggestions',
      error: error.message
    });
  }
};

// @desc    Get study streak for motivation
// @route   GET /api/chirpgpt/streak/:subjectId?
// @access  Private (Student)
exports.getStudyStreak = async (req, res) => {
  try {
    const userId = req.user._id;
    const { subjectId } = req.params;

    const query = { student: userId };
    if (subjectId) query.subject = subjectId;

    const activities = await ContentActivity.find(query)
      .sort({ createdAt: -1 });

    if (activities.length === 0) {
      return res.json({
        success: true,
        streak: 0,
        lastActivity: null,
        todayCount: 0,
        motivationalMessage: '👋 Start your learning streak today!'
      });
    }

    // Calculate consecutive days of activity
    let streak = 1;
    const today = new Date().setHours(0, 0, 0, 0);
    const activityDates = activities.map(a => 
      new Date(a.createdAt).setHours(0, 0, 0, 0)
    );

    const uniqueDates = [...new Set(activityDates)].sort((a, b) => b - a);

    // Check if there's activity today or yesterday (streak is still active)
    const lastActivityDate = uniqueDates[0];
    const daysSinceLastActivity = Math.floor((today - lastActivityDate) / (1000 * 60 * 60 * 24));
    
    if (daysSinceLastActivity > 1) {
      // Streak broken
      streak = 0;
    } else {
      // Calculate streak
      for (let i = 0; i < uniqueDates.length - 1; i++) {
        const dayDiff = (uniqueDates[i] - uniqueDates[i + 1]) / (1000 * 60 * 60 * 24);
        if (dayDiff === 1) {
          streak++;
        } else {
          break;
        }
      }
    }

    // Get motivational message based on streak
    let motivationalMessage = '';
    if (streak === 0) {
      motivationalMessage = '💪 Start a new streak today!';
    } else if (streak === 1) {
      motivationalMessage = '🌱 Great start! Keep it going tomorrow!';
    } else if (streak < 7) {
      motivationalMessage = `🔥 ${streak}-day streak! Keep the momentum!`;
    } else if (streak < 30) {
      motivationalMessage = `⭐ Amazing ${streak}-day streak! You\'re unstoppable!`;
    } else {
      motivationalMessage = `🏆 Incredible ${streak}-day streak! You\'re a learning champion!`;
    }

    const todayCount = activityDates.filter(d => d === today).length;

    res.json({
      success: true,
      streak,
      lastActivity: activities[0].createdAt,
      todayCount,
      motivationalMessage,
      totalActivities: activities.length
    });

  } catch (error) {
    console.error('Streak Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate streak',
      error: error.message
    });
  }
};
