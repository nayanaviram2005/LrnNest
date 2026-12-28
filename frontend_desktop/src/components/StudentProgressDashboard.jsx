import { Avatar } from './PixelArt';
import { useState } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { X, TrendingUp, Users, Award, AlertTriangle } from 'lucide-react';

export function StudentProgressDashboard({ isOpen, onClose, sectionId, sectionName, students }) {

  if (!isOpen) return null;

  // Calculate class-wide statistics
  const calculateClassStats = () => {
    if (!students || students.length === 0) return null;

    const totalStudents = students.length;
    const avgModuleCompletion = Math.round(
      students.reduce((sum, s) => sum + s.moduleCompletion, 0) / totalStudents
    );
    const avgQuizScore = Math.round(
      students.reduce((sum, s) => sum + s.quizScore, 0) / totalStudents
    );
    const strugglingStudents = students.filter(s => s.averageProgress < 50).length;
    const highPerformers = students.filter(s => s.averageProgress >= 75).length;

    return {
      totalStudents,
      avgModuleCompletion,
      avgQuizScore,
      strugglingStudents,
      highPerformers
    };
  };

  // Prepare data for charts
  const preparePerformanceDistribution = () => {
    if (!students) return [];
    
    const ranges = [
      { range: '0-25%', count: 0, color: '#ff6f61' },
      { range: '25-50%', count: 0, color: '#ffc145' },
      { range: '50-75%', count: 0, color: '#8a74f5' },
      { range: '75-100%', count: 0, color: '#39c98a' }
    ];

    students.forEach(student => {
      const progress = student.averageProgress;
      if (progress < 25) ranges[0].count++;
      else if (progress < 50) ranges[1].count++;
      else if (progress < 75) ranges[2].count++;
      else ranges[3].count++;
    });

    return ranges;
  };

  // Prepare top performers data
  const getTopPerformers = () => {
    if (!students) return [];
    return [...students]
      .sort((a, b) => b.averageProgress - a.averageProgress)
      .slice(0, 5);
  };

  // Prepare struggling students data
  const getStrugglingStudents = () => {
    if (!students) return [];
    return students.filter(s => s.averageProgress < 50);
  };

  // Prepare comparison chart data
  const prepareComparisonData = () => {
    if (!students) return [];
    return students.map(student => ({
      name: student.name.split(' ')[0], // First name only
      module: student.moduleCompletion,
      quiz: student.quizScore,
      attendance: student.attendance
    }));
  };

  const stats = calculateClassStats();
  const performanceDistribution = preparePerformanceDistribution();
  const topPerformers = getTopPerformers();
  const strugglingStudents = getStrugglingStudents();
  const comparisonData = prepareComparisonData();

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-primary-600 to-primary-700">
            <div className="flex items-center gap-3">
              <TrendingUp className="w-6 h-6 text-white" />
              <div>
                <h2 className="text-xl font-semibold text-white">Progress Analytics</h2>
                <p className="text-sm text-primary-100">Section {sectionName}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="cursor-target p-2 text-white hover:bg-white/20 rounded-md transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-5rem)]">
            {stats && (
              <>
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="w-5 h-5 text-blue-600" />
                      <p className="text-sm font-medium text-blue-900">Total Students</p>
                    </div>
                    <p className="text-2xl font-bold text-blue-900">{stats.totalStudents}</p>
                  </div>

                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="w-5 h-5 text-green-600" />
                      <p className="text-sm font-medium text-green-900">Avg Module Progress</p>
                    </div>
                    <p className="text-2xl font-bold text-green-900">{stats.avgModuleCompletion}%</p>
                  </div>

                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Award className="w-5 h-5 text-purple-600" />
                      <p className="text-sm font-medium text-purple-900">Avg Quiz Score</p>
                    </div>
                    <p className="text-2xl font-bold text-purple-900">{stats.avgQuizScore}%</p>
                  </div>

                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="w-5 h-5 text-amber-600" />
                      <p className="text-sm font-medium text-amber-900">Struggling</p>
                    </div>
                    <p className="text-2xl font-bold text-amber-900">{stats.strugglingStudents}</p>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Award className="w-5 h-5 text-emerald-600" />
                      <p className="text-sm font-medium text-emerald-900">High Performers</p>
                    </div>
                    <p className="text-2xl font-bold text-emerald-900">{stats.highPerformers}</p>
                  </div>
                </div>

                {/* Charts Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                  {/* Performance Distribution */}
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Distribution</h3>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={performanceDistribution}
                          dataKey="count"
                          nameKey="range"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label={({ range, count }) => `${range}: ${count}`}
                        >
                          {performanceDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Student Comparison Bar Chart */}
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Student Performance Comparison</h3>
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={comparisonData.slice(0, 8)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="module" fill="#8a74f5" name="Module %" />
                        <Bar dataKey="quiz" fill="#39c98a" name="Quiz %" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Top Performers & Struggling Students */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Top Performers */}
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Award className="w-5 h-5 text-yellow-500" />
                      Top Performers
                    </h3>
                    <div className="space-y-2">
                      {topPerformers.map((student, index) => (
                        <div
                          key={student.studentId}
                          className="flex items-center justify-between p-3 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                              {index + 1}
                            </div>
                            <div>
                              <p className="flex items-center gap-2 font-medium text-gray-900"><Avatar name={student.name} />{student.name}</p>
                              <p className="text-xs text-gray-600">{student.email}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-green-600">{student.averageProgress}%</p>
                            <p className="text-xs text-gray-600">Overall</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Struggling Students */}
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                      Struggling Students
                    </h3>
                    {strugglingStudents.length > 0 ? (
                      <div className="space-y-2">
                        {strugglingStudents.slice(0, 5).map((student) => (
                          <div
                            key={student.studentId}
                            className="flex items-center justify-between p-3 bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 rounded-lg"
                          >
                            <div>
                              <p className="flex items-center gap-2 font-medium text-gray-900"><Avatar name={student.name} />{student.name}</p>
                              <p className="text-xs text-gray-600">{student.email}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-bold text-red-600">{student.averageProgress}%</p>
                              <p className="text-xs text-gray-600">Overall</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center text-gray-500 py-8">No struggling students 🎉</p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
