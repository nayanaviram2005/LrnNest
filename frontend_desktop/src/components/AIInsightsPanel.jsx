import { useState } from 'react';
import { Sparkles, TrendingDown, TrendingUp, AlertTriangle, Target, Lightbulb, Brain } from 'lucide-react';
import axios from 'axios';

export function AIInsightsPanel({ studentId, sectionId, type = 'student' }) {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const fetchInsights = async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');
      
      const endpoint = type === 'student' 
        ? `${API_URL}/ai/insights/student?studentId=${studentId}&sectionId=${sectionId}`
        : `${API_URL}/ai/insights/class?sectionId=${sectionId}`;

      const response = await axios.get(endpoint, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        setInsights(response.data.insights);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate AI insights');
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (level) => {
    switch (level) {
      case 'high': return 'bg-red-100 text-red-700 border-red-200';
      case 'medium': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'low': return 'bg-green-100 text-green-700 border-green-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getTrendIcon = (trend) => {
    switch (trend) {
      case 'improving': return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'declining': return <TrendingDown className="w-4 h-4 text-red-600" />;
      default: return <div className="w-4 h-4" />;
    }
  };

  if (!insights && !loading) {
    return (
      <button
        onClick={fetchInsights}
        className="cursor-target flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 transition shadow-md"
      >
        <Sparkles className="w-5 h-5" />
        <span className="font-medium">Generate AI Insights</span>
      </button>
    );
  }

  if (loading) {
    return (
      <div className="p-6 bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg border border-purple-200">
        <div className="flex items-center gap-3">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
          <span className="text-purple-700 font-medium">AI is analyzing data...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
        <p className="text-red-700 text-sm">{error}</p>
        <button
          onClick={fetchInsights}
          className="cursor-target mt-2 text-sm text-red-600 hover:text-red-700 font-medium"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="w-6 h-6 text-purple-600" />
          <h3 className="text-lg font-semibold text-gray-900">AI-Powered Insights</h3>
        </div>
        <button
          onClick={fetchInsights}
          className="cursor-target text-sm text-purple-600 hover:text-purple-700 font-medium"
        >
          Refresh
        </button>
      </div>

      {type === 'student' ? (
        /* Student Insights */
        <div className="space-y-4">
          {/* Risk Level & Trend */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`p-4 rounded-lg border ${getRiskColor(insights.riskLevel)}`}>
              <div className="text-xs font-medium mb-1">Risk Level</div>
              <div className="text-lg font-bold uppercase">{insights.riskLevel}</div>
            </div>
            <div className="p-4 rounded-lg border border-gray-200 bg-white">
              <div className="text-xs font-medium text-gray-600 mb-1">Grade Trend</div>
              <div className="flex items-center gap-2">
                {getTrendIcon(insights.gradeTrend)}
                <span className="text-lg font-bold capitalize">{insights.gradeTrend}</span>
              </div>
            </div>
          </div>

          {/* Summary */}
          <div className="p-4 bg-white rounded-lg border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-4 h-4 text-purple-600" />
              <h4 className="font-medium text-gray-900">Performance Summary</h4>
            </div>
            <p className="text-sm text-gray-700">{insights.summary}</p>
          </div>

          {/* Learning Gaps */}
          {insights.learningGaps && insights.learningGaps.length > 0 && (
            <div className="p-4 bg-orange-50 rounded-lg border border-orange-200">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-orange-600" />
                <h4 className="font-medium text-gray-900">Learning Gaps</h4>
              </div>
              <ul className="space-y-1">
                {insights.learningGaps.map((gap, idx) => (
                  <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                    <span className="text-orange-500">•</span>
                    <span>{gap}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Study Suggestions */}
          {insights.studySuggestions && insights.studySuggestions.length > 0 && (
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="w-4 h-4 text-blue-600" />
                <h4 className="font-medium text-gray-900">Recommended Actions</h4>
              </div>
              <ul className="space-y-1">
                {insights.studySuggestions.map((suggestion, idx) => (
                  <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                    <span className="text-blue-500">✓</span>
                    <span>{suggestion}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        /* Class Insights */
        <div className="space-y-4">
          {/* Class Health */}
          <div className="p-4 bg-white rounded-lg border border-gray-200">
            <h4 className="font-medium text-gray-900 mb-2">Class Health Assessment</h4>
            <p className="text-sm text-gray-700">{insights.classHealth}</p>
          </div>

          {/* Strengths & Concerns */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <h4 className="font-medium text-gray-900 mb-2 text-sm">Strengths</h4>
              <ul className="space-y-1">
                {insights.strengths?.slice(0, 3).map((strength, idx) => (
                  <li key={idx} className="text-xs text-gray-700">• {strength}</li>
                ))}
              </ul>
            </div>
            <div className="p-4 bg-red-50 rounded-lg border border-red-200">
              <h4 className="font-medium text-gray-900 mb-2 text-sm">Areas of Concern</h4>
              <ul className="space-y-1">
                {insights.areasOfConcern?.slice(0, 3).map((concern, idx) => (
                  <li key={idx} className="text-xs text-gray-700">• {concern}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Teaching Recommendations */}
          {insights.teachingRecommendations && insights.teachingRecommendations.length > 0 && (
            <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
              <h4 className="font-medium text-gray-900 mb-2">Teaching Recommendations</h4>
              <ul className="space-y-1">
                {insights.teachingRecommendations.map((rec, idx) => (
                  <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                    <span className="text-purple-500">→</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* AI Badge */}
      <div className="text-center">
        <span className="inline-flex items-center gap-1 px-3 py-1 bg-gradient-to-r from-purple-100 to-pink-100 text-purple-700 text-xs font-medium rounded-full">
          <Sparkles className="w-3 h-3" />
          Powered by Gemini AI
        </span>
      </div>
    </div>
  );
}
