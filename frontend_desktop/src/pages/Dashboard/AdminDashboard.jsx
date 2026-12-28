import { Sprite } from '../../components/PixelArt';
import { Spinner } from '../../components/kit';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ChirpGPT from '../../components/ChirpGPT';
import { CreateTeacherModal } from '../../components/CreateTeacherModal';
import { CreateAcademicModal } from '../../components/CreateAcademicModal';
import axios from 'axios';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [showAcademicModal, setShowAcademicModal] = useState(false);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/admin/stats`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.data.success) {
        setStats(response.data.stats);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch statistics');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="flex items-center gap-3 text-3xl font-bold text-gray-900"><span className="border border-ink bg-mango p-2 text-ink shadow"><Sprite name="shield" className="h-8 w-8" /></span>Admin Dashboard</h2>
          <p className="mt-2 text-gray-600">System administration and user management</p>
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
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Total Users</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.totalUsers || 0}<Sprite name="owl" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">Platform wide</p>
              </div>

              <div className="cursor-target bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Teachers</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.teachersCount || 0}<Sprite name="cap" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">Active educators</p>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Students</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.studentsCount || 0}<Sprite name="book" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">Total learners</p>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Admins</h3>
                <p className="flex items-center justify-between gap-2 font-tag text-2xl text-gray-900">{stats?.adminsCount || 0}<Sprite name="shield" className="h-9 w-9 text-primary-600" /></p>
                <p className="text-sm text-gray-600 mt-1">System admins</p>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900">User Management</h3>
                </div>
                <div className="p-6 space-y-3">
                  <button
                    onClick={() => navigate('/admin/colleges')}
                    className="cursor-target w-full bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition"
                  >
                    Manage Colleges
                  </button>
                  <button
                    onClick={() => navigate('/admin/users')}
                    className="cursor-target w-full bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition"
                  >
                    Manage Users
                  </button>
                  <button
                    onClick={() => setShowAcademicModal(true)}
                    className="cursor-target w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition"
                  >
                    Create Academic Account
                  </button>
                  <button
                    onClick={() => setShowTeacherModal(true)}
                    className="cursor-target w-full bg-orange-600 text-white px-4 py-2 rounded-md hover:bg-orange-700 transition"
                  >
                    Create Teacher Account
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900">System Overview</h3>
                </div>
                <div className="p-6">
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Active Users</span>
                      <span className="font-semibold text-green-600">{stats?.activeUsers || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Inactive Users</span>
                      <span className="font-semibold text-gray-400">{stats?.inactiveUsers || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Personal Students</span>
                      <span className="font-semibold">{stats?.personalStudentsCount || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Academic Students</span>
                      <span className="font-semibold">{stats?.academicStudentsCount || 0}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create Teacher Modal */}
      <CreateTeacherModal
        isOpen={showTeacherModal}
        onClose={() => setShowTeacherModal(false)}
        onCreated={() => fetchStats()}
      />

      {/* Create Academic Modal */}
      <CreateAcademicModal
        isOpen={showAcademicModal}
        onClose={() => setShowAcademicModal(false)}
        onCreated={() => fetchStats()}
      />

      {/* ChirpGPT Chatbot */}
      <ChirpGPT 
        context={{
          currentPage: 'Admin Dashboard',
          totalUsers: stats?.totalUsers,
          teachersCount: stats?.teachersCount,
          studentsCount: stats?.studentsCount
        }} 
      />
    </div>
  );
};

export default AdminDashboard;
