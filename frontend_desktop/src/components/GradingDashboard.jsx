import { useState, useEffect } from 'react';
import { X, CheckCircle, Clock, FileText, Award, MessageSquare, Zap } from 'lucide-react';
import axios from 'axios';

export function GradingDashboard({ isOpen, onClose, assignmentId, assignmentTitle, assignmentType }) {
  const [submissions, setSubmissions] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [grading, setGrading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [gradeForm, setGradeForm] = useState({ score: '', feedback: '' });

  useEffect(() => {
    if (isOpen && assignmentId) {
      fetchSubmissions();
    }
  }, [isOpen, assignmentId]);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/assignments/${assignmentId}/submissions`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSubmissions(response.data.submissions);
        setStatistics(response.data.statistics);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch submissions');
    } finally {
      setLoading(false);
    }
  };

  const handleAutoGrade = async () => {
    try {
      setGrading(true);
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.post(
        `${API_URL}/assignments/${assignmentId}/auto-grade`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        fetchSubmissions();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Auto-grading failed');
    } finally {
      setGrading(false);
    }
  };

  const handleGradeSubmission = async () => {
    try {
      setGrading(true);
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.put(
        `${API_URL}/assignments/submissions/${selectedSubmission._id}/grade`,
        {
          score: parseFloat(gradeForm.score),
          feedback: gradeForm.feedback
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        fetchSubmissions();
        setSelectedSubmission(null);
        setGradeForm({ score: '', feedback: '' });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to grade submission');
    } finally {
      setGrading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'graded': return 'bg-green-100 text-green-800 border-green-200';
      case 'submitted': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'graded': return <CheckCircle className="w-4 h-4" />;
      case 'submitted': return <Clock className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-green-600 to-emerald-600">
            <div>
              <h2 className="text-xl font-semibold text-white">Grading Dashboard</h2>
              <p className="text-sm text-green-100">{assignmentTitle}</p>
            </div>
            <button
              onClick={onClose}
              className="cursor-target p-2 text-white hover:bg-white/20 rounded-md transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-10rem)]">
            {error && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
                {error}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
              </div>
            ) : (
              <>
                {/* Statistics */}
                {statistics && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <p className="text-sm font-medium text-blue-900">Total Submissions</p>
                      </div>
                      <p className="text-2xl font-bold text-blue-900">{statistics.totalSubmissions}</p>
                    </div>

                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        <p className="text-sm font-medium text-green-900">Graded</p>
                      </div>
                      <p className="text-2xl font-bold text-green-900">{statistics.gradedSubmissions}</p>
                    </div>

                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <Clock className="w-4 h-4 text-yellow-600" />
                        <p className="text-sm font-medium text-yellow-900">Pending</p>
                      </div>
                      <p className="text-2xl font-bold text-yellow-900">{statistics.pendingGrading}</p>
                    </div>

                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <Award className="w-4 h-4 text-purple-600" />
                        <p className="text-sm font-medium text-purple-900">Avg Score</p>
                      </div>
                      <p className="text-2xl font-bold text-purple-900">{statistics.averageScore}%</p>
                    </div>
                  </div>
                )}

                {/* Auto-grade button for quizzes */}
                {assignmentType === 'quiz' && statistics?.pendingGrading > 0 && (
                  <div className="mb-6">
                    <button
                      onClick={handleAutoGrade}
                      disabled={grading}
                      className="cursor-target flex items-center gap-2 px-4 py-2 bg-purple-600 text-white font-medium rounded-md hover:bg-purple-700 transition disabled:opacity-50"
                    >
                      <Zap className="w-4 h-4" />
                      {grading ? 'Auto-grading...' : 'Auto-grade All Quizzes'}
                    </button>
                  </div>
                )}

                {/* Submissions List */}
                <div className="space-y-3">
                  {submissions.length > 0 ? (
                    submissions.map((submission) => (
                      <div
                        key={submission._id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <p className="font-medium text-gray-900">{submission.student.name}</p>
                              <span className={`px-2 py-1 text-xs font-medium rounded border flex items-center gap-1 ${getStatusColor(submission.status)}`}>
                                {getStatusIcon(submission.status)}
                                {submission.status}
                              </span>
                              {submission.isLate && (
                                <span className="px-2 py-1 text-xs font-medium rounded bg-red-100 text-red-800 border border-red-200">
                                  Late
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600">{submission.student.email}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              Submitted: {new Date(submission.submittedAt).toLocaleString()}
                            </p>
                          </div>

                          <div className="flex items-center gap-4">
                            {submission.status === 'graded' && (
                              <div className="text-right">
                                <p className="text-sm text-gray-600">Score</p>
                                <p className="text-lg font-bold text-green-600">
                                  {submission.score}/{submission.totalMarks}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {Math.round((submission.score / submission.totalMarks) * 100)}%
                                </p>
                              </div>
                            )}

                            {submission.status === 'submitted' && (
                              <button
                                onClick={() => {
                                  setSelectedSubmission(submission);
                                  setGradeForm({
                                    score: '',
                                    feedback: submission.feedback || ''
                                  });
                                }}
                                className="cursor-target px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 transition"
                              >
                                Grade
                              </button>
                            )}
                          </div>
                        </div>

                        {submission.feedback && submission.status === 'graded' && (
                          <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-md">
                            <div className="flex items-start gap-2">
                              <MessageSquare className="w-4 h-4 text-blue-600 mt-0.5" />
                              <div>
                                <p className="text-xs font-medium text-blue-900 mb-1">Feedback</p>
                                <p className="text-sm text-blue-800">{submission.feedback}</p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-8">No submissions yet</p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Grading Modal */}
          {selectedSubmission && (
            <div className="fixed inset-0 bg-black/50 z-60 flex items-center justify-center p-4">
              <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
                <div className="p-6 border-b border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Grade Submission - {selectedSubmission.student.name}
                  </h3>
                </div>

                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Score (out of {selectedSubmission.totalMarks})
                    </label>
                    <input
                      type="number"
                      value={gradeForm.score}
                      onChange={(e) => setGradeForm(prev => ({ ...prev, score: e.target.value }))}
                      min="0"
                      max={selectedSubmission.totalMarks}
                      step="0.5"
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Feedback</label>
                    <textarea
                      value={gradeForm.feedback}
                      onChange={(e) => setGradeForm(prev => ({ ...prev, feedback: e.target.value }))}
                      rows={4}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      placeholder="Provide feedback to the student..."
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200 bg-gray-50">
                  <button
                    onClick={() => {
                      setSelectedSubmission(null);
                      setGradeForm({ score: '', feedback: '' });
                    }}
                    disabled={grading}
                    className="cursor-target px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-md transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleGradeSubmission}
                    disabled={grading || !gradeForm.score}
                    className="cursor-target px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-md transition disabled:opacity-50"
                  >
                    {grading ? 'Submitting...' : 'Submit Grade'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
