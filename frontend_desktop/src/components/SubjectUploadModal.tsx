import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, Upload, List, CheckCircle, Loader } from 'lucide-react';
import axios from 'axios';

interface ParsedSubject {
  name: string;
  code: string;
  description?: string;
}

interface SubjectUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  academicYearId: string;
  branchId: string;
  onCreated?: () => void;
}

export function SubjectUploadModal({ isOpen, onClose, academicYearId, branchId, onCreated }: SubjectUploadModalProps) {
  const [formData, setFormData] = useState({ name: '', code: '', description: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const resetState = () => {
    setFormData({ name: '', code: '', description: '' });
    setLoading(false);
    setError('');
    setSuccess('');
  };

  const handleClose = () => {
    if (!loading) {
      resetState();
      onClose();
    }
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.code) {
      setError('Please enter subject name and code');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.post(`${API_URL}/academic/subjects`, {
        name: formData.name,
        code: formData.code,
        description: formData.description,
        academicYear: academicYearId,
        branch: branchId
      }, { headers: { Authorization: `Bearer ${token}` } });

      if (response.data.success) {
        setSuccess('Subject created successfully');
        onCreated?.();
        setTimeout(handleClose, 1000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create subject');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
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
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary-100 rounded-lg">
                    <FileText className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">Add Subject</h2>
                    <p className="text-sm text-gray-600">Enter the subject details below</p>
                  </div>
                </div>
                <button onClick={handleClose} className="cursor-target p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Subject Form */}
              <div className="p-6 space-y-4">
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">{error}</div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Subject Name</label>
                    <input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="Data Structures"
                      disabled={loading}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Subject Code</label>
                    <input
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                      className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="CS201"
                      disabled={loading}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    rows={3}
                    placeholder="Brief description"
                    disabled={loading}
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button onClick={handleClose} disabled={loading} className="cursor-target px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-md transition disabled:opacity-50">Cancel</button>
                  <button onClick={handleSubmit} disabled={loading} className="cursor-target px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-md transition disabled:opacity-50">
                    {loading ? 'Adding...' : 'Add Subject'}
                  </button>
                </div>
              </div>

              {success && (
                <div className="px-6 pb-6 -mt-4">
                  <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> {success}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
