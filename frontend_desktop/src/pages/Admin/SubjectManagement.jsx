import { Sprite } from '../../components/PixelArt';
import { Spinner } from '../../components/kit';
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SyllabusManagementSection } from '../../components/SyllabusManagementSection';
import { SubjectUploadModal } from '../../components/SubjectUploadModal';
import axios from 'axios';

const SubjectManagement = () => {
  const navigate = useNavigate();
  const { yearId } = useParams();
  const [year, setYear] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showChapterForm, setShowChapterForm] = useState(null);
  const [showSyllabusSection, setShowSyllabusSection] = useState(null);
  const [chapterData, setChapterData] = useState({
    name: '',
    order: 1,
    description: '',
    learningObjectives: ''
  });

  useEffect(() => {
    fetchYear();
    fetchSubjects();
  }, [yearId]);

  const fetchYear = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/academic/years/${yearId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.data.success) {
        setYear(response.data.academicYear);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch year');
    }
  };

  const fetchSubjects = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      if (!year?.branch) return;

      const response = await axios.get(
        `${API_URL}/academic/subjects/branch/${year.branch._id}/year/${yearId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (response.data.success) {
        setSubjects(response.data.subjects);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch subjects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (year) {
      fetchSubjects();
    }
  }, [year]);

  const handleSubjectCreated = () => {
    // Refresh the subjects list
    fetchSubjects();
  };

  const handleChapterSubmit = async (e, subjectId) => {
    e.preventDefault();
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const objectives = chapterData.learningObjectives
        .split('\n')
        .filter(obj => obj.trim())
        .map(obj => obj.trim());

      const response = await axios.post(
        `${API_URL}/academic/subjects/${subjectId}/chapters`,
        {
          ...chapterData,
          learningObjectives: objectives
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (response.data.success) {
        setSubjects(subjects.map(s =>
          s._id === subjectId ? response.data.subject : s
        ));
        setShowChapterForm(null);
        setChapterData({
          name: '',
          order: 1,
          description: '',
          learningObjectives: ''
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add chapter');
    }
  };

  const handleChapterInputChange = (e) => {
    setChapterData({
      ...chapterData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h2 className="flex items-center gap-3 text-3xl font-bold text-gray-900"><span className="border border-ink bg-mango p-2 text-ink shadow"><Sprite name="book" className="h-8 w-8" /></span>Subject Management</h2>
            <p className="mt-2 text-gray-600">
              {year ? `Managing subjects for ${year.branch?.name} - Year ${year.year}` : 'Loading...'}
            </p>
          </div>
          <div className="space-x-2">
            <button
              onClick={() => navigate(`/admin/years/${year?.branch?._id}`)}
              className="cursor-target bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition"
            >
              Back to Years
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="cursor-target bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition"
            >
              Add Subject
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {/* Subject Upload Modal */}
        {year && (
          <SubjectUploadModal
            isOpen={showModal}
            onClose={() => setShowModal(false)}
            academicYearId={yearId}
            branchId={year.branch?._id}
            onCreated={handleSubjectCreated}
          />
        )}

        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-6">
            {subjects.length > 0 ? (
              subjects.map((subject) => (
                <div key={subject._id} className="cursor-target bg-white rounded-lg shadow overflow-hidden hover:shadow-lg transition">
                  <div className="px-6 py-4 bg-gray-50 border-b">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">{subject.name}</h3>
                        <p className="text-sm text-gray-600">{subject.code}</p>
                        {subject.description && (
                          <p className="text-sm text-gray-500 mt-1">{subject.description}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setShowSyllabusSection(showSyllabusSection === subject._id ? null : subject._id)}
                          className="cursor-target bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition text-sm"
                        >
                          {showSyllabusSection === subject._id ? 'Hide Syllabus' : 'Manage Syllabus'}
                        </button>
                        <button
                          onClick={() => setShowChapterForm(showChapterForm === subject._id ? null : subject._id)}
                          className="cursor-target bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition text-sm"
                        >
                          {showChapterForm === subject._id ? 'Cancel' : 'Add Chapter'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Syllabus Management Section */}
                  {showSyllabusSection === subject._id && (
                    <div className="px-6 py-6 bg-gray-50 border-b">
                      <SyllabusManagementSection
                        subjectId={subject._id}
                        branchId={year?.branch?._id}
                        yearId={yearId}
                        section="A"
                        isAdmin={true}
                      />
                    </div>
                  )}

                  {showChapterForm === subject._id && (
                    <div className="px-6 py-4 bg-blue-50 border-b">
                      <h4 className="text-md font-semibold text-gray-900 mb-3">Add New Chapter</h4>
                      <form onSubmit={(e) => handleChapterSubmit(e, subject._id)} className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            type="text"
                            name="name"
                            value={chapterData.name}
                            onChange={handleChapterInputChange}
                            placeholder="Chapter Name"
                            required
                            className="cursor-target px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          />
                          <input
                            type="number"
                            name="order"
                            value={chapterData.order}
                            onChange={handleChapterInputChange}
                            placeholder="Order"
                            min="1"
                            required
                            className="cursor-target px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          />
                        </div>
                        <textarea
                          name="description"
                          value={chapterData.description}
                          onChange={handleChapterInputChange}
                          placeholder="Chapter Description"
                          rows="2"
                          className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                        />
                        <textarea
                          name="learningObjectives"
                          value={chapterData.learningObjectives}
                          onChange={handleChapterInputChange}
                          placeholder="Learning Objectives (one per line)"
                          rows="3"
                          className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                        />
                        <button
                          type="submit"
                          className="cursor-target bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition text-sm"
                        >
                          Add Chapter
                        </button>
                      </form>
                    </div>
                  )}

                  <div className="px-6 py-4">
                    {subject.chapters && subject.chapters.length > 0 ? (
                      <div className="space-y-3">
                        <h4 className="text-sm font-semibold text-gray-700 uppercase">Chapters ({subject.chapters.length})</h4>
                        {subject.chapters.sort((a, b) => a.order - b.order).map((chapter) => (
                          <div key={chapter._id} className="border border-gray-200 rounded-md p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-gray-500">Ch {chapter.order}</span>
                                  <h5 className="text-md font-semibold text-gray-900">{chapter.name}</h5>
                                </div>
                                {chapter.description && (
                                  <p className="text-sm text-gray-600 mt-1">{chapter.description}</p>
                                )}
                                {chapter.learningObjectives && chapter.learningObjectives.length > 0 && (
                                  <div className="mt-2">
                                    <p className="text-xs font-semibold text-gray-700 uppercase mb-1">Learning Objectives:</p>
                                    <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                                      {chapter.learningObjectives.map((obj, idx) => (
                                        <li key={idx}>{obj}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 text-center py-4">No chapters added yet. Click "Add Chapter" to get started.</p>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-gray-500">
                No subjects found. Create one to get started.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SubjectManagement;
