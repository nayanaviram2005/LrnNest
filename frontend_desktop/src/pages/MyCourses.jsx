import { Landscape, Sprite } from '../components/PixelArt';
import { Spinner } from '../components/kit';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ChirpGPT from '../components/ChirpGPT';
import { 
  BookOpen, 
  TrendingUp, 
  Clock, 
  Award,
  ChevronRight,
  Calendar,
  Target
} from 'lucide-react';
import axios from 'axios';

const MyCourses = () => {
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sectionInfo, setSectionInfo] = useState(null);
  const [progressData, setProgressData] = useState({});

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Fetch student's subjects
      const subjectsResponse = await axios.get(`${API_URL}/student/subjects`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Fetch student's assignment (section info)
      const assignmentResponse = await axios.get(`${API_URL}/student/assignment`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (subjectsResponse.data.success) {
        const subjectsList = subjectsResponse.data.subjects || [];
        setSubjects(subjectsList);
        
        // Fetch detailed progress for each subject
        const progressPromises = subjectsList.map(async (subject) => {
          try {
            const progressResponse = await axios.get(
              `${API_URL}/ai-content/progress/${subject._id}`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            return { subjectId: subject._id, data: progressResponse.data.progress };
          } catch (err) {
            console.error(`Failed to fetch progress for ${subject._id}:`, err);
            return { subjectId: subject._id, data: null };
          }
        });

        const progressResults = await Promise.all(progressPromises);
        const progressMap = {};
        progressResults.forEach(result => {
          progressMap[result.subjectId] = result.data;
        });
        setProgressData(progressMap);
      }

      if (assignmentResponse.data.success) {
        setSectionInfo(assignmentResponse.data.assignment);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch courses');
      console.error('Error fetching courses:', err);
    } finally {
      setLoading(false);
    }
  };

  const getProgressColor = (percentage) => {
    if (!percentage) return 'bg-gray-200';
    if (percentage >= 75) return 'bg-green-500';
    if (percentage >= 50) return 'bg-blue-500';
    if (percentage >= 25) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getProgressTextColor = (percentage) => {
    if (!percentage) return 'text-gray-500';
    if (percentage >= 75) return 'text-green-600';
    if (percentage >= 50) return 'text-blue-600';
    if (percentage >= 25) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getSubjectProgress = (subjectId) => {
    return progressData[subjectId] || null;
  };

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">My Courses</h2>
          <p className="mt-2 text-gray-600">
            Access all your enrolled subjects and track your progress
          </p>
          
          {/* Section Info Card */}
          {sectionInfo && (
            <div className="mt-4 bg-gradient-to-r from-primary-50 to-blue-50 rounded-lg p-4 border border-primary-100">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-primary-900">Enrolled Section</p>
                  <p className="text-lg font-bold text-primary-600 mt-1">
                    {sectionInfo.section?.name || 'N/A'}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    {sectionInfo.college?.name} • {sectionInfo.branch?.name} • Year {sectionInfo.academicYear?.year}
                  </p>
                </div>
                {sectionInfo.rollNumber && (
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-700">Roll Number</p>
                    <p className="text-lg font-bold text-gray-900">{sectionInfo.rollNumber}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <Spinner />
        ) : error ? (
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
            {error}
          </div>
        ) : subjects.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <Sprite name="owl" className="mx-auto mb-4 h-16 w-16" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Courses Found</h3>
            <p className="text-gray-600">
              You haven't been enrolled in any subjects yet. Contact your administrator.
            </p>
          </div>
        ) : (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-white rounded-lg shadow p-5 border-l-4 border-primary-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Courses</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{subjects.length}</p>
                  </div>
                  <Sprite name="book" className="h-10 w-10" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-5 border-l-4 border-green-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">In Progress</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {subjects.filter(s => {
                        const progress = getSubjectProgress(s._id);
                        const pct = progress?.completionPercentage || 0;
                        return pct > 0 && pct < 100;
                      }).length}
                    </p>
                  </div>
                  <Sprite name="flame" className="h-10 w-10" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-5 border-l-4 border-blue-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Completed</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {subjects.filter(s => {
                        const progress = getSubjectProgress(s._id);
                        return progress?.completionPercentage === 100;
                      }).length}
                    </p>
                  </div>
                  <Sprite name="trophy" className="h-10 w-10" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-5 border-l-4 border-yellow-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Avg. Progress</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {Math.round(
                        subjects.reduce((sum, s) => {
                          const progress = getSubjectProgress(s._id);
                          return sum + (progress?.completionPercentage || 0);
                        }, 0) / (subjects.length || 1)
                      )}%
                    </p>
                  </div>
                  <Sprite name="star" className="h-10 w-10" />
                </div>
              </div>
            </div>

            {/* Courses Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {subjects.map((subject) => (
                <div
                  key={subject._id}
                  className="bg-white rounded-lg shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 cursor-pointer group"
                  onClick={() => navigate(`/course/${subject._id}`)}
                >
                  {/* Header with color accent */}
                  <Landscape name={subject.name} />
                  
                  <div className="p-6">
                    {/* Subject Icon & Title */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-start space-x-3">
                        <div className="bg-primary-100 p-3 rounded-lg">
                          <BookOpen className="w-6 h-6 text-primary-600" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 text-lg group-hover:text-primary-600 transition-colors">
                            {subject.name}
                          </h3>
                          <p className="text-sm text-gray-500 mt-1">
                            {subject.code || 'No code'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-primary-600 transition-colors" />
                    </div>

                    {/* Description */}
                    {subject.description && (
                      <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                        {subject.description}
                      </p>
                    )}

                    {/* Progress Bar */}
                    {(() => {
                      const progress = getSubjectProgress(subject._id);
                      const percentage = progress?.completionPercentage || 0;
                      
                      return progress ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Progress</span>
                            <span className={`font-semibold ${getProgressTextColor(percentage)}`}>
                              {percentage}%
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full transition-all duration-500 ${getProgressColor(percentage)}`}
                              style={{ width: `${percentage}%` }}
                            ></div>
                          </div>

                          {/* Topic Stats */}
                          <div className="grid grid-cols-2 gap-2 pt-2">
                            <div className="text-xs">
                              <p className="text-gray-500">Topics</p>
                              <p className="font-semibold text-gray-900">
                                {progress.completedTopics}/{progress.totalTopics}
                              </p>
                            </div>
                            <div className="text-xs">
                              <p className="text-gray-500">Modules</p>
                              <p className="font-semibold text-gray-900">
                                {progress.totalModules}
                              </p>
                            </div>
                          </div>

                          {/* Activity Stats */}
                          {(progress.activities?.notes > 0 || progress.activities?.quizzes > 0) && (
                            <div className="flex items-center gap-3 pt-2 text-xs text-gray-500">
                              {progress.activities?.notes > 0 && (
                                <span className="flex items-center">
                                  {progress.activities?.notes} notes
                                </span>
                              )}
                              {progress.activities?.quizzes > 0 && (
                                <span className="flex items-center">
                                  {progress.activities?.quizzes} quizzes
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-4">
                          <p className="text-sm text-gray-500">No progress tracked yet</p>
                          <button className="mt-2 text-sm text-primary-600 hover:text-primary-700 font-medium">
                            Start Learning →
                          </button>
                        </div>
                      );
                    })()}

                    {/* Metadata */}
                    <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                      <span className="flex items-center">
                        <Calendar className="w-3 h-3 mr-1" />
                        {subject.academicYear?.year || 'N/A'}
                      </span>
                      <span className="flex items-center">
                        <Clock className="w-3 h-3 mr-1" />
                        {subject.credits || 0} credits
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
        </>
        )}
      </div>

      {/* ChirpGPT Chatbot */}
      <ChirpGPT 
        context={{
          currentPage: 'My Courses',
          totalCourses: subjects.length,
          courses: subjects.map(s => s.name)
        }} 
      />
    </div>
  );
};

export default MyCourses;
