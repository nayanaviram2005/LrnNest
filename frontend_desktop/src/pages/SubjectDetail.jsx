import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import ChirpGPT from '../components/ChirpGPT';
import AIContentGenerator from '../components/AIContentGenerator';
import { 
  BookOpen, 
  User,
  Mail,
  FileText,
  Download,
  Video,
  File,
  Link as LinkIcon,
  ChevronDown,
  ChevronRight,
  Calendar,
  Award
} from 'lucide-react';
import axios from 'axios';

const SubjectDetail = () => {
  const { subjectId } = useParams();
  const [subject, setSubject] = useState(null);
  const [teacher, setTeacher] = useState(null);
  const [syllabus, setSyllabus] = useState(null);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedModules, setExpandedModules] = useState({});
  const [activeTab, setActiveTab] = useState('videos');
  const [selectedModule, setSelectedModule] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [youtubeVideos, setYoutubeVideos] = useState([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [playingVideoData, setPlayingVideoData] = useState(null);
  const [transcript, setTranscript] = useState(null);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [transcriptError, setTranscriptError] = useState(null);
  const [showTranscriptPanel, setShowTranscriptPanel] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    fetchSubjectDetails();
  }, [subjectId]);

  const fetchSubjectDetails = async () => {
    try {
      const token = localStorage.getItem('token');

      // Fetch subject details
      const subjectResponse = await axios.get(`${API_URL}/student/subjects/${subjectId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (subjectResponse.data.success) {
        setSubject(subjectResponse.data.subject);
      }

      // Fetch teacher for this subject
      const assignmentResponse = await axios.get(`${API_URL}/student/assignment`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (assignmentResponse.data.success && assignmentResponse.data.teachers) {
        const subjectTeacher = assignmentResponse.data.teachers.find(
          t => t.subject?._id === subjectId
        );
        if (subjectTeacher) {
          setTeacher(subjectTeacher.teacher);
        }
      }

      // Fetch syllabus
      try {
        const syllabusResponse = await axios.get(`${API_URL}/syllabus/subject/${subjectId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (syllabusResponse.data.success && syllabusResponse.data.syllabi && syllabusResponse.data.syllabi.length > 0) {
          // Get the most recent syllabus
          setSyllabus(syllabusResponse.data.syllabi[0]);
        }
      } catch (err) {
        console.error('Error fetching syllabus:', err);
      }

      // Fetch resources
      try {
        const resourcesResponse = await axios.get(`${API_URL}/resources?subjectId=${subjectId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resourcesResponse.data.success) {
          setResources(resourcesResponse.data.resources || []);
        }
      } catch (err) {

      }

    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch subject details');
      console.error('Error fetching subject details:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleModule = (moduleId) => {
    setExpandedModules(prev => ({
      ...prev,
      [moduleId]: !prev[moduleId]
    }));
  };

  const searchYouTubeVideos = async (topic) => {
    setLoadingVideos(true);
    setSelectedTopic(topic);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/youtube/search`,
        { topic, subject: subject.name, maxResults: 12 },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setYoutubeVideos(response.data.videos);
      }
    } catch (err) {
      console.error('YouTube search error:', err);
    } finally {
      setLoadingVideos(false);
    }
  };

  const fetchTranscript = async () => {
    if (!playingVideo) return;
    
    setLoadingTranscript(true);
    setTranscriptError(null);
    setTranscript(null);
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/youtube/transcript`,
        { videoId: playingVideo },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (response.data.success) {
        setTranscript(response.data.transcript);
        setShowTranscriptPanel(true);
      }
    } catch (err) {
      console.error('Transcript fetch error:', err);
      setTranscriptError(
        err.response?.data?.message || 'Failed to fetch transcript. The video may not have captions available.'
      );
    } finally {
      setLoadingTranscript(false);
    }
  };

  const saveTranscriptAsNote = async () => {
    if (!transcript || !playingVideoData) return;
    
    setSavingNote(true);
    setSaveSuccess(false);
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/student/notes`,
        {
          subjectId: subjectId,
          title: `${playingVideoData.title} - Transcript`,
          content: transcript,
          source: {
            type: 'youtube_transcript',
            videoId: playingVideo,
            videoTitle: playingVideoData.title,
            videoUrl: `https://www.youtube.com/watch?v=${playingVideo}`
          },
          topic: selectedTopic,
          tags: ['youtube', 'transcript', selectedTopic]
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (response.data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Save note error:', err);
      alert(err.response?.data?.message || 'Failed to save note');
    } finally {
      setSavingNote(false);
    }
  };

  const openVideoModal = (videoData) => {
    setPlayingVideo(videoData.videoId);
    setPlayingVideoData(videoData);
    setTranscript(null);
    setTranscriptError(null);
    setShowTranscriptPanel(false);
  };

  const closeVideoModal = () => {
    setPlayingVideo(null);
    setPlayingVideoData(null);
    setTranscript(null);
    setTranscriptError(null);
    setShowTranscriptPanel(false);
  };

  const getFilteredResources = () => {
    if (activeTab === 'videos') return resources.filter(r => r.type === 'video');
    if (activeTab === 'notes') return resources.filter(r => r.type === 'notes');
    if (activeTab === 'assessments') return resources.filter(r => r.type === 'assessment');
    return resources;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error || !subject) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
            {error || 'Subject not found'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Subject Header */}
        <div className="bg-gradient-to-r from-primary-600 to-blue-600 rounded-lg shadow-lg p-8 text-white mb-8">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-2">{subject.name}</h1>
              <p className="text-primary-100 text-lg">{subject.code}</p>
              {subject.description && (
                <p className="mt-4 text-white opacity-90">{subject.description}</p>
              )}
            </div>
            <div className="text-right">
              <div className="bg-white bg-opacity-20 rounded-lg p-4">
                <p className="text-sm text-primary-100">Credits</p>
                <p className="text-3xl font-bold">{subject.credits || 0}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Progress Card */}
        {subject.progress && (
          <div className="bg-white rounded-lg shadow mb-8 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Your Progress</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <p className="text-sm text-gray-600 mb-2">Completion</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-gray-200 rounded-full h-3">
                    <div
                      className={`h-3 rounded-full ${
                        (subject.progress.completionPercentage || 0) >= 75 ? 'bg-green-500' :
                        (subject.progress.completionPercentage || 0) >= 50 ? 'bg-blue-500' :
                        (subject.progress.completionPercentage || 0) >= 25 ? 'bg-yellow-500' :
                        'bg-red-500'
                      }`}
                      style={{ width: `${subject.progress.completionPercentage || 0}%` }}
                    ></div>
                  </div>
                  <span className="text-lg font-bold text-gray-900">
                    {subject.progress.completionPercentage || 0}%
                  </span>
                </div>
              </div>
              {subject.progress.totalQuestions > 0 && (
                <>
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Questions Attempted</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {subject.progress.correctAnswers + subject.progress.incorrectAnswers} / {subject.progress.totalQuestions}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Accuracy</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {Math.round((subject.progress.correctAnswers / subject.progress.totalQuestions) * 100)}%
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Teacher Info */}
        {teacher && (
          <div className="bg-white rounded-lg shadow mb-8 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <User className="w-5 h-5" />
              Assigned Teacher
            </h3>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold text-primary-600">
                  {teacher.name?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div>
                <p className="font-semibold text-gray-900 text-lg">{teacher.name}</p>
                <p className="text-gray-600 flex items-center gap-1">
                  <Mail className="w-4 h-4" />
                  {teacher.email}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Course Modules Section */}
        <div>
          <div className="bg-white rounded-lg shadow mb-8">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                Course Modules
              </h3>
              {syllabus?._id && (
                <Link to={`/study/${syllabus._id}`} className="mt-1 inline-block text-sm font-medium text-primary-600 hover:underline">
                  Tick off topics and take practice quizzes
                </Link>
              )}
            </div>
            <div className="p-6">
              {syllabus && syllabus.modules && syllabus.modules.length > 0 ? (
                <div className="space-y-3">
                  {syllabus.modules.sort((a, b) => a.moduleNumber - b.moduleNumber).map((module, index) => (
                    <div key={module._id || index} className="border border-gray-200 rounded-lg">
                      <button
                        onClick={() => toggleModule(module._id || index)}
                        className="cursor-target w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors text-left"
                      >
                        <div className="flex items-center gap-3 w-full">
                          {expandedModules[module._id || index] ? (
                            <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-gray-400 flex-shrink-0" />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-gray-500 bg-primary-100 text-primary-700 px-2 py-1 rounded">Module {module.moduleNumber}</span>
                              <span className="font-medium text-gray-900">{module.title}</span>
                            </div>
                          </div>
                        </div>
                      </button>
                      {expandedModules[module._id || index] && (
                        <div className="px-4 pb-4 pt-2 bg-gray-50">
                          <div className="text-sm text-gray-700 whitespace-pre-wrap">{module.content}</div>
                          {module.topics && module.topics.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-gray-200">
                              <p className="text-xs font-semibold text-gray-700 uppercase mb-2">Topics:</p>
                              <ul className="space-y-1">
                                {module.topics.map((topic, topicIndex) => (
                                  <li key={topicIndex} className="flex items-start gap-2 text-sm text-gray-600">
                                    <span className="text-primary-600 mt-1">•</span>
                                    <span>{topic}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : subject.chapters && subject.chapters.length > 0 ? (
                <div className="space-y-3">
                  {subject.chapters.sort((a, b) => a.order - b.order).map((chapter, index) => (
                    <div key={chapter._id || index} className="border border-gray-200 rounded-lg">
                      <button
                        onClick={() => toggleModule(chapter._id || index)}
                        className="cursor-target w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors text-left"
                      >
                        <div className="flex items-center gap-3">
                          {expandedModules[chapter._id || index] ? (
                            <ChevronDown className="w-5 h-5 text-gray-400" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-gray-400" />
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded">Ch {chapter.order}</span>
                              <span className="font-medium text-gray-900">{chapter.name}</span>
                            </div>
                            {chapter.description && (
                              <p className="text-sm text-gray-500 mt-1">{chapter.description}</p>
                            )}
                          </div>
                        </div>
                      </button>
                      {expandedModules[chapter._id || index] && chapter.learningObjectives && chapter.learningObjectives.length > 0 && (
                        <div className="px-4 pb-4 pt-2 bg-gray-50">
                          <p className="text-xs font-semibold text-gray-700 uppercase mb-2">Learning Objectives:</p>
                          <ul className="space-y-2">
                            {chapter.learningObjectives.map((objective, objIndex) => (
                              <li key={objIndex} className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-primary-600 mt-1">•</span>
                                <span>{objective}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>No modules available yet</p>
                  <p className="text-sm mt-1">Your instructor will add course modules soon</p>
                </div>
              )}
            </div>
          </div>

          {/* Content Library Section */}
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Content Library</h3>
              {/* Tabs */}
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('videos')}
                  className={`cursor-target px-4 py-2 rounded-lg font-medium transition-colors ${
                    activeTab === 'videos'
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Videos
                </button>
                <button
                  onClick={() => setActiveTab('notes')}
                  className={`cursor-target px-4 py-2 rounded-lg font-medium transition-colors ${
                    activeTab === 'notes'
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Notes
                </button>
                <button
                  onClick={() => setActiveTab('assessments')}
                  className={`cursor-target px-4 py-2 rounded-lg font-medium transition-colors ${
                    activeTab === 'assessments'
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Assessments
                </button>
              </div>
            </div>
            <div className="p-6">
              {/* Videos Tab with YouTube Search */}
              {activeTab === 'videos' && (
                <div className="space-y-6">
                  {/* Module Selection for Videos */}
                  {syllabus && syllabus.modules && syllabus.modules.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-3">Select a topic to find related videos:</p>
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
                                      <p className="text-xs font-semibold text-gray-700 uppercase mb-3">Click a topic to search videos:</p>
                                      <div className="grid grid-cols-2 gap-3">
                                        {topicsToDisplay.map((topic, idx) => (
                                          <button
                                            key={idx}
                                            onClick={() => searchYouTubeVideos(topic)}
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
                  )}

                  {/* YouTube Video Results */}
                  {loadingVideos && (
                    <div className="flex items-center justify-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                    </div>
                  )}

                  {!loadingVideos && youtubeVideos.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-gray-900 mb-4">
                        Videos for: {selectedTopic}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {youtubeVideos.map((video) => (
                          <div
                            key={video.videoId}
                            className="cursor-target border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-all cursor-pointer"
                            onClick={() => openVideoModal(video)}
                          >
                            <img
                              src={video.thumbnail.medium}
                              alt={video.title}
                              className="w-full h-40 object-cover"
                            />
                            <div className="p-3">
                              <h5 className="font-medium text-gray-900 line-clamp-2 text-sm mb-1">
                                {video.title}
                              </h5>
                              <p className="text-xs text-gray-600 mb-2">{video.channelTitle}</p>
                              {video.reasons?.length > 0 && <p className="text-xs text-primary-700">{video.reasons.join(' · ')}</p>}
                              <p className="text-xs text-gray-500 line-clamp-2">{video.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Video Player Modal with Transcript */}
                  {playingVideo && (
                    <>
                      <div
                        className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
                        onClick={closeVideoModal}
                      >
                        <div className={`bg-white rounded-lg overflow-hidden w-full transition-all ${
                          showTranscriptPanel ? 'max-w-6xl' : 'max-w-4xl'
                        }`} onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-col md:flex-row">
                            {/* Video Player Section */}
                            <div className={`flex-1 ${showTranscriptPanel ? 'md:w-2/3' : 'w-full'}`}>
                              <div className="aspect-video">
                                <iframe
                                  width="100%"
                                  height="100%"
                                  src={`https://www.youtube.com/embed/${playingVideo}`}
                                  title="YouTube video player"
                                  frameBorder="0"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                ></iframe>
                              </div>
                              
                              {/* Video Info and Controls */}
                              <div className="p-4 border-t">
                                {playingVideoData && (
                                  <h3 className="font-semibold text-gray-900 mb-3">{playingVideoData.title}</h3>
                                )}
                                
                                <div className="flex items-center gap-3">
                                  <button
                                    onClick={fetchTranscript}
                                    disabled={loadingTranscript}
                                    className="cursor-target px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                  >
                                    {loadingTranscript ? (
                                      <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                        Fetching...
                                      </>
                                    ) : (
                                      <>
                                        <FileText className="w-4 h-4" />
                                        Transcribe
                                      </>
                                    )}
                                  </button>
                                  
                                  <button
                                    onClick={closeVideoModal}
                                    className="cursor-target px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg transition-colors"
                                  >
                                    Close
                                  </button>
                                </div>
                                
                                {transcriptError && (
                                  <div className="mt-3 text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                                    {transcriptError}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Transcript Panel */}
                            {showTranscriptPanel && transcript && (
                              <div className="md:w-1/3 border-l bg-gray-50 flex flex-col max-h-[80vh]">
                                <div className="p-4 border-b bg-white">
                                  <div className="flex items-center justify-between mb-3">
                                    <h4 className="font-semibold text-gray-900">Transcript</h4>
                                    <button
                                      onClick={() => setShowTranscriptPanel(false)}
                                      className="text-gray-400 hover:text-gray-600"
                                    >
                                      <ChevronRight className="w-5 h-5" />
                                    </button>
                                  </div>
                                  
                                  <button
                                    onClick={saveTranscriptAsNote}
                                    disabled={savingNote}
                                    className="cursor-target w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                  >
                                    {savingNote ? (
                                      <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                        Saving...
                                      </>
                                    ) : saveSuccess ? (
                                      <>
                                        <Download className="w-4 h-4" />
                                        Saved!
                                      </>
                                    ) : (
                                      <>
                                        <Download className="w-4 h-4" />
                                        Save as Notes
                                      </>
                                    )}
                                  </button>
                                  
                                  {saveSuccess && (
                                    <p className="mt-2 text-xs text-green-600 text-center">
                                      Note saved successfully!
                                    </p>
                                  )}
                                </div>
                                
                                <div className="flex-1 overflow-y-auto p-4">
                                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                                    {transcript}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Uploaded Video Resources */}
                  {getFilteredResources().length > 0 && (
                    <div className="border-t border-gray-200 pt-6">
                      <h4 className="text-lg font-semibold text-gray-900 mb-4">Uploaded Videos</h4>
                      <div className="space-y-3">
                        {getFilteredResources().map((resource) => (
                          <div
                            key={resource._id}
                            className="cursor-target border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all"
                          >
                            <div className="flex items-start gap-3">
                              <div className="p-2 rounded-lg bg-red-100 text-red-600">
                                <Video className="w-5 h-5" />
                              </div>
                              <div className="flex-1">
                                <h5 className="font-medium text-gray-900">{resource.title}</h5>
                                {resource.description && (
                                  <p className="text-sm text-gray-600 mt-1">{resource.description}</p>
                                )}
                              </div>
                              <button className="cursor-target text-primary-600 hover:text-primary-700">
                                <Download className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Notes Tab */}
              {activeTab === 'notes' && (
                <div className="space-y-6">
                  {/* AI Content Generator */}
                  <AIContentGenerator 
                    subject={subject}
                    syllabus={syllabus}
                    type="notes"
                  />
                  
                  {/* Teacher Uploaded Notes */}
                  {getFilteredResources().length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-gray-900 mb-4">Teacher Uploaded Notes</h4>
                      <div className="space-y-3">
                        {getFilteredResources().map((resource) => (
                        <div
                          key={resource._id}
                          className="cursor-target border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all"
                        >
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-blue-100 text-blue-600">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div className="flex-1">
                              <h5 className="font-medium text-gray-900">{resource.title}</h5>
                              {resource.description && (
                                <p className="text-sm text-gray-600 mt-1">{resource.description}</p>
                              )}
                              <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                                {resource.uploadedBy && (
                                  <span className="flex items-center gap-1">
                                    <User className="w-3 h-3" />
                                    {resource.uploadedBy.name}
                                  </span>
                                )}
                                {resource.createdAt && (
                                  <span className="flex items-center gap-1">
                                    <Calendar className="w-3 h-3" />
                                    {new Date(resource.createdAt).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button className="cursor-target text-primary-600 hover:text-primary-700">
                              <Download className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Assessments Tab */}
              {activeTab === 'assessments' && (
                <div className="space-y-6">
                  {/* AI Content Generator */}
                  <AIContentGenerator 
                    subject={subject}
                    syllabus={syllabus}
                    type="assessment"
                  />
                  
                  {/* Teacher Uploaded Assessments */}
                  {getFilteredResources().length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-gray-900 mb-4">Teacher Uploaded Assessments</h4>
                      <div className="space-y-3">
                        {getFilteredResources().map((resource) => (
                        <div
                          key={resource._id}
                          className="cursor-target border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all"
                        >
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-green-100 text-green-600">
                              <Award className="w-5 h-5" />
                            </div>
                            <div className="flex-1">
                              <h5 className="font-medium text-gray-900">{resource.title}</h5>
                              {resource.description && (
                                <p className="text-sm text-gray-600 mt-1">{resource.description}</p>
                              )}
                              <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                                {resource.uploadedBy && (
                                  <span className="flex items-center gap-1">
                                    <User className="w-3 h-3" />
                                    {resource.uploadedBy.name}
                                  </span>
                                )}
                                {resource.createdAt && (
                                  <span className="flex items-center gap-1">
                                    <Calendar className="w-3 h-3" />
                                    {new Date(resource.createdAt).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button className="cursor-target text-primary-600 hover:text-primary-700">
                              <Download className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ChirpGPT Chatbot */}
      <ChirpGPT 
        context={{
          currentPage: 'Subject Detail',
          subjectName: subject?.name,
          subjectCode: subject?.code,
          hasModules: syllabus?.modules?.length > 0,
          moduleCount: syllabus?.modules?.length || 0
        }} 
      />
    </div>
  );
};

export default SubjectDetail;
