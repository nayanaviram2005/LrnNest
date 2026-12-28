import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Module {
  _id: string;
  moduleNumber: number;
  title: string;
  content: string;
  topics?: string[];
  assignedTeacher?: {
    _id: string;
    name: string;
    email: string;
  };
}

interface ModuleAccordionProps {
  modules: Module[];
  onTeacherAssign?: (moduleId: string) => void;
  showTeacherAssignment?: boolean;
}

export function ModuleAccordion({ 
  modules, 
  onTeacherAssign,
  showTeacherAssignment = false 
}: ModuleAccordionProps) {
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());

  const toggleModule = (moduleId: string) => {
    const newExpanded = new Set(expandedModules);
    if (newExpanded.has(moduleId)) {
      newExpanded.delete(moduleId);
    } else {
      newExpanded.add(moduleId);
    }
    setExpandedModules(newExpanded);
  };

  return (
    <div className="space-y-3">
      {modules.map((module) => {
        const isExpanded = expandedModules.has(module._id);

        return (
          <div
            key={module._id}
            className="cursor-target border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm hover:shadow-md transition-shadow"
          >
            {/* Module Header */}
            <button
              onClick={() => toggleModule(module._id)}
              className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-4 flex-1 text-left">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                  <span className="text-primary-700 font-semibold">
                    {module.moduleNumber}
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900 text-lg">
                    {module.title}
                  </h3>
                  {module.assignedTeacher && (
                    <div className="flex items-center gap-2 mt-1 text-sm text-gray-600">
                      <User size={14} />
                      <span>{module.assignedTeacher.name}</span>
                    </div>
                  )}
                </div>
              </div>
              <motion.div
                animate={{ rotate: isExpanded ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <ChevronDown className="w-5 h-5 text-gray-500" />
              </motion.div>
            </button>

            {/* Module Content */}
            <AnimatePresence initial={false}>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-6 py-4 border-t border-gray-100 bg-gray-50">
                    {/* Topics */}
                    {module.topics && module.topics.length > 0 && (
                      <div className="mb-4">
                        <h4 className="font-medium text-gray-900 mb-2">Topics:</h4>
                        <ul className="space-y-1">
                          {module.topics.map((topic, index) => (
                            <li
                              key={index}
                              className="text-sm text-gray-700 flex items-start gap-2"
                            >
                              <span className="text-primary-600 mt-1">•</span>
                              <span>{topic}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Content */}
                    <div className="text-sm text-gray-700 whitespace-pre-wrap max-h-96 overflow-y-auto">
                      {module.content}
                    </div>

                    {/* Teacher Assignment Button (for admins) */}
                    {showTeacherAssignment && !module.assignedTeacher && onTeacherAssign && (
                      <button
                        onClick={() => onTeacherAssign(module._id)}
                        className="cursor-target mt-4 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors text-sm font-medium"
                      >
                        Assign Teacher
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
