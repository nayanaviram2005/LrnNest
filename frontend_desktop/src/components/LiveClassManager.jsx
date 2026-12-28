import { useState, useEffect } from 'react';
import { X, Video, Calendar, Clock, Users, Play, Square, Trash2, Plus } from 'lucide-react';
import axios from 'axios';
import { Link } from 'react-router-dom';

export function LiveClassManager({ isOpen, onClose, sections = [], subjects = [] }) {
  const [view, setView] = useState('list'); // 'list' or 'create' or 'details'
  const [liveClasses, setLiveClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    subject: '',
    section: '',
    scheduledStartTime: '',
    scheduledEndTime: '',
    roomConfig: {
      maxParticipants: 50,
      allowScreenShare: true,
      allowChat: true,
      recordSession: false
    }
  });
  const [selectedClass, setSelectedClass] = useState(null);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    if (isOpen) {
      fetchLiveClasses();
    }
  }, [isOpen]);

  const fetchLiveClasses = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/live-class/teacher`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setLiveClasses(response.data.liveClasses);
      }
    } catch (err) {
      console.error('Error fetching live classes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name.startsWith('roomConfig.')) {
      const configKey = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        roomConfig: {
          ...prev.roomConfig,
          [configKey]: type === 'checkbox' ? checked : type === 'number' ? parseInt(value) : value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : value
      }));
    }
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      setError('');

      if (!formData.title || !formData.subject || !formData.section || !formData.scheduledStartTime || !formData.scheduledEndTime) {
        setError('Please fill all required fields');
        return;
      }

      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/live-class`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        fetchLiveClasses();
        resetForm();
        setView('list');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create live class');
    } finally {
      setLoading(false);
    }
  };

  const startClass = async (classId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/live-class/${classId}/start`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        fetchLiveClasses();
        alert('Live class started! Students will be notified.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to start class');
    }
  };

  const endClass = async (classId) => {
    if (!window.confirm('Are you sure you want to end this live class?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/live-class/${classId}/end`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        fetchLiveClasses();
        const { attendance } = response.data;
        alert(`Class ended. ${attendance.presentCount} out of ${attendance.totalStudents} students attended.`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to end class');
    }
  };

  const deleteClass = async (classId) => {
    if (!window.confirm('Are you sure you want to delete/cancel this class?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${API_URL}/live-class/${classId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchLiveClasses();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete class');
    }
  };

  const viewAttendance = async (classId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/live-class/${classId}/attendance`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSelectedClass(response.data.attendance);
        setView('details');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch attendance');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      subject: '',
      section: '',
      scheduledStartTime: '',
      scheduledEndTime: '',
      roomConfig: {
        maxParticipants: 50,
        allowScreenShare: true,
        allowChat: true,
        recordSession: false
      }
    });
    setError('');
  };

  const handleClose = () => {
    if (!loading) {
      resetForm();
      setView('list');
      setSelectedClass(null);
      onClose();
    }
  };

  const getStatusBadge = (liveClass) => {
    const statusColors = {
      scheduled: 'bg-blue-100 text-blue-700',
      live: 'bg-green-100 text-green-700',
      ended: 'bg-gray-100 text-gray-700',
      cancelled: 'bg-red-100 text-red-700'
    };

    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${statusColors[liveClass.status]}`}>
        {liveClass.status.toUpperCase()}
      </span>
    );
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={handleClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-purple-600 to-pink-600">
            <div className="flex items-center gap-3">
              <Video className="w-6 h-6 text-white" />
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {view === 'list' ? 'Live Classes' : view === 'create' ? 'Schedule Live Class' : 'Attendance Details'}
                </h2>
                <p className="text-sm text-purple-100">
                  {view === 'list' ? 'Manage your live sessions' : view === 'create' ? 'Create a new live class' : selectedClass?.classTitle}
                </p>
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

            {view === 'list' ? (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">Your Live Classes</h3>
                  <button
                    onClick={() => setView('create')}
                    className="cursor-target flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition"
                  >
                    <Plus className="w-4 h-4" />
                    Schedule Class
                  </button>
                </div>

                {loading ? (
                  <div className="text-center py-12 text-gray-500">Loading...</div>
                ) : liveClasses.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <Video className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No live classes scheduled</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {liveClasses.map((liveClass) => (
                      <div
                        key={liveClass._id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium text-gray-900">{liveClass.title}</h4>
                              {getStatusBadge(liveClass)}
                            </div>
                            {liveClass.description && (
                              <p className="text-sm text-gray-600 mb-2">{liveClass.description}</p>
                            )}
                            <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                              <div className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                {new Date(liveClass.scheduledStartTime).toLocaleDateString()}
                              </div>
                              <div className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                {new Date(liveClass.scheduledStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                {' - '}
                                {new Date(liveClass.scheduledEndTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                              <div className="flex items-center gap-1">
                                <Users className="w-4 h-4" />
                                {liveClass.subject?.name} - Section {liveClass.section?.name}
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2 ml-4">
                            {liveClass.status === 'scheduled' && (
                              <>
                                <button
                                  onClick={() => startClass(liveClass._id)}
                                  className="cursor-target p-2 text-green-600 hover:bg-green-50 rounded-md transition"
                                  title="Start Class"
                                >
                                  <Play className="w-5 h-5" />
                                </button>
                                <button
                                  onClick={() => deleteClass(liveClass._id)}
                                  className="cursor-target p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition"
                                  title="Delete"
                                >
                                  <Trash2 className="w-5 h-5" />
                                </button>
                              </>
                            )}
                            {liveClass.status === 'live' && (
                              <Link to={`/room/class/${liveClass._id}`} onClick={onClose} className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 flex items-center gap-1">
                                <Video className="w-4 h-4" />
                                Join video room
                              </Link>
                            )}
                            {liveClass.status === 'live' && (
                              <button
                                onClick={() => endClass(liveClass._id)}
                                className="cursor-target px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 transition flex items-center gap-1"
                              >
                                <Square className="w-4 h-4" />
                                End Class
                              </button>
                            )}
                            {liveClass.status === 'ended' && (
                              <button
                                onClick={() => viewAttendance(liveClass._id)}
                                className="cursor-target px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition"
                              >
                                View Attendance
                              </button>
                            )}
                          </div>
                        </div>

                        {liveClass.status === 'live' && (
                          <div className="mt-3 p-3 bg-green-50 rounded-md">
                            <p className="text-sm text-green-700 font-medium">
                              🔴 Class is currently live with {liveClass.attendees?.length || 0} participants
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'create' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Title *</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="e.g., Introduction to Data Structures"
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Brief description of the class"
                    rows={3}
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Subject *</label>
                    <select
                      name="subject"
                      value={formData.subject}
                      onChange={handleInputChange}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="">Select subject</option>
                      {subjects.map((subject) => (
                        <option key={subject.id || subject._id} value={subject.id || subject._id}>{subject.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Section *</label>
                    <select
                      name="section"
                      value={formData.section}
                      onChange={handleInputChange}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="">Select section</option>
                      {sections.map((section) => (
                        <option key={section.id} value={section.id}>
                          Section {section.name} - {section.branch}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Start Time *</label>
                    <input
                      type="datetime-local"
                      name="scheduledStartTime"
                      value={formData.scheduledStartTime}
                      onChange={handleInputChange}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">End Time *</label>
                    <input
                      type="datetime-local"
                      name="scheduledEndTime"
                      value={formData.scheduledEndTime}
                      onChange={handleInputChange}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <div className="border-t pt-4">
                  <h4 className="font-medium text-gray-900 mb-3">Room Settings</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Max Participants</label>
                      <input
                        type="number"
                        name="roomConfig.maxParticipants"
                        value={formData.roomConfig.maxParticipants}
                        onChange={handleInputChange}
                        min="1"
                        max="100"
                        className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="cursor-target flex items-center">
                        <input
                          type="checkbox"
                          name="roomConfig.allowScreenShare"
                          checked={formData.roomConfig.allowScreenShare}
                          onChange={handleInputChange}
                          className="cursor-target w-4 h-4 text-purple-600 rounded"
                        />
                        <span className="ml-2 text-sm text-gray-700">Allow Screen Share</span>
                      </label>
                      <label className="cursor-target flex items-center">
                        <input
                          type="checkbox"
                          name="roomConfig.allowChat"
                          checked={formData.roomConfig.allowChat}
                          onChange={handleInputChange}
                          className="cursor-target w-4 h-4 text-purple-600 rounded"
                        />
                        <span className="ml-2 text-sm text-gray-700">Allow Chat</span>
                      </label>
                      <label className="cursor-target flex items-center">
                        <input
                          type="checkbox"
                          name="roomConfig.recordSession"
                          checked={formData.roomConfig.recordSession}
                          onChange={handleInputChange}
                          className="cursor-target w-4 h-4 text-purple-600 rounded"
                        />
                        <span className="ml-2 text-sm text-gray-700">Record Session</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                {selectedClass && (
                  <div>
                    <div className="grid grid-cols-3 gap-4 mb-6">
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="text-sm text-gray-600">Total Attendees</div>
                        <div className="text-2xl font-bold text-gray-900">{selectedClass.totalAttendees}</div>
                      </div>
                      <div className="bg-green-50 p-4 rounded-lg">
                        <div className="text-sm text-gray-600">Present</div>
                        <div className="text-2xl font-bold text-green-700">{selectedClass.presentCount}</div>
                      </div>
                      <div className="bg-red-50 p-4 rounded-lg">
                        <div className="text-sm text-gray-600">Absent</div>
                        <div className="text-2xl font-bold text-red-700">{selectedClass.totalAttendees - selectedClass.presentCount}</div>
                      </div>
                    </div>

                    <h4 className="font-medium text-gray-900 mb-3">Attendance List</h4>
                    <div className="space-y-2">
                      {selectedClass.attendees.map((attendee, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                          <div>
                            <div className="font-medium text-gray-900">{attendee.student?.name}</div>
                            <div className="text-sm text-gray-500">{attendee.student?.email}</div>
                          </div>
                          <div className="text-right">
                            <div className={`text-sm font-medium ${attendee.isPresent ? 'text-green-600' : 'text-red-600'}`}>
                              {attendee.isPresent ? 'Present' : 'Absent'}
                            </div>
                            <div className="text-xs text-gray-500">{attendee.duration} minutes</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                  setSelectedClass(null);
                }}
                disabled={loading}
                className="cursor-target px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-md transition disabled:opacity-50"
              >
                {view === 'create' ? 'Cancel' : 'Back'}
              </button>
              {view === 'create' && (
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="cursor-target flex items-center gap-2 px-6 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition disabled:opacity-50"
                >
                  <Calendar className="w-4 h-4" />
                  {loading ? 'Scheduling...' : 'Schedule Class'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
