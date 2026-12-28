import { useState } from 'react';
import { SyllabusUpload } from './SyllabusUpload';
import { SyllabusList } from './SyllabusList';
import { TeacherAssignmentModal } from './TeacherAssignmentModal';
import { BookOpen } from 'lucide-react';

interface SyllabusManagementSectionProps {
  subjectId: string;
  branchId: string;
  yearId: string;
  section?: string;
  isAdmin?: boolean;
}

export function SyllabusManagementSection({
  subjectId,
  branchId,
  yearId,
  section,
  isAdmin = false
}: SyllabusManagementSectionProps) {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [assignmentModal, setAssignmentModal] = useState<{
    isOpen: boolean;
    syllabusId: string;
    moduleId: string;
    moduleName: string;
    currentTeacher?: any;
  }>({
    isOpen: false,
    syllabusId: '',
    moduleId: '',
    moduleName: ''
  });

  const handleUploadComplete = () => {
    // Refresh the syllabus list
    setRefreshTrigger(prev => prev + 1);
  };

  const handleTeacherAssign = (syllabusId: string, moduleId: string, moduleName?: string, currentTeacher?: any) => {
    setAssignmentModal({
      isOpen: true,
      syllabusId,
      moduleId,
      moduleName: moduleName || 'Module',
      currentTeacher
    });
  };

  const handleAssignSuccess = () => {
    // Refresh the syllabus list to show updated teacher assignments
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary-100 rounded-lg">
          <BookOpen className="w-6 h-6 text-primary-600" />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-gray-900">Syllabus Management</h3>
          <p className="text-sm text-gray-600">Upload and manage course syllabi</p>
        </div>
      </div>

      {/* Upload Section (Admin only) */}
      {isAdmin && (
        <SyllabusUpload
          accountType="academic"
          subjectId={subjectId}
          branchId={branchId}
          yearId={yearId}
          section={section}
          onUploadComplete={handleUploadComplete}
        />
      )}

      {/* Syllabi List */}
      <div>
        <h4 className="text-lg font-semibold text-gray-900 mb-4">Uploaded Syllabi</h4>
        <SyllabusList
          subjectId={subjectId}
          showTeacherAssignment={isAdmin}
          onTeacherAssign={handleTeacherAssign}
          refreshTrigger={refreshTrigger}
        />
      </div>

      {/* Teacher Assignment Modal */}
      <TeacherAssignmentModal
        isOpen={assignmentModal.isOpen}
        onClose={() => setAssignmentModal({ ...assignmentModal, isOpen: false })}
        syllabusId={assignmentModal.syllabusId}
        moduleId={assignmentModal.moduleId}
        moduleName={assignmentModal.moduleName}
        currentTeacher={assignmentModal.currentTeacher}
        onAssignSuccess={handleAssignSuccess}
      />
    </div>
  );
}
