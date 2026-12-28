import { useState } from 'react';
import { 
  FileText, 
  Award, 
  ChevronDown, 
  ChevronRight, 
  Download,
  Loader,
  CheckCircle,
  XCircle
} from 'lucide-react';
import axios from 'axios';

const AIContentGenerator = ({ subject, syllabus, type = 'notes' }) => {
  const [selectedModule, setSelectedModule] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [generatedContent, setGeneratedContent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // For assessments
  const [questionType, setQuestionType] = useState('mixed');
  const [difficulty, setDifficulty] = useState('medium');
  const [quizResults, setQuizResults] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [markingFinished, setMarkingFinished] = useState(false);
  const [markedFinished, setMarkedFinished] = useState(false);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const generateNotes = async () => {
    if (!selectedModule || !selectedTopic) {
      setError('Please select a module and topic');
      return;
    }

    setLoading(true);
    setError(null);
    setGeneratedContent(null);

    try {
      const token = localStorage.getItem('token');
      const module = syllabus.modules.find(m => m._id === selectedModule);
      
      const response = await axios.post(
        `${API_URL}/ai-content/generate-notes`,
        {
          subjectId: subject._id,
          moduleNumber: module.moduleNumber,
          moduleName: module.title,
          topic: selectedTopic
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setGeneratedContent(response.data.notes);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate notes');
    } finally {
      setLoading(false);
    }
  };

  const generateAssessment = async () => {
    if (!selectedModule || !selectedTopic) {
      setError('Please select a module and topic');
      return;
    }

    setLoading(true);
    setError(null);
    setGeneratedContent(null);
    setAnswers({});

    try {
      const token = localStorage.getItem('token');
      const module = syllabus.modules.find(m => m._id === selectedModule);
      
      const response = await axios.post(
        `${API_URL}/ai-content/generate-assessment`,
        {
          subjectId: subject._id,
          moduleNumber: module.moduleNumber,
          moduleName: module.title,
          topic: selectedTopic,
          questionType,
          difficulty
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setGeneratedContent(response.data.assessment);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate assessment');
    } finally {
      setLoading(false);
    }
  };

  const submitAssessment = async () => {
    setSubmitting(true);
    setError(null);

    try {
      const token = localStorage.getItem('token');
      const module = syllabus.modules.find(m => m._id === selectedModule);
      
      // Combine all questions
      const allQuestions = [
        ...(generatedContent.questions || []),
        ...(generatedContent.subjective || [])
      ];

      const response = await axios.post(
        `${API_URL}/ai-content/evaluate-assessment`,
        {
          subjectId: subject._id,
          moduleNumber: module.moduleNumber,
          moduleName: module.title,
          topic: selectedTopic,
          answers,
          questions: allQuestions
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setQuizResults(response.data);
        // Quiz is automatically marked as finished via the backend activity logging
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to evaluate assessment');
    } finally {
      setSubmitting(false);
    }
  };

  const markNotesAsFinished = async () => {
    setMarkingFinished(true);
    setError(null);

    try {
      const token = localStorage.getItem('token');
      const module = syllabus.modules.find(m => m._id === selectedModule);
      
      await axios.post(
        `${API_URL}/ai-content/log-activity`,
        {
          subjectId: subject._id,
          moduleNumber: module.moduleNumber,
          moduleName: module.title,
          topic: selectedTopic,
          activityType: 'notes_accessed',
          completed: true
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMarkedFinished(true);
      setTimeout(() => setMarkedFinished(false), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark as finished');
    } finally {
      setMarkingFinished(false);
    }
  };

  const downloadNotes = () => {
    const blob = new Blob([generatedContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${subject.name}_${selectedTopic}_notes.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetGeneration = () => {
    setGeneratedContent(null);
    setQuizResults(null);
    setAnswers({});
    setError(null);
    setMarkedFinished(false);
  };

  if (!syllabus || !syllabus.modules || syllabus.modules.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
        <p>No syllabus modules available</p>
        <p className="text-sm mt-1">Module information is required to generate AI content</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Module and Topic Selection */}
      {!generatedContent && !quizResults && (
        <div className="space-y-4">
          <div>
            <h4 className="text-lg font-semibold text-gray-900 mb-3">
              {type === 'notes' ? '📝 Generate AI Study Notes' : '🎯 Generate AI Assessment'}
            </h4>
            <p className="text-sm text-gray-600 mb-4">
              Select a module and topic to generate {type === 'notes' ? 'comprehensive study notes' : 'a custom quiz'}
            </p>
          </div>

          {/* Assessment Options */}
          {type === 'assessment' && (
            <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Question Type
                </label>
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="mixed">Mixed (MCQ + Subjective)</option>
                  <option value="mcq">Multiple Choice Only</option>
                  <option value="subjective">Subjective Only</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Difficulty Level
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>
          )}

          {/* Module Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              1. Select Module
            </label>
            <div className="space-y-2">
              {syllabus.modules.sort((a, b) => a.moduleNumber - b.moduleNumber).map((module) => (
                <div key={module._id} className="border border-gray-200 rounded-lg">
                  <button
                    onClick={() => setSelectedModule(selectedModule === module._id ? null : module._id)}
                    className="cursor-target w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors text-left"
                  >
                    <span className="font-medium text-gray-900">
                      Module {module.moduleNumber}: {module.title}
                    </span>
                    {selectedModule === module._id ? (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  {selectedModule === module._id && (
                    <div className="px-4 pb-4 pt-2 bg-gray-50">
                      {/* Parse and display topics as clickable buttons */}
                      {(() => {
                        // Use topics array if available and valid, otherwise parse from content
                        let topicsToDisplay = [];
                        
                        if (module.topics && module.topics.length > 0) {
                          // Filter out course outcomes and other non-topic entries
                          topicsToDisplay = module.topics.filter(topic => 
                            topic && 
                            !topic.toLowerCase().includes('course outcome') &&
                            !topic.toLowerCase().includes('co1') &&
                            !topic.toLowerCase().includes('co2') &&
                            !topic.toLowerCase().includes('co3')
                          );
                        }
                        
                        // If no valid topics, parse from content
                        if (topicsToDisplay.length === 0 && module.content) {
                          // Split content by common delimiters: newlines, bullets, numbers, semicolons
                          const lines = module.content
                            .split(/[\n;]/) // Split by newline or semicolon
                            .map(line => line.trim())
                            .filter(line => {
                              // Filter out empty lines, module headers, and course outcomes
                              return line.length > 5 && 
                                !line.toLowerCase().startsWith('module') &&
                                !line.toLowerCase().includes('course outcome') &&
                                !line.match(/^[\d.]+$/) && // Not just numbers
                                !line.match(/^[•\-*]$/) // Not just bullets
                            })
                            .map(line => {
                              // Remove leading bullets, numbers, dashes
                              return line.replace(/^[•\-*\d.\)\s]+/, '').trim();
                            })
                            .filter(line => line.length > 5); // Keep substantial topics
                          
                          topicsToDisplay = lines.slice(0, 15); // Limit to 15 topics per module
                        }
                        
                        return topicsToDisplay.length > 0 ? (
                          <div>
                            <p className="text-xs font-semibold text-gray-700 uppercase mb-3">Click a topic to select:</p>
                            <div className="grid grid-cols-2 gap-3">
                              {topicsToDisplay.map((topic, idx) => (
                                <button
                                  key={idx}
                                  onClick={() => setSelectedTopic(topic)}
                                  className={`cursor-target px-4 py-3 rounded-lg text-sm font-medium transition-all text-left ${
                                    selectedTopic === topic
                                      ? 'bg-primary-600 text-white shadow-md'
                                      : 'bg-white border border-gray-300 text-gray-700 hover:border-primary-600 hover:text-primary-600 hover:shadow-sm'
                                  }`}
                                >
                                  {topic}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-sm text-gray-500 text-center py-4">
                            No topics available for this module
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <button
            onClick={type === 'notes' ? generateNotes : generateAssessment}
            disabled={loading || !selectedModule || !selectedTopic}
            className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                Generating {type === 'notes' ? 'Notes' : 'Assessment'}...
              </>
            ) : (
              <>
                {type === 'notes' ? <FileText className="w-5 h-5" /> : <Award className="w-5 h-5" />}
                Generate {type === 'notes' ? 'Notes' : 'Assessment'}
              </>
            )}
          </button>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-800">Error</p>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Generated Notes */}
      {type === 'notes' && generatedContent && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-lg font-semibold text-gray-900">
              Generated Notes: {selectedTopic}
            </h4>
            <div className="flex gap-2">
              <button
                onClick={markNotesAsFinished}
                disabled={markingFinished || markedFinished}
                className="cursor-target px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {markingFinished ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Marking...
                  </>
                ) : markedFinished ? (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Marked!
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Mark as Finished
                  </>
                )}
              </button>
              <button
                onClick={downloadNotes}
                className="cursor-target px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
              <button
                onClick={resetGeneration}
                className="cursor-target px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Generate New
              </button>
            </div>
          </div>
          <div className="p-6 bg-white border border-gray-200 rounded-lg">
            <div className="prose max-w-none">
              <pre className="whitespace-pre-wrap text-sm text-gray-700 font-sans">
                {generatedContent}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Generated Assessment */}
      {type === 'assessment' && generatedContent && !quizResults && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h4 className="text-lg font-semibold text-gray-900">
              Assessment: {selectedTopic}
            </h4>
            <button
              onClick={resetGeneration}
              className="cursor-target px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
          </div>

          {/* MCQ Questions */}
          {generatedContent.questions && generatedContent.questions.length > 0 && (
            <div className="space-y-4">
              <h5 className="font-semibold text-gray-900">Multiple Choice Questions</h5>
              {generatedContent.questions.map((q) => (
                <div key={q.id} className="p-4 bg-white border border-gray-200 rounded-lg">
                  <p className="font-medium text-gray-900 mb-3">
                    {q.id}. {q.question}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((option, idx) => (
                      <label
                        key={idx}
                        className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                      >
                        <input
                          type="radio"
                          name={`q_${q.id}`}
                          value={option}
                          checked={answers[q.id] === option}
                          onChange={() => setAnswers({ ...answers, [q.id]: option })}
                          className="w-4 h-4 text-primary-600"
                        />
                        <span className="text-gray-700">{option}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Subjective Questions */}
          {generatedContent.subjective && generatedContent.subjective.length > 0 && (
            <div className="space-y-4">
              <h5 className="font-semibold text-gray-900">Subjective Questions</h5>
              {generatedContent.subjective.map((q) => (
                <div key={q.id} className="p-4 bg-white border border-gray-200 rounded-lg">
                  <p className="font-medium text-gray-900 mb-3">
                    {q.id}. {q.question}
                  </p>
                  <p className="text-sm text-gray-500 mb-2">Max Marks: {q.maxMarks}</p>
                  <textarea
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    placeholder="Type your answer here..."
                    rows={4}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Submit Button */}
          <button
            onClick={submitAssessment}
            disabled={submitting}
            className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                Evaluating...
              </>
            ) : (
              <>
                <CheckCircle className="w-5 h-5" />
                Submit Assessment
              </>
            )}
          </button>
        </div>
      )}

      {/* Quiz Results */}
      {type === 'assessment' && quizResults && (
        <div className="space-y-6">
          <div className="p-6 bg-gradient-to-r from-primary-50 to-primary-100 border border-primary-200 rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-2xl font-bold text-gray-900">
                Your Score: {quizResults.score}%
              </h4>
              <span className={`px-4 py-2 rounded-full text-sm font-semibold ${
                quizResults.passed 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-red-100 text-red-800'
              }`}>
                {quizResults.passed ? '✓ Passed' : '✗ Failed'}
              </span>
            </div>
            <p className="text-gray-700">
              Correct Answers: {quizResults.correctAnswers} / {quizResults.totalQuestions}
            </p>
          </div>

          {/* Detailed Results */}
          <div className="space-y-4">
            <h5 className="font-semibold text-gray-900">Detailed Results</h5>
            {quizResults.results.map((result, idx) => (
              <div
                key={idx}
                className={`p-4 border rounded-lg ${
                  result.correct ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  {result.correct ? (
                    <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-1" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-1" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium text-gray-900 mb-2">
                      Question {result.questionId}
                    </p>
                    {result.type === 'mcq' ? (
                      <>
                        <p className="text-sm text-gray-700 mb-1">
                          Your answer: <span className="font-medium">{result.userAnswer}</span>
                        </p>
                        {!result.correct && (
                          <p className="text-sm text-gray-700 mb-1">
                            Correct answer: <span className="font-medium text-green-700">{result.correctAnswer}</span>
                          </p>
                        )}
                        <p className="text-sm text-gray-600 mt-2">
                          {result.explanation}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-gray-700 mb-1">
                          Score: {result.score} / {result.maxScore}
                        </p>
                        <p className="text-sm text-gray-600">
                          {result.feedback}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={resetGeneration}
              className="flex-1 px-6 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
            >
              Try Another Assessment
            </button>
            <button
              onClick={() => window.location.reload()}
              className="flex-1 px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
            >
              Back to Subject
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIContentGenerator;
