const { generateText } = require('./gemini');

class AIService {
  async generateContent(prompt) {
    try {
      return await generateText(prompt);
    } catch (error) {
      console.error('Gemini API Error:', error.message);
      throw new Error('Failed to generate AI insights');
    }
  }

  // Analyze student performance and provide insights
  async analyzeStudentPerformance(studentData) {
    const prompt = `
You are an educational AI assistant analyzing student performance data. Provide actionable insights in JSON format.

Student Data:
- Name: ${studentData.name}
- Average Progress: ${studentData.averageProgress}%
- Assignment Score: ${studentData.assignmentScore}%
- Quiz Score: ${studentData.quizScore}%
- Attendance: ${studentData.attendance}%
- Subjects: ${JSON.stringify(studentData.subjects)}

Analyze this data and provide:
1. Performance summary (2-3 sentences)
2. Identified learning gaps (array of strings)
3. Recommended focus areas (array of strings)
4. Personalized study suggestions (array of strings)
5. Risk level (low/medium/high)
6. Predicted grade trend (improving/stable/declining)

Return ONLY valid JSON in this exact format:
{
  "summary": "string",
  "learningGaps": ["string"],
  "recommendedFocusAreas": ["string"],
  "studySuggestions": ["string"],
  "riskLevel": "low|medium|high",
  "gradeTrend": "improving|stable|declining"
}`;

    try {
      const response = await this.generateContent(prompt);
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('Invalid JSON response');
    } catch (error) {
      console.error('Error parsing AI response:', error);
      // Return fallback insights based on data
      return this.generateFallbackInsights(studentData);
    }
  }

  // Analyze class performance
  async analyzeClassPerformance(classData) {
    const prompt = `
You are an educational AI assistant analyzing class-wide performance data. Provide actionable insights in JSON format.

Class Data:
- Section: ${classData.sectionName}
- Total Students: ${classData.totalStudents}
- Average Progress: ${classData.averageProgress}%
- Submission Rate: ${classData.submissionRate}%
- Top Performers: ${classData.topPerformersCount}
- Struggling Students: ${classData.strugglingCount}
- Subject-wise Performance: ${JSON.stringify(classData.subjectPerformance)}

Analyze this data and provide:
1. Overall class health assessment (2-3 sentences)
2. Strengths of the class (array of strings)
3. Areas needing attention (array of strings)
4. Teaching recommendations (array of strings)
5. Intervention suggestions for struggling students (array of strings)

Return ONLY valid JSON in this exact format:
{
  "classHealth": "string",
  "strengths": ["string"],
  "areasOfConcern": ["string"],
  "teachingRecommendations": ["string"],
  "interventionSuggestions": ["string"]
}`;

    try {
      const response = await this.generateContent(prompt);
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('Invalid JSON response');
    } catch (error) {
      console.error('Error parsing AI response:', error);
      return this.generateFallbackClassInsights(classData);
    }
  }

  // Generate adaptive quiz questions
  async generateAdaptiveQuiz(topicData) {
    const prompt = `
Generate 5 quiz questions for the following topic, with varying difficulty levels.

Topic: ${topicData.topic}
Subject: ${topicData.subject}
Difficulty Distribution: 2 easy, 2 medium, 1 hard
Student's weak areas: ${topicData.weakAreas?.join(', ') || 'None specified'}

For each question, provide:
- Question text
- 4 options (A, B, C, D)
- Correct answer (A, B, C, or D)
- Difficulty level (easy, medium, hard)
- Explanation of the correct answer

Return ONLY valid JSON array in this format:
[
  {
    "question": "string",
    "options": ["A. string", "B. string", "C. string", "D. string"],
    "correctAnswer": "A|B|C|D",
    "difficulty": "easy|medium|hard",
    "explanation": "string"
  }
]`;

    try {
      const response = await this.generateContent(prompt);
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('Invalid JSON response');
    } catch (error) {
      console.error('Error generating quiz:', error);
      return [];
    }
  }

