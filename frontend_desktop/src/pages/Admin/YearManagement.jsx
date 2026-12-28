import { Sprite } from '../../components/PixelArt';
import { Spinner } from '../../components/kit';
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';

const YearManagement = () => {
  const navigate = useNavigate();
  const { branchId } = useParams();
  const [branch, setBranch] = useState(null);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    year: 1,
    numberOfSections: 1
  });

  useEffect(() => {
    fetchBranch();
    fetchYears();
  }, [branchId]);

  const fetchBranch = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/academic/branches/${branchId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.data.success) {
        setBranch(response.data.branch);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch branch');
    }
  };

  const fetchYears = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/academic/years/branch/${branchId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.data.success) {
        setYears(response.data.academicYears);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch years');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.post(`${API_URL}/academic/years`, {
        ...formData,
        branch: branchId
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.data.success) {
        setYears([...years, response.data.academicYear]);
        setShowForm(false);
        setFormData({
          year: 1,
          numberOfSections: 1
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create academic year');
    }
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h2 className="flex items-center gap-3 text-3xl font-bold text-gray-900"><span className="border border-ink bg-mango p-2 text-ink shadow"><Sprite name="courses" className="h-8 w-8" /></span>Academic Year Management</h2>
            <p className="mt-2 text-gray-600">
              {branch ? `Managing years for ${branch.name} (${branch.code})` : 'Loading...'}
            </p>
          </div>
          <div className="space-x-2">
            <button
              onClick={() => navigate(`/admin/branches/${branch?.college}`)}
              className="cursor-target bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition"
            >
              Back to Branches
            </button>
            <button
              onClick={() => setShowForm(!showForm)}
              className="cursor-target bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition"
            >
              {showForm ? 'Cancel' : 'Add Year'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {showForm && (
          <div className="mb-8 bg-white rounded-lg shadow p-6">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">Add New Academic Year</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Year *
                  </label>
                  <select
                    name="year"
                    value={formData.year}
                    onChange={handleInputChange}
                    required
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  >
                    <option value={1}>1st Year</option>
                    <option value={2}>2nd Year</option>
                    <option value={3}>3rd Year</option>
                    <option value={4}>4th Year</option>
                    <option value={5}>5th Year</option>
                    <option value={6}>6th Year</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Number of Sections *
                  </label>
                  <input
                    type="number"
                    name="numberOfSections"
                    value={formData.numberOfSections}
                    onChange={handleInputChange}
                    min="1"
                    max="26"
                    required
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Sections will be auto-created (A, B, C, etc.)
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="cursor-target bg-primary-600 text-white px-6 py-2 rounded-md hover:bg-primary-700 transition"
                >
                  Create Year & Sections
                </button>
              </div>
            </form>
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {years.length > 0 ? (
              years.map((year) => (
                <div key={year._id} className="cursor-target bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-gray-900">
                      Year {year.year}
                    </h3>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      year.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {year.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  
                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Sections:</span>
                      <span className="font-semibold text-gray-900">{year.numberOfSections}</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Sections: {Array.from({ length: year.numberOfSections }, (_, i) => 
                        String.fromCharCode(65 + i)
                      ).join(', ')}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      onClick={() => navigate(`/admin/subjects/${year._id}`)}
                      className="cursor-target w-full bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 transition text-sm"
                    >
                      Manage Subjects
                    </button>
                    <button
                      onClick={() => navigate(`/admin/sections/${year._id}`)}
                      className="cursor-target w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition text-sm"
                    >
                      View Sections
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full text-center py-12 text-gray-500">
                No academic years found. Create one to get started.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default YearManagement;
