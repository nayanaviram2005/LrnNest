import { useState, useRef } from 'react';
import { Upload, FileText, Loader, CheckCircle, XCircle } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

interface SyllabusUploadProps {
  subjectId?: string;
  branchId?: string;
  yearId?: string;
  section?: string;
  accountType: 'personal' | 'academic';
  onUploadComplete?: (syllabus: any) => void;
}

export function SyllabusUpload({
  subjectId,
  branchId,
  yearId,
  section,
  accountType,
  onUploadComplete
}: SyllabusUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type !== 'application/pdf') {
        setError('Only PDF files are allowed');
        return;
      }
      if (selectedFile.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB');
        return;
      }
      setFile(selectedFile);
      setTitle(selectedFile.name.replace('.pdf', ''));
      setError('');
      setUploadStatus('idle');
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file');
      return;
    }

    if (accountType === 'academic' && !subjectId) {
      setError('Subject is required for academic syllabi');
      return;
    }

    setUploading(true);
    setUploadStatus('uploading');
    setError('');

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const formData = new FormData();
      formData.append('syllabus', file);
      formData.append('title', title);
      formData.append('accountType', accountType);
      
      if (accountType === 'academic') {
        formData.append('subjectId', subjectId!);
        if (branchId) formData.append('branchId', branchId);
        if (yearId) formData.append('yearId', yearId);
        if (section) formData.append('section', section);
      }

      const response = await axios.post(`${API_URL}/syllabus/upload`, formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const progress = progressEvent.total
            ? Math.round((progressEvent.loaded * 100) / progressEvent.total)
            : 0;
          setUploadProgress(progress);
        }
      });

      if (response.data.success) {
        setUploadStatus('success');
        setFile(null);
        setTitle('');
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        onUploadComplete?.(response.data.syllabus);
        
        // Reset after 2 seconds
        setTimeout(() => {
          setUploadStatus('idle');
          setUploadProgress(0);
        }, 2000);
      }
    } catch (err: any) {
      setUploadStatus('error');
      setError(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <FileText className="w-5 h-5 text-primary-600" />
        Upload Syllabus PDF
      </h3>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm"
        >
          {error}
        </motion.div>
      )}

      <div className="space-y-4">
        {/* File Input */}
        <div>
          <label
            htmlFor="syllabus-file"
            className="cursor-target block w-full border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-primary-400 transition-colors"
          >
            <Upload className="w-10 h-10 text-gray-400 mx-auto mb-2" />
            <span className="block text-sm text-gray-600">
              {file ? file.name : 'Click to select PDF file'}
            </span>
            <span className="block text-xs text-gray-500 mt-1">
              Maximum file size: 10MB
            </span>
            <input
              ref={fileInputRef}
              id="syllabus-file"
              type="file"
              accept="application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>
        </div>

        {/* Title Input */}
        {file && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <label htmlFor="syllabus-title" className="block text-sm font-medium text-gray-700 mb-1">
              Syllabus Title
            </label>
            <input
              id="syllabus-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Enter syllabus title"
            />
          </motion.div>
        )}

        {/* Upload Progress */}
        <AnimatePresence>
          {uploadStatus !== 'idle' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-2"
            >
              {uploadStatus === 'uploading' && (
                <>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Loader className="w-4 h-4 animate-spin" />
                    <span>Uploading and parsing PDF...</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <motion.div
                      className="bg-primary-600 h-2 rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </>
              )}
              
              {uploadStatus === 'success' && (
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <CheckCircle className="w-4 h-4" />
                  <span>Syllabus uploaded successfully! Parsing modules...</span>
                </div>
              )}
              
              {uploadStatus === 'error' && (
                <div className="flex items-center gap-2 text-sm text-red-600">
                  <XCircle className="w-4 h-4" />
                  <span>Upload failed. Please try again.</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Upload Button */}
        {file && uploadStatus === 'idle' && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={handleUpload}
            disabled={uploading}
            className="cursor-target w-full bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            Upload & Parse Syllabus
          </motion.button>
        )}
      </div>
    </div>
  );
}
