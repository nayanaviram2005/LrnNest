import { Avatar, Sprite } from '../../components/PixelArt';
import { Spinner } from '../../components/kit';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, GraduationCap, School, UserCircle, ChevronRight, Edit2, Trash2, Save, AlertTriangle } from 'lucide-react';
import axios from 'axios';

const ManageUsers = () => {
  const navigate = useNavigate();
  const [personalStudents, setPersonalStudents] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [selectedCollege, setSelectedCollege] = useState(null);
  const [academicStudents, setAcademicStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    fetchPersonalStudents();
    fetchColleges();
  }, []);

  useEffect(() => {
    if (selectedCollege) {
      fetchCollegeUsers(selectedCollege);
    }
  }, [selectedCollege]);

  const fetchPersonalStudents = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/auth/users`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { role: 'student', accountType: 'personal' }
      });

      if (response.data.success) {
        setPersonalStudents(response.data.users);
      }
    } catch (err) {
      console.error('Error fetching personal students:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchColleges = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/academic/colleges`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        setColleges(response.data.colleges);
      }
    } catch (err) {
      console.error('Error fetching colleges:', err);
    }
  };

  const fetchCollegeUsers = async (collegeName) => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      // Fetch academic students
      const studentsResponse = await axios.get(`${API_URL}/auth/users`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { role: 'student', accountType: 'academic', college: collegeName }
      });

      if (studentsResponse.data.success) {
        setAcademicStudents(studentsResponse.data.users);
      }

      // Fetch teachers
      const teachersResponse = await axios.get(`${API_URL}/auth/users`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { role: 'teacher', college: collegeName }
      });

      if (teachersResponse.data.success) {
        setTeachers(teachersResponse.data.users);
      }
    } catch (err) {
      console.error('Error fetching college users:', err);
      setError('Failed to fetch users for this college');
    }
  };

  const handleEditClick = (user) => {
    setEditingUser(user._id);
    setEditFormData({
      name: user.name,
      email: user.email,
      role: user.role
    });
    setError('');
  };

  const handleCancelEdit = () => {
    setEditingUser(null);
    setEditFormData({});
  };

  const handleUpdateUser = async (userId) => {
    setActionLoading(true);
    setError('');
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.put(
        `${API_URL}/admin/users/${userId}`,
        editFormData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSuccessMessage('User updated successfully');
        setTimeout(() => setSuccessMessage(''), 3000);
        setEditingUser(null);
        setEditFormData({});
        // Refresh data
        fetchPersonalStudents();
        if (selectedCollege) {
          fetchCollegeUsers(selectedCollege);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (userId, currentStatus) => {
    setActionLoading(true);
    setError('');
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.put(
        `${API_URL}/admin/users/${userId}/toggle-status`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSuccessMessage(response.data.message);
        setTimeout(() => setSuccessMessage(''), 3000);
        // Refresh data
        fetchPersonalStudents();
        if (selectedCollege) {
          fetchCollegeUsers(selectedCollege);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle user status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    setActionLoading(true);
    setError('');
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.delete(
        `${API_URL}/admin/users/${userId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSuccessMessage('User deleted successfully');
        setTimeout(() => setSuccessMessage(''), 3000);
        setDeleteConfirm(null);
        // Refresh data
        fetchPersonalStudents();
        if (selectedCollege) {
          fetchCollegeUsers(selectedCollege);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setActionLoading(false);
    }
  };

  const renderUserActions = (user) => (
    <div className="flex items-center gap-2">
      <button
        onClick={() => handleEditClick(user)}
        className="cursor-target p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
        title="Edit user"
      >
        <Edit2 className="w-4 h-4" />
      </button>
      <button
        onClick={() => handleToggleStatus(user._id, user.isActive)}
        disabled={actionLoading}
        className={`cursor-target px-3 py-1 text-xs rounded-full transition ${
          user.isActive
            ? 'bg-green-100 text-green-700 hover:bg-green-200'
            : 'bg-red-100 text-red-700 hover:bg-red-200'
        } disabled:opacity-50`}
        title={user.isActive ? 'Deactivate user' : 'Activate user'}
      >
        {user.isActive ? 'Active' : 'Inactive'}
      </button>
      <button
        onClick={() => setDeleteConfirm(user._id)}
        className="cursor-target p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
        title="Delete user"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );

  const renderEditForm = (user) => (
    <div className="mt-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Name</label>
          <input
            type="text"
            value={editFormData.name || ''}
            onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            value={editFormData.email || ''}
            onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          onClick={handleCancelEdit}
          className="cursor-target px-4 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
        >
          Cancel
        </button>
        <button
          onClick={() => handleUpdateUser(user._id)}
          disabled={actionLoading}
          className="cursor-target px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition disabled:opacity-50 flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {actionLoading ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h2 className="flex items-center gap-3 text-3xl font-bold text-gray-900"><span className="border border-ink bg-mango p-2 text-ink shadow"><Sprite name="groups" className="h-8 w-8" /></span>Manage Users</h2>
            <p className="mt-2 text-gray-600">View and manage all user accounts by category</p>
          </div>
          <button
            onClick={() => navigate('/dashboard/admin')}
            className="cursor-target bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition"
          >
            Back to Dashboard
          </button>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            {error}
          </div>
        )}
        
        {successMessage && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded">
            {successMessage}
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-6">
              {/* Personal Student Accounts */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <div className="px-6 py-4 bg-blue-50 border-b flex items-center gap-3">
                <UserCircle className="w-6 h-6 text-blue-600" />
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Personal Student Accounts</h3>
                  <p className="text-sm text-gray-600">Students who created their own accounts</p>
                </div>
                <span className="ml-auto bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-semibold">
                  {personalStudents.length}
                </span>
              </div>
              <div className="divide-y">
                {personalStudents.length > 0 ? (
                  personalStudents.map((student) => (
                    <div key={student._id} className="px-6 py-4 hover:bg-gray-50 transition">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="flex items-center gap-2 font-semibold text-gray-900"><Avatar name={student.name} />{student.name}</p>
                          <p className="text-sm text-gray-600">{student.email}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            Joined: {new Date(student.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        {renderUserActions(student)}
                      </div>
                      {editingUser === student._id && renderEditForm(student)}
                    </div>
                  ))
                ) : (
                  <div className="px-6 py-8 text-center text-gray-500">No personal student accounts found</div>
                )}
              </div>
            </div>

            {/* Colleges with Accordion */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <div className="px-6 py-4 bg-green-50 border-b flex items-center gap-3">
                <School className="w-6 h-6 text-green-600" />
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Colleges</h3>
                  <p className="text-sm text-gray-600">Click to expand and view academic accounts</p>
                </div>
                <span className="ml-auto bg-green-600 text-white px-3 py-1 rounded-full text-sm font-semibold">
                  {colleges.length}
                </span>
              </div>
              <div className="divide-y">
                {colleges.length > 0 ? (
                  colleges.map((college) => (
                    <div key={college._id}>
                      {/* College Row */}
                      <button
                        onClick={() => setSelectedCollege(selectedCollege === college.name ? null : college.name)}
                        className="cursor-target w-full px-6 py-4 hover:bg-gray-50 transition text-left"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-gray-900">{college.name}</p>
                            <p className="text-sm text-gray-600">{college.address}</p>
                          </div>
                          <ChevronRight
                            className={`w-5 h-5 text-gray-400 transition-transform ${
                              selectedCollege === college.name ? 'rotate-90' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {/* Expanded Content - Academic Students and Teachers */}
                      {selectedCollege === college.name && (
                        <div className="bg-gray-50 border-t">
                          {/* Academic Students */}
                          <div className="px-6 py-4">
                            <div className="flex items-center gap-2 mb-3">
                              <Sprite name="cap" className="h-5 w-5 text-purple-600" />
                              <h4 className="font-semibold text-gray-900">Academic Students</h4>
                              <span className="bg-purple-600 text-white px-2 py-0.5 rounded-full text-xs font-semibold">
                                {academicStudents.length}
                              </span>
                            </div>
                            <div className="space-y-2">
                              {academicStudents.length > 0 ? (
                                academicStudents.map((student) => (
                                  <div key={student._id} className="bg-white border rounded-md px-4 py-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex-1">
                                        <p className="flex items-center gap-2 font-medium text-gray-900"><Avatar name={student.name} />{student.name}</p>
                                        <p className="text-sm text-gray-600">{student.email}</p>
                                      </div>
                                      {renderUserActions(student)}
                                    </div>
                                    {editingUser === student._id && renderEditForm(student)}
                                  </div>
                                ))
                              ) : (
                                <p className="text-center text-gray-500 py-4 text-sm">No academic students</p>
                              )}
                            </div>
                          </div>

                          {/* Teachers */}
                          <div className="px-6 py-4 border-t">
                            <div className="flex items-center gap-2 mb-3">
                              <Sprite name="groups" className="h-5 w-5 text-orange-600" />
                              <h4 className="font-semibold text-gray-900">Teachers</h4>
                              <span className="bg-orange-600 text-white px-2 py-0.5 rounded-full text-xs font-semibold">
                                {teachers.length}
                              </span>
                            </div>
                            <div className="space-y-2">
                              {teachers.length > 0 ? (
                                teachers.map((teacher) => (
                                  <div key={teacher._id} className="bg-white border rounded-md px-4 py-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex-1">
                                        <p className="flex items-center gap-2 font-medium text-gray-900"><Avatar name={teacher.name} />{teacher.name}</p>
                                        <p className="text-sm text-gray-600">{teacher.email}</p>
                                      </div>
                                      {renderUserActions(teacher)}
                                    </div>
                                    {editingUser === teacher._id && renderEditForm(teacher)}
                                  </div>
                                ))
                              ) : (
                                <p className="text-center text-gray-500 py-4 text-sm">No teachers</p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="px-6 py-8 text-center text-gray-500">No colleges registered</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-red-100 rounded-full">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Delete User</h3>
                <p className="text-sm text-gray-600">This action cannot be undone</p>
              </div>
            </div>
            <p className="text-gray-700 mb-6">
              Are you sure you want to delete this user? All their data will be permanently removed.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                disabled={actionLoading}
                className="cursor-target px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteUser(deleteConfirm)}
                disabled={actionLoading}
                className="cursor-target px-4 py-2 text-white bg-red-600 rounded-lg hover:bg-red-700 transition disabled:opacity-50 flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {actionLoading ? 'Deleting...' : 'Delete User'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageUsers;
