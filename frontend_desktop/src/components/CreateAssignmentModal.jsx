import { useState } from 'react';
import { X, Plus, Trash2, Save, Send } from 'lucide-react';
import axios from 'axios';

export function CreateAssignmentModal({ isOpen, onClose, subjectId, sectionId, subjectName, sectionName, onSuccess }) {
  const [type, setType] = useState('assignment'); // 'assignment' or 'quiz'
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    totalMarks: '',
    dueDate: '',
    allowLateSubmission: false,
    difficultyLevel: 'medium'
  });
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleInputChange = (e) => {
    const { name, value, type: inputType, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: inputType === 'checkbox' ? checked : value
    }));
  };

  const addQuestion = () => {
    const newQuestion = {
      id: Date.now(),
      type: 'multiple-choice',
      question: '',
      options: ['', '', '', ''],
      correctAnswer: '',
      points: 1,
      order: questions.length + 1
    };
    setQuestions([...questions, newQuestion]);
  };

  const updateQuestion = (id, field, value) => {
    setQuestions(questions.map(q => 
      q.id === id ? { ...q, [field]: value } : q
    ));
  };

  const updateOption = (questionId, optionIndex, value) => {
    setQuestions(questions.map(q => {
      if (q.id === questionId) {
        const newOptions = [...q.options];
        newOptions[optionIndex] = value;
        return { ...q, options: newOptions };
      }
      return q;
    }));
  };

  const removeQuestion = (id) => {
    setQuestions(questions.filter(q => q.id !== id));
  };

  const handleSubmit = async (publish = false) => {
    try {
      setLoading(true);
      setError('');

      // Validation
      if (!formData.title || !formData.totalMarks || !formData.dueDate) {
        setError('Please fill in all required fields');
        return;
      }

      if (type === 'quiz' && questions.length === 0) {
        setError('Please add at least one question for the quiz');
        return;
      }

      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('token');

      const payload = {
        ...formData,
        type,
        subjectId,
        sectionId,
        questions: type === 'quiz' ? questions.map(({ id, ...q }) => q) : []
      };

      const response = await axios.post(
        `${API_URL}/assignments`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        // Publish if requested
        if (publish) {
          await axios.patch(
            `${API_URL}/assignments/${response.data.assignment._id}/publish`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
        }

        onSuccess?.();
        onClose();
        resetForm();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create assignment');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      totalMarks: '',
      dueDate: '',
      allowLateSubmission: false,
      difficultyLevel: 'medium'
    });
    setQuestions([]);
    setError('');
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
      resetForm();
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={handleClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-purple-600 to-blue-600">
            <div>
              <h2 className="text-xl font-semibold text-white">
                Create {type === 'quiz' ? 'Quiz' : 'Assignment'}
              </h2>
              <p className="text-sm text-purple-100">{subjectName} - Section {sectionName}</p>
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
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-10rem)]">
            {error && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
                {error}
              </div>
            )}

            {/* Type Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
              <div className="flex gap-4">
                <label className="cursor-target flex items-center">
                  <input
                    type="radio"
                    name="type"
                    value="assignment"
                    checked={type === 'assignment'}
                    onChange={(e) => setType(e.target.value)}
                    className="cursor-target w-4 h-4 text-purple-600"
                  />
                  <span className="ml-2 text-gray-700">Assignment</span>
                </label>
                <label className="cursor-target flex items-center">
                  <input
                    type="radio"
                    name="type"
                    value="quiz"
                    checked={type === 'quiz'}
                    onChange={(e) => setType(e.target.value)}
                    className="cursor-target w-4 h-4 text-purple-600"
                  />
                  <span className="ml-2 text-gray-700">Quiz</span>
                </label>
              </div>
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Enter title"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={3}
                  className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Enter description"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Total Marks <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  name="totalMarks"
                  value={formData.totalMarks}
                  onChange={handleInputChange}
                  min="1"
                  className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Due Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  name="dueDate"
                  value={formData.dueDate}
                  onChange={handleInputChange}
                  className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                <select
                  name="difficultyLevel"
                  value={formData.difficultyLevel}
                  onChange={handleInputChange}
                  className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              <div className="flex items-center">
                <label className="cursor-target flex items-center">
                  <input
                    type="checkbox"
                    name="allowLateSubmission"
                    checked={formData.allowLateSubmission}
                    onChange={handleInputChange}
                    className="cursor-target w-4 h-4 text-purple-600 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">Allow Late Submission</span>
                </label>
              </div>
            </div>

            {/* Quiz Questions Section */}
            {type === 'quiz' && (
              <div className="border-t pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Questions</h3>
                  <button
                    onClick={addQuestion}
                    className="cursor-target flex items-center gap-2 px-3 py-2 bg-purple-600 text-white text-sm font-medium rounded-md hover:bg-purple-700 transition"
                  >
                    <Plus className="w-4 h-4" />
                    Add Question
                  </button>
                </div>

                <div className="space-y-4">
                  {questions.map((q, index) => (
                    <div key={q.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                      <div className="flex items-start justify-between mb-3">
                        <span className="text-sm font-medium text-gray-700">Question {index + 1}</span>
                        <button
                          onClick={() => removeQuestion(q.id)}
                          className="cursor-target p-1 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-3">
                        <input
                          type="text"
                          value={q.question}
                          onChange={(e) => updateQuestion(q.id, 'question', e.target.value)}
                          className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                          placeholder="Enter question"
                        />

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {q.options.map((option, optionIndex) => (
                            <input
                              key={optionIndex}
                              type="text"
                              value={option}
                              onChange={(e) => updateOption(q.id, optionIndex, e.target.value)}
                              className="cursor-target px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                              placeholder={`Option ${optionIndex + 1}`}
                            />
                          ))}
                        </div>

                        <div className="flex gap-4">
                          <input
                            type="text"
                            value={q.correctAnswer}
                            onChange={(e) => updateQuestion(q.id, 'correctAnswer', e.target.value)}
                            className="cursor-target flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                            placeholder="Correct answer (enter option text)"
                          />
                          <input
                            type="number"
                            value={q.points}
                            onChange={(e) => updateQuestion(q.id, 'points', parseInt(e.target.value) || 1)}
                            className="cursor-target w-24 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                            placeholder="Points"
                            min="1"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  {questions.length === 0 && (
                    <p className="text-center text-gray-500 py-8">No questions added yet. Click "Add Question" to start.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200 bg-gray-50">
            <button
              onClick={handleClose}
              disabled={loading}
              className="cursor-target px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-md transition disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={() => handleSubmit(false)}
              disabled={loading}
              className="cursor-target px-4 py-2 text-sm font-medium text-white bg-gray-600 hover:bg-gray-700 rounded-md transition disabled:opacity-50 flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {loading ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              onClick={() => handleSubmit(true)}
              disabled={loading}
              className="cursor-target px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-md transition disabled:opacity-50 flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
