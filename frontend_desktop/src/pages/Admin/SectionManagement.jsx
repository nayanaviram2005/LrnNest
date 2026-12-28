import { Sprite } from '../../components/PixelArt';
import { Spinner } from '../../components/kit';
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AddStudentModal } from '../../components/AddStudentModal';
import { SubjectTeacherAssignmentModal } from '../../components/SubjectTeacherAssignmentModal';
import { Users, BookOpen, UserPlus, ChevronRight, Eye } from 'lucide-react';
import axios from 'axios';

const SectionManagement = () => {
  const navigate = useNavigate();
  const { yearId } = useParams();
  const [year, setYear] = useState(null);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedSection, setExpandedSection] = useState(null);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [selectedSection, setSelectedSection] = useState(null);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [expandedSubject, setExpandedSubject] = useState(null);
  const [syllabusData, setSyllabusData] = useState({});
  const [expandedModule, setExpandedModule] = useState(null);
  const [teacherAssignments, setTeacherAssignments] = useState({});

  useEffect(() => {
    fetchYear();
    fetchSections();
    fetchSubjects();
  }, [yearId]);

  const fetchYear = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/academic/years/${yearId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        setYear(response.data.academicYear);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch year');
    }
  };

  const fetchSections = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/academic/sections/year/${yearId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        setSections(response.data.sections);
      }
    } catch (err) {
      console.error('Error fetching sections:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubjects = async () => {
    try {
      if (!year?.branch) return;
      
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/academic/subjects/branch/${year.branch._id}/year/${yearId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSubjects(response.data.subjects);
      }
    } catch (err) {
      console.error('Error fetching subjects:', err);
    }
  };

  useEffect(() => {
    if (year) {
      fetchSubjects();
    }
  }, [year]);

  const fetchStudentsForSection = async (sectionId) => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/academic/assignments/sections/${sectionId}/students`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setStudents(prev => ({ ...prev, [sectionId]: response.data.assignments }));
      }
    } catch (err) {
      console.error('Error fetching students:', err);
    }
  };

  const fetchTeacherAssignments = async (sectionId) => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/academic/assignments/sections/${sectionId}/teachers`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        // Create a map of subjectId -> teacher assignment
        const assignmentMap = {};
        response.data.assignments.forEach(assignment => {
          assignmentMap[assignment.subject._id] = assignment;
        });
        setTeacherAssignments(prev => ({ ...prev, [sectionId]: assignmentMap }));
      }
    } catch (err) {
      console.error('Error fetching teacher assignments:', err);
      setTeacherAssignments(prev => ({ ...prev, [sectionId]: {} }));
    }
  };

  const toggleSection = (section) => {
    if (expandedSection === section._id) {
      setExpandedSection(null);
    } else {
      setExpandedSection(section._id);
      if (!students[section._id]) {
        fetchStudentsForSection(section._id);
      }
      if (!teacherAssignments[section._id]) {
        fetchTeacherAssignments(section._id);
      }
    }
  };

  const handleAddStudent = (section) => {
    setSelectedSection(section);
    setShowStudentModal(true);
  };

  const handleStudentCreated = () => {
    if (selectedSection) {
      // Small delay to ensure backend has processed
      setTimeout(() => {
        fetchStudentsForSection(selectedSection._id);
      }, 500);
    }
  };

  const handleAssignTeacher = (subject, section) => {
    setSelectedSubject(subject);
    setSelectedSection(section);
    setShowTeacherModal(true);
  };

  const fetchSyllabusProgress = async (subjectId) => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/syllabus/subject/${subjectId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSyllabusData(prev => ({ ...prev, [subjectId]: response.data.syllabi }));
      }
    } catch (err) {
      console.error('Error fetching syllabus:', err);
      // Set empty array if error
      setSyllabusData(prev => ({ ...prev, [subjectId]: [] }));
    }
  };

  const toggleSubjectSyllabus = (subjectId) => {
    if (expandedSubject === subjectId) {
      setExpandedSubject(null);
      setExpandedModule(null);
    } else {
      setExpandedSubject(subjectId);
      setExpandedModule(null);
      if (!syllabusData[subjectId]) {
        fetchSyllabusProgress(subjectId);
      }
    }
  };

  const toggleModule = (moduleKey) => {
    setExpandedModule(expandedModule === moduleKey ? null : moduleKey);
  };

  return (
    <div className="min-h-screen bg-gray-50">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h2 className="flex items-center gap-3 text-3xl font-bold text-gray-900"><span className="border border-ink bg-mango p-2 text-ink shadow"><Sprite name="groups" className="h-8 w-8" /></span>Section Management</h2>
            <p className="mt-2 text-gray-600">
              {year ? `${year.branch?.name} - Year ${year.year}` : 'Loading...'}
            </p>
          </div>
          <button
            onClick={() => navigate(`/admin/years/${year?.branch?._id}`)}
            className="cursor-target bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition"
          >
            Back to Years
          </button>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-4">
            {sections.length > 0 ? (
              sections.map((section) => (
                <div key={section._id} className="bg-white rounded-lg shadow overflow-hidden">
                  {/* Section Header */}
                  <button
                    onClick={() => toggleSection(section)}
                    className="cursor-target w-full px-6 py-4 hover:bg-gray-50 transition text-left"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Sprite name="groups" className="h-6 w-6 text-blue-600" />
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">Section {section.name}</h3>
                          <p className="text-sm text-gray-600">
                            {students[section._id]?.length || 0} students enrolled
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-5 h-5 text-gray-400 transition-transform ${
                          expandedSection === section._id ? 'rotate-90' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {/* Expanded Content */}
                  {expandedSection === section._id && (
                    <div className="border-t bg-gray-50">
                      {/* Add Student Button */}
                      <div className="px-6 py-4 border-b bg-white">
                        <button
                          onClick={() => handleAddStudent(section)}
                          className="cursor-target flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition text-sm"
                        >
                          <UserPlus className="w-4 h-4" />
                          Add Student
                        </button>
                      </div>

                      {/* Students List */}
                      <div className="px-6 py-4">
                        <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                          <Sprite name="groups" className="h-5 w-5 text-blue-600" />
                          Students
                        </h4>
                        {students[section._id] && students[section._id].length > 0 ? (
                          <div className="space-y-2">
                            {students[section._id].map((assignment) => (
                              <div key={assignment._id} className="bg-white border rounded-md px-4 py-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="font-medium text-gray-900">{assignment.student?.name}</p>
                                    <p className="text-sm text-gray-600">{assignment.student?.email}</p>
                                  </div>
                                  <span className="text-xs text-gray-500">
                                    {new Date(assignment.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-center text-gray-500 py-4 text-sm">No students enrolled yet</p>
                        )}
                      </div>

                      {/* Subjects List */}
                      <div className="px-6 py-4 border-t">
                        <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                          <Sprite name="book" className="h-5 w-5 text-purple-600" />
                          Subjects
                        </h4>
                        {subjects.length > 0 ? (
                          <div className="space-y-2">
                            {subjects.map((subject) => (
                              <div key={subject._id} className="bg-white border rounded-md overflow-hidden">
                                <div className="px-4 py-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex-1">
                                      <div className="flex items-center justify-between">
                                        <div>
                                          <p className="font-medium text-gray-900">{subject.name}</p>
                                          <p className="text-sm text-gray-600">{subject.code}</p>
                                        </div>
                                        {teacherAssignments[section._id]?.[subject._id] && (
                                          <div className="text-right">
                                            <p className="text-xs text-gray-500 font-medium">Assigned Teacher</p>
                                            <p className="text-sm font-medium text-gray-900">
                                              {teacherAssignments[section._id][subject._id].teacher.name}
                                            </p>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <div className="flex gap-2 ml-4">
                                      <button
                                        onClick={() => handleAssignTeacher(subject, section)}
                                        className="cursor-target text-sm bg-orange-600 text-white px-3 py-1.5 rounded-md hover:bg-orange-700 transition whitespace-nowrap"
                                      >
                                        {teacherAssignments[section._id]?.[subject._id] ? 'Change Teacher' : 'Assign Teacher'}
                                      </button>
                                      <button
                                        onClick={() => toggleSubjectSyllabus(subject._id)}
                                        className="cursor-target text-sm bg-primary-600 text-white px-3 py-1.5 rounded-md hover:bg-primary-700 transition flex items-center gap-1"
                                      >
                                        <Eye className="w-4 h-4" />
                                        Syllabus
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* Syllabus Accordion */}
                                {expandedSubject === subject._id && (
                                  <div className="border-t bg-gray-50 px-4 py-3">
                                    {syllabusData[subject._id] && syllabusData[subject._id].length > 0 ? (
                                      <div className="space-y-2">
                                        {syllabusData[subject._id].map((syllabus) => (
                                          <div key={syllabus._id} className="bg-white border rounded-md p-3">
                                            <div className="flex items-center justify-between mb-2">
                                              <h5 className="font-semibold text-gray-900 text-sm">{syllabus.title}</h5>
                                              <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                                                {syllabus.modules?.length || 0} modules
                                              </span>
                                            </div>
                                            {syllabus.modules && syllabus.modules.length > 0 && (
                                              <div className="space-y-2 mt-2">
                                                {syllabus.modules.map((module, idx) => {
                                                  const moduleKey = `${syllabus._id}-${idx}`;
                                                  return (
                                                    <div key={idx} className="border rounded-md overflow-hidden">
                                                      <button
                                                        onClick={() => toggleModule(moduleKey)}
                                                        className="cursor-target w-full text-left px-3 py-2 hover:bg-gray-50 transition flex items-center justify-between"
                                                      >
                                                        <div className="flex items-center gap-2">
                                                          <span className="text-primary-600 font-medium text-sm">{module.moduleNumber}:</span>
                                                          <span className="text-sm text-gray-700 font-medium">{module.title}</span>
                                                        </div>
                                                        <ChevronRight
                                                          className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${
                                                            expandedModule === moduleKey ? 'rotate-90' : ''
                                                          }`}
                                                        />
                                                      </button>
                                                      
                                                      {expandedModule === moduleKey && (
                                                        <div className="px-3 py-2 bg-gray-50 border-t text-sm space-y-2">
                                                          {module.topics && module.topics.length > 0 && (
                                                            <div>
                                                              <p className="font-semibold text-gray-700 mb-1">Topics:</p>
                                                              <ul className="list-disc list-inside space-y-0.5 text-gray-600">
                                                                {module.topics.map((topic, topicIdx) => (
                                                                  <li key={topicIdx}>{topic}</li>
                                                                ))}
                                                              </ul>
                                                            </div>
                                                          )}
                                                          {module.content && (
                                                            <div>
                                                              <p className="font-semibold text-gray-700 mb-1">Content:</p>
                                                              <p className="text-gray-600 whitespace-pre-wrap max-h-96 overflow-y-auto">{module.content}</p>
                                                            </div>
                                                          )}
                                                          {module.assignedTeacher && (
                                                            <div>
                                                              <p className="font-semibold text-gray-700 mb-1">Assigned Teacher:</p>
                                                              <p className="text-gray-600">{module.assignedTeacher.name}</p>
                                                            </div>
                                                          )}
                                                          {!module.topics && !module.content && (
                                                            <p className="text-gray-500 text-xs italic">No additional details available</p>
                                                          )}
                                                        </div>
                                                      )}
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    ) : syllabusData[subject._id] ? (
                                      <p className="text-sm text-gray-500 text-center py-2">No syllabus uploaded yet</p>
                                    ) : (
                                      <div className="flex items-center justify-center py-2">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600"></div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-center text-gray-500 py-4 text-sm">
                            No subjects available. Add subjects in the Manage Subjects section.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-gray-500 bg-white rounded-lg shadow">
                No sections found for this year.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Student Modal */}
      {selectedSection && (
        <AddStudentModal
          isOpen={showStudentModal}
          onClose={() => {
            setShowStudentModal(false);
            setSelectedSection(null);
          }}
          onStudentAdded={handleStudentCreated}
          section={selectedSection}
        />
      )}

      {/* Teacher Assignment Modal */}
      {selectedSubject && selectedSection && (
        <SubjectTeacherAssignmentModal
          isOpen={showTeacherModal}
          onClose={() => {
            setShowTeacherModal(false);
            setSelectedSubject(null);
            setSelectedSection(null);
          }}
          subjectId={selectedSubject._id}
          sectionId={selectedSection._id}
          subjectName={selectedSubject.name}
          sectionName={selectedSection.name}
          onAssignSuccess={() => {
            setShowTeacherModal(false);
            // Refresh teacher assignments for this section
            if (selectedSection) {
              fetchTeacherAssignments(selectedSection._id);
            }
            setSelectedSubject(null);
            setSelectedSection(null);
          }}
        />
      )}
    </div>
  );
};

export default SectionManagement;
