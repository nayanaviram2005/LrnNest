const { getModel } = require('../services/gemini');
const ContentActivity = require('../models/ContentActivity');
const Subject = require('../models/Subject');
const Syllabus = require('../models/Syllabus');
const StudentProgress = require('../models/StudentProgress');
const StudentAssignment = require('../models/StudentAssignment');


// @desc    Generate AI Notes for a topic
// @route   POST /api/ai-content/generate-notes
// @access  Private (Student)
exports.generateNotes = async (req, res) => {
  try {
    const { subjectId, moduleNumber, moduleName, topic } = req.body;
    const studentId = req.user._id;

    if (!subjectId || !moduleNumber || !topic) {
      return res.status(400).json({
        success: false,
        message: 'Subject, module number, and topic are required'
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

    // Generate notes using Gemini
    const model = getModel();
    
    const prompt = `You are an expert educator creating comprehensive study notes.

Subject: ${subject.name} (${subject.code})
Module ${moduleNumber}: ${moduleName}
Topic: ${topic}

Generate detailed, well-structured study notes that include:
1. Introduction to the topic
2. Key concepts and definitions
3. Important points and explanations
4. Examples where applicable
5. Summary and key takeaways

Format the notes in a clear, student-friendly manner with proper headings and bullet points.`;

    const result = await model.generateContent(prompt);
    const notes = result.response.text();

    // Log this activity
    await ContentActivity.create({
      student: studentId,
      subject: subjectId,
      moduleNumber,
      moduleName: moduleName || `Module ${moduleNumber}`,
      topic,
      activityType: 'ai_notes_generated',
      completed: true
    });

    res.json({
      success: true,
      notes,
      topic,
      moduleNumber
    });

  } catch (error) {
    console.error('Generate Notes Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate notes',
      error: error.message
    });
  }
};

// @desc    Generate AI Assessment (Quiz)
// @route   POST /api/ai-content/generate-assessment
// @access  Private (Student)
exports.generateAssessment = async (req, res) => {
  try {
    const { subjectId, moduleNumber, moduleName, topic, questionType = 'mixed', difficulty = 'medium' } = req.body;
    const studentId = req.user._id;

    if (!subjectId || !moduleNumber || !topic) {
      return res.status(400).json({
        success: false,
        message: 'Subject, module number, and topic are required'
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

    // Check student's previous performance for adaptive learning
    const previousActivities = await ContentActivity.find({
      student: studentId,
      subject: subjectId,
      activityType: 'quiz_attempted'
    }).sort({ createdAt: -1 }).limit(5);

    let adaptiveInstructions = '';
    if (previousActivities.length > 0) {
      const avgScore = previousActivities.reduce((sum, act) => 
        sum + (act.quizData?.score || 0), 0) / previousActivities.length;
      
      if (avgScore < 50) {
        adaptiveInstructions = 'Focus on fundamental concepts with simpler questions. Include more hints and explanations.';
      } else if (avgScore > 80) {
        adaptiveInstructions = 'Include more challenging application-based questions.';
      }
    }

    const model = getModel();
    
    let prompt = `You are an expert educator creating an assessment.

Subject: ${subject.name} (${subject.code})
Module ${moduleNumber}: ${moduleName}
Topic: ${topic}
Difficulty: ${difficulty}
${adaptiveInstructions}

`;

    if (questionType === 'mcq' || questionType === 'mixed') {
      prompt += `Generate 5 multiple-choice questions in JSON format:
{
  "questions": [
    {
      "id": 1,
      "type": "mcq",
      "question": "Question text",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "A",
      "explanation": "Why this is correct"
    }
  ]
}`;
    }

    if (questionType === 'subjective' || questionType === 'mixed') {
      prompt += `
Also generate 3 subjective short-answer questions in JSON format:
{
  "subjective": [
    {
      "id": 1,
      "type": "subjective",
      "question": "Question text",
      "keyPoints": ["Key point 1", "Key point 2"],
      "maxMarks": 10
    }
  ]
}`;
    }

    prompt += `\n\nIMPORTANT: Return ONLY valid JSON, no additional text.`;

    const result = await model.generateContent(prompt);
    let responseText = result.response.text();
    
    // Clean up response to extract JSON
    responseText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    const assessment = JSON.parse(responseText);

    res.json({
      success: true,
      assessment,
      topic,
      moduleNumber,
      questionType
    });

  } catch (error) {
    console.error('Generate Assessment Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate assessment',
      error: error.message
    });
  }
};

// @desc    Submit and Evaluate Assessment
// @route   POST /api/ai-content/evaluate-assessment
// @access  Private (Student)
exports.evaluateAssessment = async (req, res) => {
  try {
    const { subjectId, moduleNumber, moduleName, topic, answers, questions } = req.body;
    const studentId = req.user._id;

    if (!answers || !questions) {
      return res.status(400).json({
        success: false,
        message: 'Answers and questions are required'
      });
    }

    let correctAnswers = 0;
    let totalQuestions = questions.length;
    const results = [];

    // Evaluate MCQ questions
    for (const question of questions) {
      if (question.type === 'mcq') {
        const userAnswer = answers[question.id];
        const isCorrect = userAnswer === question.correctAnswer;
        if (isCorrect) correctAnswers++;
        
        results.push({
          questionId: question.id,
          type: 'mcq',
          correct: isCorrect,
          userAnswer,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation
        });
      } else if (question.type === 'subjective') {
        // Use AI to evaluate subjective answers
        const userAnswer = answers[question.id];
        
        const model = getModel();
        const evalPrompt = `Evaluate this answer:

Question: ${question.question}
Key Points Expected: ${question.keyPoints.join(', ')}
Maximum Marks: ${question.maxMarks}
Student's Answer: ${userAnswer}

Provide evaluation in JSON format:
{
  "score": <marks out of ${question.maxMarks}>,
  "feedback": "Brief constructive feedback",
  "correct": <true if score >= 60% of max marks, else false>
}

Return ONLY valid JSON.`;

        try {
          const evalResult = await model.generateContent(evalPrompt);
          let evalText = evalResult.response.text().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
          const evaluation = JSON.parse(evalText);
          
          if (evaluation.correct) correctAnswers++;
          
          results.push({
            questionId: question.id,
            type: 'subjective',
            correct: evaluation.correct,
            score: evaluation.score,
            maxScore: question.maxMarks,
            feedback: evaluation.feedback
          });
        } catch (err) {
          console.error('Subjective evaluation error:', err);
          results.push({
            questionId: question.id,
            type: 'subjective',
            correct: false,
            score: 0,
            maxScore: question.maxMarks,
            feedback: 'Could not evaluate answer'
          });
        }
      }
    }

    const score = Math.round((correctAnswers / totalQuestions) * 100);

    // Log quiz activity
    await ContentActivity.create({
      student: studentId,
      subject: subjectId,
      moduleNumber,
      moduleName: moduleName || `Module ${moduleNumber}`,
      topic,
      activityType: 'quiz_attempted',
      completed: true,
      quizData: {
        quizId: `quiz_${Date.now()}`,
        score,
        totalQuestions,
        correctAnswers,
        incorrectAnswers: totalQuestions - correctAnswers,
        questionType: questions[0]?.type || 'mixed'
      }
    });

    // Update student progress
    await updateStudentProgress(studentId, subjectId);
    // No leaderboard points here: the questions and answers come from the browser.

    res.json({
      success: true,
      score,
      correctAnswers,
      totalQuestions,
      results,
      passed: score >= 60
    });

  } catch (error) {
    console.error('Evaluate Assessment Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to evaluate assessment',
      error: error.message
    });
  }
};

// @desc    Get student activity analytics
// @route   GET /api/ai-content/analytics/:subjectId?
// @access  Private (Student)
exports.getActivityAnalytics = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId } = req.params;

    const query = { student: studentId };
    if (subjectId) query.subject = subjectId;

    const activities = await ContentActivity.find(query)
      .populate('subject', 'name code')
      .sort({ createdAt: -1 });

    // Calculate analytics
    const analytics = {
      totalActivities: activities.length,
      byType: {
        videosWatched: activities.filter(a => a.activityType === 'video_watched').length,
        notesAccessed: activities.filter(a => a.activityType === 'notes_accessed').length,
        aiNotesGenerated: activities.filter(a => a.activityType === 'ai_notes_generated').length,
        quizzesAttempted: activities.filter(a => a.activityType === 'quiz_attempted').length
      },
      totalVideoDuration: activities
        .filter(a => a.activityType === 'video_watched')
        .reduce((sum, a) => sum + (a.duration || 0), 0),
      quizPerformance: {
        totalAttempts: 0,
        averageScore: 0,
        highestScore: 0,
        lowestScore: 100
      },
      modulesCovered: new Set(activities.map(a => a.moduleNumber)).size,
      topicsCovered: new Set(activities.map(a => a.topic)).size,
      recentActivities: activities.slice(0, 10)
    };

    // Calculate quiz performance
    const quizActivities = activities.filter(a => a.activityType === 'quiz_attempted');
    if (quizActivities.length > 0) {
      const scores = quizActivities.map(a => a.quizData?.score || 0);
      analytics.quizPerformance = {
        totalAttempts: quizActivities.length,
        averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
        highestScore: Math.max(...scores),
        lowestScore: Math.min(...scores)
      };
    }

    res.json({
      success: true,
      analytics
    });

  } catch (error) {
    console.error('Get Analytics Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch analytics',
      error: error.message
    });
  }
};

