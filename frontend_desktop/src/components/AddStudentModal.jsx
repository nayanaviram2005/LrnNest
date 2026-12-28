import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, UserPlus, Users, CheckCircle, Search } from 'lucide-react';
import { CreateAcademicModal } from './CreateAcademicModal';
import axios from 'axios';

export function AddStudentModal({ isOpen, onClose, section, onStudentAdded }) {
  const [mode, setMode] = useState(null); // 'create' or 'existing'
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (isOpen && mode === 'existing') {
      fetchAcademicStudents();
    }
  }, [isOpen, mode]);

  useEffect(() => {
    if (searchQuery) {
      const filtered = students.filter(student =>
        student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.email.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredStudents(filtered);
    } else {
      setFilteredStudents(students);
    }
  }, [searchQuery, students]);

  const fetchAcademicStudents = async () => {
    setLoading(true);
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/auth/users`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { role: 'student', accountType: 'academic' }
      });

      if (response.data.success) {
        setStudents(response.data.users);
        setFilteredStudents(response.data.users);
      }
    } catch (err) {
      setError('Failed to fetch students');
    } finally {
      setLoading(false);
    }
  };

  const handleAddExistingStudent = async (studentId) => {
    setLoading(true);
    setError('');
    
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      await axios.post(
        `${API_URL}/academic/assignments/students`,
        {
          student: studentId,
          section: section._id
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setSuccess('Student added to section successfully');
      onStudentAdded?.();
      setTimeout(() => {
        handleClose();
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add student to section');
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setMode(null);
    setSearchQuery('');
    setError('');
    setSuccess('');
  };

  const handleClose = () => {
    if (!loading) {
      resetState();
      onClose();
    }
  };

  const handleCreateNew = () => {
    setShowCreateModal(true);
  };

  const handleCreateModalClose = () => {
    setShowCreateModal(false);
    // Don't close parent modal, return to mode selection
  };

  const handleStudentCreated = () => {
    setSuccess('Student created and added to section');
    onStudentAdded?.();
    setTimeout(() => {
      setShowCreateModal(false);
      handleClose();
    }, 1000);
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && !showCreateModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 bg-black/50 z-50"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <UserPlus className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-gray-900">Add Student</h2>
                      <p className="text-sm text-gray-600">Section {section?.name}</p>
                    </div>
                  </div>
                  <button onClick={handleClose} className="cursor-target p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto">
                  {!mode ? (
                    /* Mode Selection */
                    <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <button
                        onClick={handleCreateNew}
                        className="cursor-target border-2 border-gray-200 rounded-lg p-6 hover:border-green-500 hover:bg-green-50 transition text-left"
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <UserPlus className="w-6 h-6 text-green-600" />
                          <h3 className="font-semibold text-gray-900">Create New Student</h3>
                        </div>
                        <p className="text-sm text-gray-600">Create a new academic student account and add to this section</p>
                      </button>

                      <button
                        onClick={() => setMode('existing')}
                        className="cursor-target border-2 border-gray-200 rounded-lg p-6 hover:border-blue-500 hover:bg-blue-50 transition text-left"
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <Users className="w-6 h-6 text-blue-600" />
                          <h3 className="font-semibold text-gray-900">Add Existing Student</h3>
                        </div>
                        <p className="text-sm text-gray-600">Select from existing academic student accounts</p>
                      </button>
                    </div>
                  ) : (
                    /* Existing Students List */
                    <div className="p-6">
                      {error && (
                        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">{error}</div>
                      )}
                      
                      {success && (
                        <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                          <CheckCircle className="w-4 h-4" /> {success}
                        </div>
                      )}

                      {/* Search Bar */}
                      <div className="mb-4">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by name or email..."
                            className="cursor-target w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                          />
                        </div>
                      </div>

                      {/* Students List */}
                      {loading ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                        </div>
                      ) : filteredStudents.length > 0 ? (
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {filteredStudents.map((student) => (
                            <div key={student._id} className="border rounded-md p-4 hover:bg-gray-50 transition">
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="font-medium text-gray-900">{student.name}</p>
                                  <p className="text-sm text-gray-600">{student.email}</p>
                                  {student.college && (
                                    <p className="text-xs text-gray-500 mt-1">{student.college}</p>
                                  )}
                                </div>
                                <button
                                  onClick={() => handleAddExistingStudent(student._id)}
                                  disabled={loading}
                                  className="cursor-target px-4 py-2 text-sm font-medium bg-green-600 text-white rounded-md hover:bg-green-700 transition disabled:opacity-50"
                                >
                                  Add
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-center text-gray-500 py-8">No academic students found</p>
                      )}

                      <div className="mt-4 flex justify-start">
                        <button
                          onClick={() => setMode(null)}
                          className="cursor-target px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-md transition"
                        >
                          Back
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Create Student Modal */}
      <CreateAcademicModal
        isOpen={showCreateModal}
        onClose={handleCreateModalClose}
        onCreated={handleStudentCreated}
        section={section}
      />
    </>
  );
}
