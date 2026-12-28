import { useState, useEffect } from 'react';
import { AlertCircle, UserX, TrendingDown, Sparkles } from 'lucide-react';
import axios from 'axios';

export function AtRiskStudentsPanel({ sectionId }) {
  const [atRiskStudents, setAtRiskStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const fetchAtRiskStudents = async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/ai/insights/at-risk?sectionId=${sectionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        setAtRiskStudents(response.data.atRiskStudents);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch at-risk students');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (sectionId) {
      fetchAtRiskStudents();
    }
  }, [sectionId]);

  const getRiskColor = (level) => {
    switch (level) {
      case 'high': return 'bg-red-500';
      case 'medium': return 'bg-orange-700';
      case 'low': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const getRiskBorderColor = (level) => {
    switch (level) {
      case 'high': return 'border-red-200 bg-red-50';
      case 'medium': return 'border-orange-200 bg-orange-50';
      case 'low': return 'border-yellow-200 bg-yellow-50';
      default: return 'border-gray-200 bg-gray-50';
    }
  };

  if (loading) {
    return (
      <div className="p-6 bg-white rounded-lg border border-gray-200">
        <div className="flex items-center gap-3">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
          <span className="text-gray-700">Loading at-risk predictions...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
        <p className="text-red-700 text-sm">{error}</p>
      </div>
    );
  }

  if (atRiskStudents.length === 0) {
    return (
      <div className="p-6 bg-green-50 border border-green-200 rounded-lg text-center">
        <p className="text-green-700 font-medium">🎉 No students identified as at-risk!</p>
        <p className="text-sm text-gray-600 mt-1">All students are performing well.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-6 h-6 text-red-600" />
          <h3 className="text-lg font-semibold text-gray-900">At-Risk Students</h3>
          <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-full">
            {atRiskStudents.length}
          </span>
        </div>
        <button
          onClick={fetchAtRiskStudents}
          className="cursor-target text-sm text-purple-600 hover:text-purple-700 font-medium"
        >
          Refresh
        </button>
      </div>

      {/* AI Badge */}
      <div className="flex items-center gap-2 p-3 bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg">
        <Sparkles className="w-4 h-4 text-purple-600" />
        <span className="text-sm text-purple-700 font-medium">Based on grades, missed work and attendance</span>
      </div>

      {/* Students List */}
      <div className="space-y-3">
        {atRiskStudents.map((student) => (
          <div
            key={student.studentId}
            className={`p-4 border rounded-lg ${getRiskBorderColor(student.riskLevel)}`}
          >
            {/* Student Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0">
                  <UserX className="w-5 h-5 text-gray-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">{student.studentName}</h4>
                  <p className="text-xs text-gray-500">{student.studentId}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-1 ${getRiskColor(student.riskLevel)} text-white text-xs font-bold rounded uppercase`}>
                  {student.riskLevel} Risk
                </span>
              </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-3 gap-2 mb-3 text-center">
              <div className="p-2 bg-white rounded border border-gray-200">
                <div className="text-xs text-gray-600">Avg Grade</div>
                <div className="text-sm font-bold text-gray-900">{student.avgGrade || 'N/A'}</div>
              </div>
              <div className="p-2 bg-white rounded border border-gray-200">
                <div className="text-xs text-gray-600">Attendance</div>
                <div className="text-sm font-bold text-gray-900">{student.attendanceRate}%</div>
              </div>
              <div className="p-2 bg-white rounded border border-gray-200">
                <div className="text-xs text-gray-600">Trend</div>
                <div className="flex items-center justify-center gap-1">
                  <TrendingDown className="w-3 h-3 text-red-600" />
                  <span className="text-sm font-bold text-red-600">{student.gradeTrend}</span>
                </div>
              </div>
            </div>

            {/* Reasons */}
            <div className="mb-3">
              <h5 className="text-xs font-semibold text-gray-700 mb-1">Risk Factors:</h5>
              <ul className="space-y-1">
                {student.reasons.map((reason, idx) => (
                  <li key={idx} className="text-xs text-gray-700 flex items-start gap-2">
                    <span className="text-red-500">•</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Recommendations */}
            <div className="mb-3">
              <h5 className="text-xs font-semibold text-gray-700 mb-1">Recommendations:</h5>
              <ul className="space-y-1">
                {student.recommendations.map((rec, idx) => (
                  <li key={idx} className="text-xs text-gray-700 flex items-start gap-2">
                    <span className="text-blue-500">→</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