// @desc    Get detailed progress with topic counts
// @route   GET /api/ai-content/progress/:subjectId
// @access  Private (Student)
exports.getDetailedProgress = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId } = req.params;

    // Get syllabus to count modules and topics
    const syllabus = await Syllabus.findOne({ subject: subjectId }).sort({ createdAt: -1 });
    
    if (!syllabus) {
      return res.json({
        success: true,
        progress: {
          totalModules: 0,
          totalTopics: 0,
          completedTopics: 0,
          completionPercentage: 0
        }
      });
    }

    // Count total topics across all modules
    let totalTopics = 0;
    const moduleTopicCounts = {};
    
    syllabus.modules.forEach(module => {
      let topicsInModule = [];
      
      // Use topics array if available
      if (module.topics && module.topics.length > 0) {
        topicsInModule = module.topics.filter(topic => 
          topic && 
          !topic.toLowerCase().includes('course outcome') &&
          !topic.toLowerCase().includes('co1') &&
          !topic.toLowerCase().includes('co2') &&
          !topic.toLowerCase().includes('co3')
        );
      }
      
      // Parse from content if topics array is empty
      if (topicsInModule.length === 0 && module.content) {
        const lines = module.content
          .split(/[\n;]/)
          .map(line => line.trim())
          .filter(line => {
            return line.length > 5 && 
              !line.toLowerCase().startsWith('module') &&
              !line.toLowerCase().includes('course outcome') &&
              !line.match(/^[\d.]+$/) &&
              !line.match(/^[•\-*]$/);
          })
          .map(line => line.replace(/^[•\-*\d.\)\s]+/, '').trim())
          .filter(line => line.length > 5);
        
        topicsInModule = lines.slice(0, 15);
      }
      
      moduleTopicCounts[module.moduleNumber] = topicsInModule.length;
      totalTopics += topicsInModule.length;
    });

    // Get completed activities
    const activities = await ContentActivity.find({
      student: studentId,
      subject: subjectId,
      completed: true
    });

    // Count unique topics completed (notes or quizzes)
    const completedTopics = new Set(
      activities
        .filter(a => a.topic && (a.activityType === 'notes_accessed' || a.activityType === 'quiz_attempted'))
        .map(a => `${a.moduleNumber}-${a.topic}`)
    ).size;

    const completionPercentage = totalTopics > 0 
      ? Math.round((completedTopics / totalTopics) * 100) 
      : 0;

    res.json({
      success: true,
      progress: {
        totalModules: syllabus.modules.length,
        totalTopics,
        completedTopics,
        completionPercentage,
        moduleTopicCounts,
        activities: {
          notes: activities.filter(a => a.activityType === 'notes_accessed').length,
          quizzes: activities.filter(a => a.activityType === 'quiz_attempted').length,
          videos: activities.filter(a => a.activityType === 'video_watched').length
        }
      }
    });

  } catch (error) {
    console.error('Get Detailed Progress Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch progress',
      error: error.message
    });
  }
};

