import { useState } from 'react';
import { X, Download, FileText, BarChart3, TrendingUp, Calendar } from 'lucide-react';
import axios from 'axios';

export function ReportExportModal({ isOpen, onClose, sections = [] }) {
  const [reportType, setReportType] = useState('section'); // 'section', 'student', 'comparative', 'analytics'
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [period, setPeriod] = useState('week');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reportData, setReportData] = useState(null);
  const [students, setStudents] = useState([]);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const fetchStudents = async (sectionId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/teacher/sections/${sectionId}/students`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setStudents(response.data.students);
      }
    } catch (err) {
      console.error('Error fetching students:', err);
    }
  };

  const handleSectionChange = (sectionId) => {
    setSelectedSection(sectionId);
    setSelectedStudent('');
    setStudents([]);
    if (sectionId && (reportType === 'student' || reportType === 'comparative')) {
      fetchStudents(sectionId);
    }
  };

  const generateReport = async () => {
    try {
      setLoading(true);
      setError('');
      setReportData(null);

      if (!selectedSection) {
        setError('Please select a section');
        return;
      }

      if ((reportType === 'student' || reportType === 'comparative') && !selectedStudent) {
        setError('Please select a student');
        return;
      }

      const token = localStorage.getItem('token');
      let response;

      switch (reportType) {
        case 'section':
          response = await axios.get(
            `${API_URL}/reports/section?sectionId=${selectedSection}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          break;

        case 'student':
          response = await axios.get(
            `${API_URL}/reports/student?studentId=${selectedStudent}&sectionId=${selectedSection}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          break;

        case 'comparative':
          response = await axios.get(
            `${API_URL}/reports/comparative?studentId=${selectedStudent}&sectionId=${selectedSection}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          break;

        case 'analytics':
          response = await axios.get(
            `${API_URL}/reports/analytics?sectionId=${selectedSection}&period=${period}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          break;

        default:
          setError('Invalid report type');
          return;
      }

      if (response.data.success) {
        setReportData(response.data.report || response.data.comparison || response.data.analytics);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = async () => {
    try {
      setLoading(true);
      setError('');

      if (!selectedSection) {
        setError('Please select a section');
        return;
      }

      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/reports/export/csv?sectionId=${selectedSection}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `report-${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

    } catch (err) {
      setError(err.response?.data?.message || 'Failed to export CSV');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setReportType('section');
      setSelectedSection('');
      setSelectedStudent('');
      setPeriod('week');
      setReportData(null);
      setError('');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={handleClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-green-600 to-teal-600">
            <div className="flex items-center gap-3">
              <BarChart3 className="w-6 h-6 text-white" />
              <div>
                <h2 className="text-xl font-semibold text-white">Reports & Analytics</h2>
                <p className="text-sm text-green-100">Generate and export performance reports</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              disabled={loading}
              className="cursor-target p-2 text-white hover:bg-white/20 rounded-md transition disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
                {error}
              </div>
            )}

            {/* Report Type Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">Report Type</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setReportType('section')}
                  className={`cursor-target p-4 rounded-lg border-2 transition ${
                    reportType === 'section'
                      ? 'border-green-600 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <FileText className={`w-6 h-6 mx-auto mb-2 ${reportType === 'section' ? 'text-green-600' : 'text-gray-400'}`} />
                  <div className="font-medium text-gray-900">Section Report</div>
                  <div className="text-xs text-gray-500 mt-1">Overall class performance</div>
                </button>

                <button
                  onClick={() => setReportType('student')}
                  className={`cursor-target p-4 rounded-lg border-2 transition ${
                    reportType === 'student'
                      ? 'border-green-600 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <FileText className={`w-6 h-6 mx-auto mb-2 ${reportType === 'student' ? 'text-green-600' : 'text-gray-400'}`} />
                  <div className="font-medium text-gray-900">Student Report</div>
                  <div className="text-xs text-gray-500 mt-1">Individual progress</div>
                </button>

                <button
                  onClick={() => setReportType('comparative')}
                  className={`cursor-target p-4 rounded-lg border-2 transition ${
                    reportType === 'comparative'
                      ? 'border-green-600 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <TrendingUp className={`w-6 h-6 mx-auto mb-2 ${reportType === 'comparative' ? 'text-green-600' : 'text-gray-400'}`} />
                  <div className="font-medium text-gray-900">Comparative</div>
                  <div className="text-xs text-gray-500 mt-1">Student vs class average</div>
                </button>

                <button
                  onClick={() => setReportType('analytics')}
                  className={`cursor-target p-4 rounded-lg border-2 transition ${
                    reportType === 'analytics'
                      ? 'border-green-600 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <Calendar className={`w-6 h-6 mx-auto mb-2 ${reportType === 'analytics' ? 'text-green-600' : 'text-gray-400'}`} />
                  <div className="font-medium text-gray-900">Periodic Analytics</div>
                  <div className="text-xs text-gray-500 mt-1">Weekly/monthly stats</div>
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="space-y-4 mb-6">
              {/* Section Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Section *</label>
                <select
                  value={selectedSection}
                  onChange={(e) => handleSectionChange(e.target.value)}
                  className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Select section</option>
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      Section {section.name} - {section.branch}
                    </option>
                  ))}
                </select>
              </div>

              {/* Student Selection (for student/comparative reports) */}
              {(reportType === 'student' || reportType === 'comparative') && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Student *</label>
                  <select
                    value={selectedStudent}
                    onChange={(e) => setSelectedStudent(e.target.value)}
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    disabled={!selectedSection}
                  >
                    <option value="">Select student</option>
                    {students.map((student) => (
                      <option key={student.studentId} value={student.studentId}>
                        {student.name} - {student.email}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Period Selection (for analytics) */}
              {reportType === 'analytics' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Period</label>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="week">Last 7 Days</option>
                    <option value="month">Last 30 Days</option>
                  </select>
                </div>
              )}
            </div>

            {/* Report Display */}
            {reportData && (
              <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Report Summary</h3>
                
                {reportType === 'section' && reportData.stats && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Total Students</div>
                      <div className="text-2xl font-bold text-gray-900">{reportData.stats.totalStudents}</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Avg Progress</div>
                      <div className="text-2xl font-bold text-gray-900">{Math.round(reportData.stats.averageProgress)}%</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Assignments</div>
                      <div className="text-2xl font-bold text-gray-900">{reportData.stats.totalAssignments}</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Submission Rate</div>
                      <div className="text-2xl font-bold text-gray-900">{Math.round(reportData.stats.submissionRate)}%</div>
                    </div>
                  </div>
                )}

                {reportType === 'student' && reportData.stats && (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Avg Progress</div>
                      <div className="text-2xl font-bold text-gray-900">{Math.round(reportData.stats.averageProgress)}%</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Assignments</div>
                      <div className="text-2xl font-bold text-gray-900">{reportData.stats.totalAssignments}</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Avg Score</div>
                      <div className="text-2xl font-bold text-gray-900">{Math.round(reportData.stats.averageAssignmentScore)}%</div>
                    </div>
                  </div>
                )}

                {reportType === 'comparative' && reportData.student && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center p-4 bg-white rounded-lg">
                      <span className="font-medium text-gray-900">Student Average:</span>
                      <span className="text-xl font-bold text-blue-600">{Math.round(reportData.student.averageProgress)}%</span>
                    </div>
                    <div className="flex justify-between items-center p-4 bg-white rounded-lg">
                      <span className="font-medium text-gray-900">Class Average:</span>
                      <span className="text-xl font-bold text-green-600">{Math.round(reportData.class.averageProgress)}%</span>
                    </div>
                  </div>
                )}

                {reportType === 'analytics' && reportData.period && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Assignments Created</div>
                      <div className="text-2xl font-bold text-gray-900">{reportData.assignmentsCreated}</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Submissions</div>
                      <div className="text-2xl font-bold text-gray-900">{reportData.submissionsReceived}</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Active Students</div>
                      <div className="text-2xl font-bold text-gray-900">{reportData.activeStudents}</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg">
                      <div className="text-sm text-gray-600">Avg Submission Time</div>
                      <div className="text-2xl font-bold text-gray-900">{reportData.averageSubmissionTime}h</div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 p-4 bg-gray-50 flex justify-between">
            <button
              onClick={exportCSV}
              disabled={loading || !selectedSection}
              className="cursor-target flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              onClick={generateReport}
              disabled={loading}
              className="cursor-target flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition disabled:opacity-50"
            >
              <BarChart3 className="w-4 h-4" />
              {loading ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
