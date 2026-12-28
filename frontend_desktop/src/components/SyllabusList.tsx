import { useState, useEffect } from 'react';
import { FileText, Download, Trash2, Loader } from 'lucide-react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { ModuleAccordion } from './ui/module-accordion';
import { motion, AnimatePresence } from 'framer-motion';

interface SyllabusListProps {
  subjectId?: string;
  accountType?: 'personal' | 'academic';
  showTeacherAssignment?: boolean;
  onTeacherAssign?: (syllabusId: string, moduleId: string) => void;
  refreshTrigger?: number;
}

export function SyllabusList({
  subjectId,
  accountType,
  showTeacherAssignment = false,
  onTeacherAssign,
  refreshTrigger
}: SyllabusListProps) {
  const [syllabi, setSyllabi] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSyllabus, setExpandedSyllabus] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSyllabi();
  }, [subjectId, accountType, refreshTrigger]);

  const fetchSyllabi = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      let url = `${API_URL}/syllabus/my-syllabi`;
      if (subjectId) {
        url = `${API_URL}/syllabus/subject/${subjectId}`;
      }

      const params = accountType ? { accountType } : {};

      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
        params
      });

      if (response.data.success) {
        setSyllabi(response.data.syllabi);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch syllabi');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (syllabusId: string, filename: string) => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const response = await axios.get(`${API_URL}/syllabus/${syllabusId}/download`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err: any) {
      setError('Failed to download syllabus');
    }
  };

  const handleDelete = async (syllabusId: string) => {
    if (!confirm('Are you sure you want to delete this syllabus?')) return;

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      await axios.delete(`${API_URL}/syllabus/${syllabusId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setSyllabi(syllabi.filter(s => s._id !== syllabusId));
    } catch (err: any) {
      setError('Failed to delete syllabus');
    }
  };

  const toggleSyllabus = (syllabusId: string) => {
    setExpandedSyllabus(expandedSyllabus === syllabusId ? null : syllabusId);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md">
        {error}
      </div>
    );
  }

  if (syllabi.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
        <p>No syllabi uploaded yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {syllabi.map((syllabus) => (
        <div
          key={syllabus._id}
          className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden"
        >
          {/* Syllabus Header */}
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3 flex-1">
                <div className="p-2 bg-primary-100 rounded-lg">
                  <FileText className="w-5 h-5 text-primary-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900">{syllabus.title}</h3>
                  <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
                    <span>{syllabus.filename}</span>
                    <span>•</span>
                    <span>{Math.round(syllabus.fileSize / 1024)} KB</span>
                    {syllabus.subject && (
                      <>
                        <span>•</span>
                        <span>{syllabus.subject.name}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-2">
                    {syllabus.parseStatus === 'pending' && (
                      <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full">
                        Pending
                      </span>
                    )}
                    {syllabus.parseStatus === 'parsing' && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full flex items-center gap-1 w-fit">
                        <Loader className="w-3 h-3 animate-spin" />
                        Parsing...
                      </span>
                    )}
                    {syllabus.parseStatus === 'completed' && (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                        {syllabus.modules.length} modules parsed
                      </span>
                    )}
                    {syllabus.parseStatus === 'failed' && (
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                        Could not split: {syllabus.parseError || 'unreadable PDF'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {syllabus.parseStatus === 'completed' && (
                  <Link to={`/study/${syllabus._id}`} className="rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700">
                    Study
                  </Link>
                )}
                <button
                  onClick={() => handleDownload(syllabus._id, syllabus.filename)}
                  className="cursor-target p-2 text-gray-600 hover:text-primary-600 hover:bg-gray-100 rounded-md transition"
                  title="Download PDF"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(syllabus._id)}
                  className="cursor-target p-2 text-gray-600 hover:text-red-600 hover:bg-gray-100 rounded-md transition"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                {syllabus.parseStatus === 'completed' && syllabus.modules.length > 0 && (
                  <button
                    onClick={() => toggleSyllabus(syllabus._id)}
                    className="cursor-target px-3 py-1 text-sm font-medium text-primary-600 hover:bg-primary-50 rounded-md transition"
                  >
                    {expandedSyllabus === syllabus._id ? 'Hide' : 'View'} Modules
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Modules Section */}
          <AnimatePresence>
            {expandedSyllabus === syllabus._id && syllabus.modules.length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden"
              >
                <div className="p-4 bg-gray-50">
                  <ModuleAccordion
                    modules={syllabus.modules}
                    showTeacherAssignment={showTeacherAssignment}
                    onTeacherAssign={(moduleId) => onTeacherAssign?.(syllabus._id, moduleId)}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