// @desc    Get subject-wise learning summary
// @route   GET /api/ai-content/learning-summary
// @access  Private (Student)
exports.getLearningSummary = async (req, res) => {
  try {
    const studentId = req.user._id;

    // Get active assignment to know enrolled subjects
    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    });

    if (!assignment) {
      return res.json({
        success: true,
        summary: []
      });
    }

    const summary = [];

    const subjectIds = await Subject.distinct('_id', { branch: assignment.branch, academicYear: assignment.academicYear, isActive: true });

    for (const subjectId of subjectIds) {
      // Get activities for this subject
      const activities = await ContentActivity.find({
        student: studentId,
        subject: subjectId
      });

      // Get progress
      const progress = await StudentProgress.findOne({
        student: studentId,
        subject: subjectId
      });

      // Get subject details
      const subject = await Subject.findById(subjectId);

      // Get syllabus for topic counting
      const syllabus = await Syllabus.findOne({ subject: subjectId }).sort({ createdAt: -1 });
      let totalTopics = 0;
      
      if (syllabus && syllabus.modules) {
        syllabus.modules.forEach(module => {
          let topicsInModule = [];
          
          if (module.topics && module.topics.length > 0) {
            topicsInModule = module.topics.filter(topic => 
              topic && !topic.toLowerCase().includes('course outcome')
            );
          }
          
          if (topicsInModule.length === 0 && module.content) {
            const lines = module.content
              .split(/[\n;]/)
              .map(line => line.trim())
              .filter(line => line.length > 5 && !line.toLowerCase().startsWith('module'))
              .map(line => line.replace(/^[•\-*\d.\)\s]+/, '').trim())
              .filter(line => line.length > 5);
            topicsInModule = lines.slice(0, 15);
          }
          
          totalTopics += topicsInModule.length;
        });
      }

      // Count unique completed topics
      const completedTopics = new Set(
        activities
          .filter(a => a.topic && (a.activityType === 'notes_accessed' || a.activityType === 'quiz_attempted'))
          .map(a => `${a.moduleNumber}-${a.topic}`)
      ).size;

      // Calculate quiz stats
      const quizActivities = activities.filter(a => a.activityType === 'quiz_attempted');
      const quizScores = quizActivities.map(a => a.quizData?.score || 0);

      const completionPercentage = totalTopics > 0 
        ? Math.round((completedTopics / totalTopics) * 100)
        : progress?.overallCompletionPercentage || 0;

      summary.push({
        subject: {
          _id: subject._id,
          name: subject.name,
          code: subject.code
        },
        progress: completionPercentage,
        totalTopics,
        completedTopics,
        activities: {
          total: activities.length,
          videos: activities.filter(a => a.activityType === 'video_watched').length,
          notes: activities.filter(a => a.activityType === 'notes_accessed').length,
          quizzes: quizActivities.length
        },
        quizPerformance: quizScores.length > 0 ? {
          attempts: quizScores.length,
          averageScore: Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length),
          lastScore: quizScores[quizScores.length - 1]
        } : null,
        modulesCovered: new Set(activities.map(a => a.moduleNumber)).size,
        lastActivity: activities.length > 0 ? activities[activities.length - 1].createdAt : null
      });
    }

    res.json({
      success: true,
      summary
    });

  } catch (error) {
    console.error('Get Learning Summary Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch learning summary',
      error: error.message
    });
  }
};

