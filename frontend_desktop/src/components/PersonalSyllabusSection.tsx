import { useState } from 'react';
import { SyllabusUpload } from './SyllabusUpload';
import { SyllabusList } from './SyllabusList';
import { BookMarked } from 'lucide-react';

export function PersonalSyllabusSection() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleUploadComplete = () => {
    // Refresh the syllabus list
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary-100 rounded-lg">
          <BookMarked className="w-6 h-6 text-primary-600" />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-gray-900">My Personal Syllabi</h3>
          <p className="text-sm text-gray-600">Upload and organize your course materials</p>
        </div>
      </div>

      {/* Upload Section */}
      <SyllabusUpload
        accountType="personal"
        onUploadComplete={handleUploadComplete}
      />

      {/* Syllabi List */}
      <div>
        <h4 className="text-lg font-semibold text-gray-900 mb-4">Your Syllabi</h4>
        <SyllabusList
          accountType="personal"
          refreshTrigger={refreshTrigger}
        />
      </div>
    </div>
  );
}