  // Generate personalized learning path
  async generateLearningPath(studentData) {
    const prompt = `
Create a personalized learning path for a student based on their performance data.

Student Performance:
- Current Progress: ${studentData.progress}%
- Completed Modules: ${studentData.completedModules}
- Pending Modules: ${studentData.pendingModules}
- Weak Areas: ${studentData.weakAreas?.join(', ') || 'None'}
- Strong Areas: ${studentData.strongAreas?.join(', ') || 'None'}

Provide a structured learning path with:
1. Next recommended modules (in order, array of strings)
2. Estimated time for each module (array of strings, e.g., "2 hours")
3. Learning strategy (string, 2-3 sentences)
4. Additional resources needed (array of strings)

Return ONLY valid JSON in this format:
{
  "recommendedModules": ["string"],
  "estimatedTime": ["string"],
  "learningStrategy": "string",
  "additionalResources": ["string"]
}`;

    try {
      const response = await this.generateContent(prompt);
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('Invalid JSON response');
    } catch (error) {
      console.error('Error generating learning path:', error);
      return this.generateFallbackLearningPath(studentData);
    }
  }

  // Fallback insights when AI fails
  generateFallbackInsights(studentData) {
    const riskLevel = studentData.averageProgress < 50 ? 'high' : 
                     studentData.averageProgress < 70 ? 'medium' : 'low';
    
    const gradeTrend = studentData.averageProgress >= 75 ? 'improving' :
                      studentData.averageProgress >= 50 ? 'stable' : 'declining';

    return {
      summary: `Student shows ${studentData.averageProgress}% average progress. ${riskLevel === 'high' ? 'Requires immediate attention.' : 'Performance is acceptable.'}`,
      learningGaps: studentData.averageProgress < 70 ? 
        ['Needs more practice in core concepts', 'Assignment completion needs improvement'] : 
        ['Minor gaps in advanced topics'],
      recommendedFocusAreas: studentData.subjects
        ?.filter(s => s.progress < 60)
        .map(s => s.name) || ['General review recommended'],
      studySuggestions: [
        'Review lecture notes regularly',
        'Complete all assignments on time',
        'Participate actively in class discussions',
        'Seek help from teachers when needed'
      ],
      riskLevel,
      gradeTrend
    };
  }

  generateFallbackClassInsights(classData) {
    return {
      classHealth: `Class performance is ${classData.averageProgress >= 70 ? 'good' : 'needs improvement'} with ${classData.totalStudents} students and ${Math.round(classData.submissionRate)}% submission rate.`,
      strengths: [
        classData.submissionRate > 80 ? 'High assignment submission rate' : null,
        classData.topPerformersCount > classData.totalStudents * 0.2 ? 'Good number of top performers' : null,
        'Active class participation'
      ].filter(Boolean),
      areasOfConcern: [
        classData.strugglingCount > classData.totalStudents * 0.3 ? 'High number of struggling students' : null,
        classData.submissionRate < 60 ? 'Low assignment submission rate' : null,
        classData.averageProgress < 60 ? 'Below average class progress' : null
      ].filter(Boolean),
      teachingRecommendations: [
        'Conduct regular doubt-clearing sessions',
        'Provide additional practice materials',
        'Use more interactive teaching methods'
      ],
      interventionSuggestions: [
        'One-on-one sessions with struggling students',
        'Peer tutoring programs',
        'Additional study groups'
      ]
    };
  }

  generateFallbackLearningPath(studentData) {
    return {
      recommendedModules: studentData.pendingModules?.slice(0, 3) || ['Review basics', 'Practice problems', 'Advanced concepts'],
      estimatedTime: ['2 hours', '3 hours', '2.5 hours'],
      learningStrategy: 'Focus on completing pending modules systematically. Start with foundational concepts before moving to advanced topics.',
      additionalResources: [
        'Video tutorials',
        'Practice problem sets',
        'Reference textbooks'
      ]
    };
  }
}

module.exports = new AIService();