// @desc    Log content activity (video/notes access)
// @route   POST /api/ai-content/log-activity
// @access  Private (Student)
exports.logActivity = async (req, res) => {
  try {
    const { subjectId, moduleNumber, moduleName, topic, activityType, videoId, duration } = req.body;
    const studentId = req.user._id;

    await ContentActivity.create({
      student: studentId,
      subject: subjectId,
      moduleNumber,
      moduleName: moduleName || `Module ${moduleNumber}`,
      topic,
      activityType,
      videoId,
      duration,
      completed: true
    });

    // Update student progress
    await updateStudentProgress(studentId, subjectId);

    res.json({
      success: true,
      message: 'Activity logged successfully'
    });

  } catch (error) {
    console.error('Log Activity Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to log activity',
      error: error.message
    });
  }
};

// Helper function to update student progress
async function updateStudentProgress(studentId, subjectId) {
  try {
    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    });

    if (!assignment) return;

    // Get all activities for this subject
    const activities = await ContentActivity.find({
      student: studentId,
      subject: subjectId
    });

    // Get syllabus to know total modules
    const syllabus = await Syllabus.findOne({ subject: subjectId }).sort({ createdAt: -1 });
    const totalModules = syllabus?.modules?.length || 1;

    // Calculate unique modules covered
    const modulesWithActivity = new Set(activities.map(a => a.moduleNumber));
    const modulesCovered = modulesWithActivity.size;

    // Calculate completion percentage
    const completionPercentage = Math.round((modulesCovered / totalModules) * 100);

    // Update or create progress
    await StudentProgress.findOneAndUpdate(
      {
        student: studentId,
        subject: subjectId,
        section: assignment.section
      },
      {
        $set: {
          overallCompletionPercentage: completionPercentage
        }
      },
      { upsert: true }
    );

  } catch (error) {
    console.error('Update progress error:', error);
  }
}

module.exports = {
  generateNotes: exports.generateNotes,
  generateAssessment: exports.generateAssessment,
  evaluateAssessment: exports.evaluateAssessment,
  logActivity: exports.logActivity,
  getActivityAnalytics: exports.getActivityAnalytics,
  getLearningSummary: exports.getLearningSummary,
  getDetailedProgress: exports.getDetailedProgress
};
