import { useState, useEffect } from 'react';
import { X, Plus, Send, Megaphone, AlertCircle, Clock, Users, User, Trash2, Edit2, CheckCircle } from 'lucide-react';
import axios from 'axios';

export function AnnouncementManager({ isOpen, onClose, teacherSections = [], teacherSubjects = [] }) {
  const [view, setView] = useState('list'); // 'list' or 'create' or 'edit'
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    targetType: 'section',
    sections: [],
    students: [],
    subject: '',
    priority: 'medium',
    expiresAt: ''
  });
  const [editingId, setEditingId] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    if (isOpen) {
      fetchAnnouncements();
    }
  }, [isOpen]);

  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/communication/announcements/my`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setAnnouncements(response.data.announcements);
      }
    } catch (err) {
      console.error('Error fetching announcements:', err);
    } finally {
      setLoading(false);
    }
  };

  const searchStudents = async (query) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/communication/users/search?query=${query}&role=student`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setSearchResults(response.data.users);
      }
    } catch (err) {
      console.error('Error searching students:', err);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSectionToggle = (sectionId) => {
    setFormData(prev => ({
      ...prev,
      sections: prev.sections.includes(sectionId)
        ? prev.sections.filter(id => id !== sectionId)
        : [...prev.sections, sectionId]
    }));
  };

  const handleStudentSelect = (student) => {
    if (!selectedStudents.find(s => s._id === student._id)) {
      setSelectedStudents([...selectedStudents, student]);
      setFormData(prev => ({
        ...prev,
        students: [...prev.students, student._id]
      }));
    }
    setStudentSearch('');
    setSearchResults([]);
  };

  const handleStudentRemove = (studentId) => {
    setSelectedStudents(selectedStudents.filter(s => s._id !== studentId));
    setFormData(prev => ({
      ...prev,
      students: prev.students.filter(id => id !== studentId)
    }));
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      setError('');

      if (!formData.title || !formData.content) {
        setError('Title and content are required');
        return;
      }

      if (formData.targetType === 'section' && formData.sections.length === 0) {
        setError('Please select at least one section');
        return;
      }

      if (formData.targetType === 'individual' && formData.students.length === 0) {
        setError('Please select at least one student');
        return;
      }

      const token = localStorage.getItem('token');
      const payload = {
        ...formData,
        expiresAt: formData.expiresAt || null
      };

      let response;
      if (editingId) {
        response = await axios.put(
          `${API_URL}/communication/announcements/${editingId}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else {
        response = await axios.post(
          `${API_URL}/communication/announcements`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }

      if (response.data.success) {
        fetchAnnouncements();
        resetForm();
        setView('list');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save announcement');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (announcement) => {
    setFormData({
      title: announcement.title,
      content: announcement.content,
      targetType: announcement.targetType,
      sections: announcement.sections.map(s => s._id || s),
      students: announcement.students.map(s => s._id || s),
      subject: announcement.subject?._id || announcement.subject || '',
      priority: announcement.priority,
      expiresAt: announcement.expiresAt ? new Date(announcement.expiresAt).toISOString().split('T')[0] : ''
    });
    setEditingId(announcement._id);
    setView('create');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this announcement?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${API_URL}/communication/announcements/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchAnnouncements();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete announcement');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      content: '',
      targetType: 'section',
      sections: [],
      students: [],
      subject: '',
      priority: 'medium',
      expiresAt: ''
    });
    setEditingId(null);
    setSelectedStudents([]);
    setError('');
  };

  const handleClose = () => {
    if (!loading) {
      resetForm();
      setView('list');
      onClose();
    }
  };

  const priorityColors = {
    low: 'bg-gray-100 text-gray-700',
    medium: 'bg-blue-100 text-blue-700',
    high: 'bg-orange-100 text-orange-700',
    urgent: 'bg-red-100 text-red-700'
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={handleClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-indigo-600 to-purple-600">
            <div className="flex items-center gap-3">
              <Megaphone className="w-6 h-6 text-white" />
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {view === 'list' ? 'Announcements' : editingId ? 'Edit Announcement' : 'Create Announcement'}
                </h2>
                <p className="text-sm text-indigo-100">Communicate with students</p>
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
          <div className="overflow-y-auto max-h-[calc(90vh-8rem)]">
            {view === 'list' ? (
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">Your Announcements</h3>
                  <button
                    onClick={() => setView('create')}
                    className="cursor-target flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition"
                  >
                    <Plus className="w-4 h-4" />
                    New Announcement
                  </button>
                </div>

                {loading ? (
                  <div className="text-center py-12 text-gray-500">Loading announcements...</div>
                ) : announcements.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <Megaphone className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No announcements yet. Create your first one!</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {announcements.map((announcement) => (
                      <div
                        key={announcement._id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{announcement.title}</h4>
                            <p className="text-sm text-gray-600 mt-1">{announcement.content}</p>
                          </div>
                          <div className="flex items-center gap-2 ml-4">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${priorityColors[announcement.priority]}`}>
                              {announcement.priority}
                            </span>
                            <button
                              onClick={() => handleEdit(announcement)}
                              className="cursor-target p-1 text-gray-500 hover:text-indigo-600 transition"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(announcement._id)}
                              className="cursor-target p-1 text-gray-500 hover:text-red-600 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3 mt-3 text-xs text-gray-500">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(announcement.createdAt).toLocaleDateString()}
                          </div>
                          <div className="flex items-center gap-1">
                            {announcement.targetType === 'section' ? <Users className="w-3 h-3" /> : <User className="w-3 h-3" />}
                            {announcement.targetType === 'section'
                              ? `${announcement.sections?.length || 0} section(s)`
                              : `${announcement.students?.length || 0} student(s)`}
                          </div>
                          {announcement.subject && (
                            <div className="flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" />
                              {announcement.subject.name}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6">
                {error && (
                  <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {error}
                  </div>
                )}

                {/* Form */}
                <div className="space-y-4">
                  {/* Title */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Title *</label>
                    <input
                      type="text"
                      name="title"
                      value={formData.title}
                      onChange={handleInputChange}
                      placeholder="Enter announcement title"
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Content */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Content *</label>
                    <textarea
                      name="content"
                      value={formData.content}
                      onChange={handleInputChange}
                      placeholder="Enter announcement content"
                      rows={6}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Target Type */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Target Audience *</label>
                    <div className="flex gap-4">
                      <label className="cursor-target flex items-center">
                        <input
                          type="radio"
                          name="targetType"
                          value="section"
                          checked={formData.targetType === 'section'}
                          onChange={handleInputChange}
                          className="cursor-target w-4 h-4 text-indigo-600"
                        />
                        <span className="ml-2 text-gray-700">Section(s)</span>
                      </label>
                      <label className="cursor-target flex items-center">
                        <input
                          type="radio"
                          name="targetType"
                          value="individual"
                          checked={formData.targetType === 'individual'}
                          onChange={handleInputChange}
                          className="cursor-target w-4 h-4 text-indigo-600"
                        />
                        <span className="ml-2 text-gray-700">Individual Students</span>
                      </label>
                    </div>
                  </div>

                  {/* Sections Selection */}
                  {formData.targetType === 'section' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Select Sections *</label>
                      <div className="border border-gray-300 rounded-md p-3 max-h-40 overflow-y-auto">
                        {teacherSections.length === 0 ? (
                          <p className="text-sm text-gray-500">No sections available</p>
                        ) : (
                          <div className="space-y-2">
                            {teacherSections.map((section) => (
                              <label key={section._id} className="cursor-target flex items-center">
                                <input
                                  type="checkbox"
                                  checked={formData.sections.includes(section._id)}
                                  onChange={() => handleSectionToggle(section._id)}
                                  className="cursor-target w-4 h-4 text-indigo-600 rounded"
                                />
                                <span className="ml-2 text-sm text-gray-700">
                                  {section.name} - {section.branch?.name} - Year {section.academicYear?.year}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Student Selection */}
                  {formData.targetType === 'individual' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Select Students *</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={studentSearch}
                          onChange={(e) => {
                            setStudentSearch(e.target.value);
                            searchStudents(e.target.value);
                          }}
                          placeholder="Search students by name or email..."
                          className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        {searchResults.length > 0 && (
                          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-48 overflow-y-auto">
                            {searchResults.map((student) => (
                              <button
                                key={student._id}
                                onClick={() => handleStudentSelect(student)}
                                className="cursor-target w-full text-left px-3 py-2 hover:bg-gray-100 transition"
                              >
                                <div className="text-sm font-medium text-gray-900">{student.name}</div>
                                <div className="text-xs text-gray-500">{student.email}</div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {selectedStudents.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedStudents.map((student) => (
                            <div
                              key={student._id}
                              className="flex items-center gap-2 px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-sm"
                            >
                              {student.name}
                              <button
                                onClick={() => handleStudentRemove(student._id)}
                                className="cursor-target hover:text-indigo-900"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Priority and Subject */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Priority</label>
                      <select
                        name="priority"
                        value={formData.priority}
                        onChange={handleInputChange}
                        className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Subject (Optional)</label>
                      <select
                        name="subject"
                        value={formData.subject}
                        onChange={handleInputChange}
                        className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">No subject</option>
                        {teacherSubjects.map((subject) => (
                          <option key={subject._id} value={subject._id}>{subject.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Expiry Date */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Expiry Date (Optional)</label>
                    <input
                      type="date"
                      name="expiresAt"
                      value={formData.expiresAt}
                      onChange={handleInputChange}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          {view !== 'list' && (
            <div className="border-t border-gray-200 p-4 bg-gray-50 flex justify-between">
              <button
                onClick={() => {
                  resetForm();
                  setView('list');
                }}
                disabled={loading}
                className="cursor-target px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-md transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="cursor-target flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {loading ? 'Sending...' : editingId ? 'Update' : 'Send'} Announcement
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
