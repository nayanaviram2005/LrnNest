import { Avatar, Sprite } from '../../components/PixelArt';
import { Spinner } from '../../components/kit';
import { useState, useEffect } from 'react';
import ChirpGPT from '../../components/ChirpGPT';
import { StudentProgressDashboard } from '../../components/StudentProgressDashboard';
import { CreateAssignmentModal } from '../../components/CreateAssignmentModal';
import { SyllabusManager } from '../../components/SyllabusManager';
import { AnnouncementManager } from '../../components/AnnouncementManager';
import { MessagingCenter } from '../../components/MessagingCenter';
import { ReportExportModal } from '../../components/ReportExportModal';
import { LiveClassManager } from '../../components/LiveClassManager';
import { AIInsightsPanel } from '../../components/AIInsightsPanel';
import { AtRiskStudentsPanel } from '../../components/AtRiskStudentsPanel';
import { DashboardSettingsPanel } from '../../components/DashboardSettingsPanel';
import { BookOpen, Users, ChevronRight, BarChart3, TrendingUp, TrendingDown, Filter, FileText, Megaphone, MessageCircle, Download, Video, Sparkles, Settings } from 'lucide-react';
import axios from 'axios';

const TeacherDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sections, setSections] = useState([]);
  const [expandedSection, setExpandedSection] = useState(null);
  const [sectionStudents, setSectionStudents] = useState({});
  const [loadingStudents, setLoadingStudents] = useState({});
  const [studentFilter, setStudentFilter] = useState('all'); // 'all', 'struggling', 'high'
  const [showProgressDashboard, setShowProgressDashboard] = useState(false);
  const [dashboardSection, setDashboardSection] = useState(null);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [selectedSubjectForAssignment, setSelectedSubjectForAssignment] = useState(null);
  const [selectedSectionForAssignment, setSelectedSectionForAssignment] = useState(null);
  const [showSyllabusManager, setShowSyllabusManager] = useState(false);
  const [selectedSubjectForSyllabus, setSelectedSubjectForSyllabus] = useState(null);
  const [selectedSectionForSyllabus, setSelectedSectionForSyllabus] = useState(null);
  const [showAnnouncementManager, setShowAnnouncementManager] = useState(false);
  const [showMessagingCenter, setShowMessagingCenter] = useState(false);
  const [showReportExport, setShowReportExport] = useState(false);
  const [showLiveClassManager, setShowLiveClassManager] = useState(false);
  const [showAIInsights, setShowAIInsights] = useState(false);
  const [aiInsightsType, setAIInsightsType] = useState('student');
  const [selectedStudentForAI, setSelectedStudentForAI] = useState(null);
  const [selectedSectionForAI, setSelectedSectionForAI] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/teacher/dashboard`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.data.success) {
        setStats(response.data.stats);
        
        // Group assignments by section
        const sectionMap = {};
        response.data.assignments.forEach(assignment => {
          const sectionKey = assignment.sectionId;
          if (!sectionMap[sectionKey]) {
            sectionMap[sectionKey] = {
              id: assignment.sectionId,
              name: assignment.section,
              branch: assignment.branch,
              subjects: []
            };
          }
          sectionMap[sectionKey].subjects.push({
            id: assignment.subjectId,
            name: assignment.subject
          });
        });
        
        setSections(Object.values(sectionMap));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const toggleSection = async (sectionId) => {
    if (expandedSection === sectionId) {
      setExpandedSection(null);
    } else {
      setExpandedSection(sectionId);
      // Fetch students for this section if not already loaded
      if (!sectionStudents[sectionId]) {
        fetchSectionStudents(sectionId);
      }
    }
  };

  const fetchSectionStudents = async (sectionId) => {
    try {
      setLoadingStudents(prev => ({ ...prev, [sectionId]: true }));
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/teacher/sections/${sectionId}/students`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSectionStudents(prev => ({
          ...prev,
          [sectionId]: response.data.students
        }));
      }
    } catch (err) {
      console.error('Error fetching students:', err);
    } finally {
      setLoadingStudents(prev => ({ ...prev, [sectionId]: false }));
    }
  };

  const getFilteredStudents = (students) => {
    if (!students) return [];
    
    switch (studentFilter) {
      case 'struggling':
        return students.filter(s => s.averageProgress < 50);
      case 'high':
        return students.filter(s => s.averageProgress >= 75);
      default:
        return students;
    }
  };

  const openProgressDashboard = (section) => {
    setDashboardSection(section);
    setShowProgressDashboard(true);
  };

  const openAssignmentModal = (subject, section) => {
    setSelectedSubjectForAssignment(subject);
    setSelectedSectionForAssignment(section);
    setShowAssignmentModal(true);
  };

  const openSyllabusManager = (subject, section) => {
    setSelectedSubjectForSyllabus(subject);
    setSelectedSectionForSyllabus(section);
    setShowSyllabusManager(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-2 flex flex-wrap items-center gap-2" aria-label="Teaching tools">
              <button
                onClick={() => setShowAnnouncementManager(true)}
                className="cursor-target flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md transition"
                title="Announcements"
              >
                <Megaphone className="w-5 h-5" />
                <span className="hidden sm:inline">Announcements</span>
              </button>
              <button
                onClick={() => setShowMessagingCenter(true)}
                className="cursor-target flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md transition"
                title="Messages"
              >
                <MessageCircle className="w-5 h-5" />
                <span className="hidden sm:inline">Messages</span>
              </button>
              <button
                onClick={() => setShowReportExport(true)}
                className="cursor-target flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md transition"
                title="Reports"
              >
                <Download className="w-5 h-5" />
                <span className="hidden sm:inline">Reports</span>
              </button>
              <button
                onClick={() => setShowLiveClassManager(true)}
                className="cursor-target flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md transition"
                title="Live Classes"
              >
                <Video className="w-5 h-5" />
                <span className="hidden sm:inline">Live Classes</span>
              </button>
              <button
                onClick={() => {
                  if (sections.length > 0) {
                    setSelectedSectionForAI(sections[0]);
                    setAIInsightsType('class');
                    setShowAIInsights(true);
                  }
                }}
                className="cursor-target flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-md hover:from-purple-700 hover:to-pink-700 transition shadow-sm"
                title="AI Insights"
              >
                <Sparkles className="w-5 h-5" />
                <span className="hidden sm:inline">AI Insights</span>
              </button>
              <button
                onClick={() => setShowSettings(true)}
                className="cursor-target flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md transition"
                title="Settings"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="flex items-center gap-3 text-3xl font-bold text-gray-900"><span className="border border-ink bg-mango p-2 text-ink shadow"><Sprite name="cap" className="h-8 w-8" /></span>Teacher Dashboard</h2>
          <p className="mt-2 text-gray-600">Manage your classrooms and students</p>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="cursor-target bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Sections</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.totalSections || 0}<Sprite name="building" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">Assigned sections</p>
              </div>

              <div className="cursor-target bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Students</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.totalStudents || 0}<Sprite name="owl" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">Total enrolled</p>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Reviews</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.pendingReviews || 0}<Sprite name="tasks" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">Pending review</p>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Avg. Progress</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.averageProgress || 0}%<Sprite name="star" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">Class average</p>
              </div>
            </div>

            {/* Sections & Subjects Overview */}
            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-gray-900">My Sections & Subjects</h3>
              </div>

              {sections.length > 0 ? (
                sections.map((section) => (
                  <div key={section.id} className="bg-white rounded-lg shadow overflow-hidden">
                    {/* Section Header */}
                    <button
                      onClick={() => toggleSection(section.id)}
                      className="cursor-target w-full px-6 py-4 hover:bg-gray-50 transition text-left"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Sprite name="groups" className="h-6 w-6 text-primary-600" />
                          <div>
                            <h4 className="text-lg font-bold text-gray-900">Section {section.name}</h4>
                            <p className="text-sm text-gray-600">
                              {section.branch} • {section.subjects.length} subject{section.subjects.length !== 1 ? 's' : ''}
                            </p>
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-5 h-5 text-gray-400 transition-transform ${
                            expandedSection === section.id ? 'rotate-90' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {/* Expanded Content */}
                    {expandedSection === section.id && (
                      <div className="border-t bg-gray-50">
                        {/* Subjects */}
                        <div className="px-6 py-4 border-b">
                          <div className="flex items-center gap-2 mb-3">
                            <Sprite name="book" className="h-5 w-5 text-purple-600" />
                            <h5 className="font-semibold text-gray-900">Subjects</h5>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {section.subjects.map((subject) => (
                              <div
                                key={subject.id}
                                className="cursor-target bg-white border border-gray-200 rounded-lg p-4 hover:border-primary-300 hover:shadow-md transition"
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="font-medium text-gray-900">{subject.name}</p>
                                    <p className="text-xs text-gray-500 mt-1">Click to view details</p>
                                  </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => openSyllabusManager(subject, section)}
                                    className="cursor-target p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-md transition"
                                    title="Manage Syllabus"
                                  >
                                    <BookOpen className="w-5 h-5" />
                                  </button>
                                  <button
                                    onClick={() => openAssignmentModal(subject, section)}
                                    className="cursor-target p-2 text-gray-600 hover:text-purple-600 hover:bg-purple-50 rounded-md transition"
                                    title="Create Assignment/Quiz"
                                  >
                                    <FileText className="w-5 h-5" />
                                  </button>
                                </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Students List */}
                        <div className="px-6 py-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <Sprite name="groups" className="h-5 w-5 text-blue-600" />
                              <h5 className="font-semibold text-gray-900">Students</h5>
                            </div>
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => openProgressDashboard(section)}
                                className="cursor-target flex items-center gap-2 px-3 py-1.5 bg-primary-600 text-white text-sm font-medium rounded-md hover:bg-primary-700 transition"
                              >
                                <BarChart3 className="w-4 h-4" />
                                View Analytics
                              </button>
                              <Filter className="w-4 h-4 text-gray-500" />
                              <select
                                value={studentFilter}
                                onChange={(e) => setStudentFilter(e.target.value)}
                                className="cursor-target text-sm border border-gray-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
                              >
                                <option value="all">All Students</option>
                                <option value="struggling">Struggling (&lt;50%)</option>
                                <option value="high">High Performers (≥75%)</option>
                              </select>
                            </div>
                          </div>

                          {loadingStudents[section.id] ? (
                            <div className="flex items-center justify-center py-8">
                              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {getFilteredStudents(sectionStudents[section.id])?.length > 0 ? (
                                getFilteredStudents(sectionStudents[section.id]).map((student) => (
                                  <div
                                    key={student.studentId}
                                    className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                                  >
                                    <div className="flex items-center justify-between">
                                      <div className="flex-1">
                                        <div className="flex items-center gap-2">
                                          <p className="flex items-center gap-2 font-medium text-gray-900"><Avatar name={student.name} />{student.name}</p>
                                          {student.averageProgress < 50 ? (
                                            <TrendingDown className="w-4 h-4 text-red-500" />
                                          ) : student.averageProgress >= 75 ? (
                                            <TrendingUp className="w-4 h-4 text-green-500" />
                                          ) : null}
                                        </div>
                                        <p className="text-sm text-gray-600">{student.email}</p>
                                        {student.rollNumber && (
                                          <p className="text-xs text-gray-500 mt-1">Roll: {student.rollNumber}</p>
                                        )}
                                      </div>
                                      <div className="grid grid-cols-4 gap-4 text-center">
                                        <div>
                                          <p className="text-xs text-gray-500">Module</p>
                                          <p className="text-sm font-semibold text-gray-900">{student.moduleCompletion}%</p>
                                        </div>
                                        <div>
                                          <p className="text-xs text-gray-500">Assignment</p>
                                          <p className="text-sm font-semibold text-gray-900">{student.assignmentScore}%</p>
                                        </div>
                                        <div>
                                          <p className="text-xs text-gray-500">Quiz</p>
                                          <p className="text-sm font-semibold text-gray-900">{student.quizScore}%</p>
                                        </div>
                                        <div>
                                          <p className="text-xs text-gray-500">Attendance</p>
                                          <p className="text-sm font-semibold text-gray-900">{student.attendance}%</p>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <p className="text-center text-gray-500 py-4 text-sm">
                                  {studentFilter !== 'all'
                                    ? 'No students match this filter'
                                    : 'No students enrolled in this section'}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="bg-white rounded-lg shadow p-6 text-center text-gray-600">
                  No sections assigned. Contact admin to assign sections and subjects.
                </div>
              )}
            </div>

            {/* Progress Dashboard Modal */}
            {dashboardSection && (
              <StudentProgressDashboard
                isOpen={showProgressDashboard}
                onClose={() => {
                  setShowProgressDashboard(false);
                  setDashboardSection(null);
                }}
                sectionId={dashboardSection.id}
                sectionName={dashboardSection.name}
                students={sectionStudents[dashboardSection.id] || []}
              />
            )}

            {/* Create Assignment Modal */}
            {selectedSubjectForAssignment && selectedSectionForAssignment && (
              <CreateAssignmentModal
                isOpen={showAssignmentModal}
                onClose={() => {
                  setShowAssignmentModal(false);
                  setSelectedSubjectForAssignment(null);
                  setSelectedSectionForAssignment(null);
                }}
                subjectId={selectedSubjectForAssignment.id}
                sectionId={selectedSectionForAssignment.id}
                subjectName={selectedSubjectForAssignment.name}
                sectionName={selectedSectionForAssignment.name}
                onSuccess={() => {
                  setShowAssignmentModal(false);
                  // Optionally refresh assignments list
                }}
              />
            )}

            {/* Syllabus Manager Modal */}
            {selectedSubjectForSyllabus && (
              <SyllabusManager
                isOpen={showSyllabusManager}
                onClose={() => {
                  setShowSyllabusManager(false);
                  setSelectedSubjectForSyllabus(null);
                  setSelectedSectionForSyllabus(null);
                }}
                subjectId={selectedSubjectForSyllabus.id}
                subjectName={selectedSubjectForSyllabus.name}
                sectionId={selectedSectionForSyllabus?.id}
              />
            )}

            {/* Announcement Manager Modal */}
            <AnnouncementManager
              isOpen={showAnnouncementManager}
              onClose={() => setShowAnnouncementManager(false)}
              teacherSections={sections}
              teacherSubjects={sections.flatMap(s => s.subjects)}
            />

            {/* Messaging Center Modal */}
            <MessagingCenter
              isOpen={showMessagingCenter}
              onClose={() => setShowMessagingCenter(false)}
            />

            {/* Report Export Modal */}
            <ReportExportModal
              isOpen={showReportExport}
              onClose={() => setShowReportExport(false)}
              sections={sections}
            />

            {/* Live Class Manager Modal */}
            <LiveClassManager
              isOpen={showLiveClassManager}
              onClose={() => setShowLiveClassManager(false)}
              sections={sections}
              subjects={sections.flatMap(s => s.subjects)}
            />

            {/* AI Insights Modal */}
            {showAIInsights && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                      <Sparkles className="w-6 h-6 text-purple-600" />
                      AI-Powered Insights
                    </h2>
                    <button
                      onClick={() => {
                        setShowAIInsights(false);
                        setSelectedStudentForAI(null);
                        setSelectedSectionForAI(null);
                      }}
                      className="cursor-target text-gray-500 hover:text-gray-700"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="p-6 overflow-y-auto flex-1">
                    {/* Tab Selector */}
                    <div className="flex gap-2 mb-6">
                      <button
                        onClick={() => setAIInsightsType('class')}
                        className={`cursor-target px-4 py-2 rounded-lg font-medium transition ${
                          aiInsightsType === 'class'
                            ? 'bg-purple-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        Class Insights
                      </button>
                      <button
                        onClick={() => setAIInsightsType('student')}
                        className={`cursor-target px-4 py-2 rounded-lg font-medium transition ${
                          aiInsightsType === 'student'
                            ? 'bg-purple-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        Student Insights
                      </button>
                      <button
                        onClick={() => setAIInsightsType('at-risk')}
                        className={`cursor-target px-4 py-2 rounded-lg font-medium transition ${
                          aiInsightsType === 'at-risk'
                            ? 'bg-purple-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        At-Risk Students
                      </button>
                    </div>

                    {/* Section Selector */}
                    {aiInsightsType !== 'at-risk' && (
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Section</label>
                        <select
                          value={selectedSectionForAI?.id || ''}
                          onChange={(e) => {
                            const section = sections.find(s => s.id === e.target.value);
                            setSelectedSectionForAI(section);
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        >
                          {sections.map(section => (
                            <option key={section.id} value={section.id}>
                              {section.name} - {section.branch}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Student Selector for Student Insights */}
                    {aiInsightsType === 'student' && selectedSectionForAI && (
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Student</label>
                        <select
                          value={selectedStudentForAI?.studentId || ''}
                          onChange={(e) => {
                            const students = sectionStudents[selectedSectionForAI.id] || [];
                            const student = students.find(s => s.studentId === e.target.value);
                            setSelectedStudentForAI(student);
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        >
                          <option value="">-- Select a student --</option>
                          {(sectionStudents[selectedSectionForAI.id] || []).map(student => (
                            <option key={student.studentId} value={student.studentId}>
                              {student.name} ({student.studentId})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Render AI Insights */}
                    <div className="mt-6">
                      {aiInsightsType === 'at-risk' && selectedSectionForAI && (
                        <AtRiskStudentsPanel sectionId={selectedSectionForAI.id} />
                      )}
                      {aiInsightsType === 'class' && selectedSectionForAI && (
                        <AIInsightsPanel
                          sectionId={selectedSectionForAI.id}
                          type="class"
                        />
                      )}
                      {aiInsightsType === 'student' && selectedStudentForAI && selectedSectionForAI && (
                        <AIInsightsPanel
                          studentId={selectedStudentForAI.studentId}
                          sectionId={selectedSectionForAI.id}
                          type="student"
                        />
                      )}
                      {aiInsightsType === 'student' && !selectedStudentForAI && (
                        <div className="text-center text-gray-500 py-8">
                          Please select a student to view insights
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Dashboard Settings Modal */}
            <DashboardSettingsPanel
              isOpen={showSettings}
              onClose={() => setShowSettings(false)}
            />
          </>
        )}
      </div>

      {/* ChirpGPT Chatbot */}
      <ChirpGPT 
        context={{
          currentPage: 'Teacher Dashboard',
          totalSections: stats?.totalSections,
          totalStudents: stats?.totalStudents,
          sections: sections.map(s => s.name)
        }} 
      />
    </div>
  );
};

export default TeacherDashboard;
