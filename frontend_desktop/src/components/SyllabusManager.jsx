import { useState, useEffect } from 'react';
import { X, Upload, BookOpen, ChevronDown, ChevronRight, Download, Trash2, Link as LinkIcon } from 'lucide-react';
import axios from 'axios';

export function SyllabusManager({ isOpen, onClose, subjectId, subjectName, sectionId }) {
  const [syllabi, setSyllabi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [expandedModules, setExpandedModules] = useState({});
  const [uploadForm, setUploadForm] = useState({
    title: '',
    accountType: 'academic'
  });

  useEffect(() => {
    if (isOpen && subjectId) {
      fetchSyllabi();
    }
  }, [isOpen, subjectId]);

  const fetchSyllabi = async () => {
    try {
      setLoading(true);
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/syllabus/subject/${subjectId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSyllabi(response.data.syllabi);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch syllabi');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
      setSelectedFile(file);
      if (!uploadForm.title) {
        setUploadForm(prev => ({ ...prev, title: file.name.replace('.pdf', '') }));
      }
    } else {
      setError('Please select a PDF file');
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a file');
      return;
    }

    if (!uploadForm.title) {
      setError('Please enter a title');
      return;
    }

    try {
      setUploading(true);
      setError('');

      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const formData = new FormData();
      formData.append('syllabus', selectedFile);
      formData.append('title', uploadForm.title);
      formData.append('accountType', uploadForm.accountType);
      formData.append('subjectId', subjectId);

      const response = await axios.post(
        `${API_URL}/syllabus/upload`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      if (response.data.success) {
        setSelectedFile(null);
        setUploadForm({ title: '', accountType: 'academic' });
        fetchSyllabi();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload syllabus');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (syllabusId, filename) => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${API_URL}/syllabus/${syllabusId}/download`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setError('Failed to download syllabus');
    }
  };

  const handleDelete = async (syllabusId) => {
    if (!confirm('Are you sure you want to delete this syllabus?')) return;

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      await axios.delete(
        `${API_URL}/syllabus/${syllabusId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      fetchSyllabi();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete syllabus');
    }
  };

  const toggleModule = (syllabusId, moduleId) => {
    const key = `${syllabusId}-${moduleId}`;
    setExpandedModules(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const getParseStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <span className="px-2 py-1 text-xs font-medium rounded bg-green-100 text-green-800">Parsed</span>;
      case 'parsing':
        return <span className="px-2 py-1 text-xs font-medium rounded bg-blue-100 text-blue-800">Parsing...</span>;
      case 'failed':
        return <span className="px-2 py-1 text-xs font-medium rounded bg-red-100 text-red-800">Failed</span>;
      default:
        return <span className="px-2 py-1 text-xs font-medium rounded bg-gray-100 text-gray-800">Pending</span>;
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-indigo-600">
            <div>
              <h2 className="text-xl font-semibold text-white">Syllabus Management</h2>
              <p className="text-sm text-blue-100">{subjectName}</p>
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

            {/* Upload Section */}
            <div className="mb-6 p-4 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
                Upload New Syllabus
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={uploadForm.title}
                    onChange={(e) => setUploadForm(prev => ({ ...prev, title: e.target.value }))}
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter syllabus title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">PDF File</label>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileSelect}
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {selectedFile && (
                    <p className="text-sm text-gray-600 mt-1">Selected: {selectedFile.name}</p>
                  )}
                </div>

                <button
                  onClick={handleUpload}
                  disabled={uploading || !selectedFile}
                  className="cursor-target flex items-center gap-2 px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {uploading ? 'Uploading...' : 'Upload Syllabus'}
                </button>
              </div>
            </div>

            {/* Syllabi List */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-blue-600" />
                Existing Syllabi
              </h3>

              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                </div>
              ) : syllabi.length > 0 ? (
                <div className="space-y-4">
                  {syllabi.map((syllabus) => (
                    <div key={syllabus._id} className="border border-gray-200 rounded-lg overflow-hidden">
                      <div className="bg-white p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900">{syllabus.title}</h4>
                            <div className="flex items-center gap-2 mt-1">
                              {getParseStatusBadge(syllabus.parseStatus)}
                              <span className="text-xs text-gray-500">
                                {syllabus.modules?.length || 0} modules
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleDownload(syllabus._id, syllabus.filename)}
                              className="cursor-target p-2 text-blue-600 hover:bg-blue-50 rounded-md transition"
                              title="Download"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(syllabus._id)}
                              className="cursor-target p-2 text-red-600 hover:bg-red-50 rounded-md transition"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Modules */}
                        {syllabus.modules && syllabus.modules.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {syllabus.modules.map((module) => {
                              const moduleKey = `${syllabus._id}-${module._id}`;
                              const isExpanded = expandedModules[moduleKey];

                              return (
                                <div key={module._id} className="border border-gray-200 rounded-md overflow-hidden">
                                  <button
                                    onClick={() => toggleModule(syllabus._id, module._id)}
                                    className="cursor-target w-full px-3 py-2 bg-gray-50 hover:bg-gray-100 transition flex items-center justify-between"
                                  >
                                    <div className="flex items-center gap-2">
                                      {isExpanded ? (
                                        <ChevronDown className="w-4 h-4 text-gray-600" />
                                      ) : (
                                        <ChevronRight className="w-4 h-4 text-gray-600" />
                                      )}
                                      <span className="text-sm font-medium text-gray-900">
                                        Module {module.moduleNumber}: {module.title}
                                      </span>
                                    </div>
                                    {module.assignedTeacher && (
                                      <span className="text-xs text-gray-600">
                                        Teacher: {module.assignedTeacher.name}
                                      </span>
                                    )}
                                  </button>

                                  {isExpanded && (
                                    <div className="p-3 bg-white border-t">
                                      {module.topics && module.topics.length > 0 && (
                                        <div className="mb-3">
                                          <p className="text-xs font-semibold text-gray-700 mb-2">Topics:</p>
                                          <ul className="list-disc list-inside space-y-1">
                                            {module.topics.map((topic, idx) => (
                                              <li key={idx} className="text-sm text-gray-600">{topic}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}

                                      {module.content && (
                                        <div className="mb-3">
                                          <p className="text-xs font-semibold text-gray-700 mb-2">Content:</p>
                                          <p className="text-sm text-gray-600 max-h-40 overflow-y-auto whitespace-pre-wrap">
                                            {module.content.substring(0, 500)}
                                            {module.content.length > 500 && '...'}
                                          </p>
                                        </div>
                                      )}

                                      <div className="flex gap-2 mt-3">
                                        <button
                                          className="cursor-target flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
                                          title="Link assignments to this module"
                                        >
                                          <LinkIcon className="w-3 h-3" />
                                          Link Content
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-gray-500 py-8">
                  No syllabi uploaded yet. Upload a PDF to get started.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
