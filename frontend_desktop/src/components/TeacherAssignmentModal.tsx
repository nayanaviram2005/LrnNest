import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, CheckCircle, Loader } from 'lucide-react';
import axios from 'axios';

interface Teacher {
  _id: string;
  name: string;
  email: string;
}

interface Module {
  _id: string;
  moduleNumber: number;
  title: string;
  assignedTeacher?: {
    _id: string;
    name: string;
    email: string;
  };
}

interface TeacherAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  syllabusId: string;
  moduleId: string;
  moduleName: string;
  currentTeacher?: Teacher;
  onAssignSuccess?: () => void;
}

export function TeacherAssignmentModal({
  isOpen,
  onClose,
  syllabusId,
  moduleId,
  moduleName,
  currentTeacher,
  onAssignSuccess
}: TeacherAssignmentModalProps) {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(currentTeacher?._id || '');
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchTeachers();
    }
  }, [isOpen]);

  const fetchTeachers = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/admin/teachers`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        setTeachers(response.data.users || []);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch teachers');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedTeacherId) {
      setError('Please select a teacher');
      return;
    }

    setAssigning(true);
    setError('');

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.put(
        `${API_URL}/syllabus/${syllabusId}/modules/${moduleId}/assign-teacher`,
        { teacherId: selectedTeacherId },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSuccess(true);
        setTimeout(() => {
          onAssignSuccess?.();
          onClose();
          setSuccess(false);
        }, 1500);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to assign teacher');
    } finally {
      setAssigning(false);
    }
  };

  const handleClose = () => {
    if (!assigning) {
      onClose();
      setError('');
      setSuccess(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary-100 rounded-lg">
                    <User className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">Assign Teacher</h2>
                    <p className="text-sm text-gray-600">{moduleName}</p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  disabled={assigning}
                  className="cursor-target p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="p-6">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm"
                  >
                    {error}
                  </motion.div>
                )}

                {success && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center justify-center py-8"
                  >
                    <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
                    <p className="text-lg font-medium text-gray-900">Teacher assigned successfully!</p>
                  </motion.div>
                )}

                {!success && (
                  <>
                    {loading ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader className="w-8 h-8 animate-spin text-primary-600" />
                      </div>
                    ) : (
                      <>
                        {currentTeacher && (
                          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                            <p className="text-sm text-blue-900">
                              <span className="font-medium">Currently assigned:</span> {currentTeacher.name}
                            </p>
                          </div>
                        )}

                        <label htmlFor="teacher-select" className="block text-sm font-medium text-gray-700 mb-2">
                          Select Teacher
                        </label>

                        {teachers.length === 0 ? (
                          <div className="text-center py-8 text-gray-500">
                            <User className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                            <p>No teachers available</p>
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-64 overflow-y-auto">
                            {teachers.map((teacher) => (
                              <label
                                key={teacher._id}
                                className={`cursor-target flex items-center p-3 border rounded-lg transition-all ${
                                  selectedTeacherId === teacher._id
                                    ? 'border-primary-500 bg-primary-50'
                                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="teacher"
                                  value={teacher._id}
                                  checked={selectedTeacherId === teacher._id}
                                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                                  className="cursor-target w-4 h-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                                />
                                <div className="ml-3">
                                  <p className="font-medium text-gray-900">{teacher.name}</p>
                                  <p className="text-sm text-gray-600">{teacher.email}</p>
                                </div>
                              </label>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>

              {/* Footer */}
              {!success && !loading && teachers.length > 0 && (
                <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200 bg-gray-50">
                  <button
                    onClick={handleClose}
                    disabled={assigning}
                    className="cursor-target px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-md transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAssign}
                    disabled={assigning || !selectedTeacherId}
                    className="cursor-target px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-md transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {assigning && <Loader className="w-4 h-4 animate-spin" />}
                    {assigning ? 'Assigning...' : 'Assign Teacher'}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
