import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import ErrorBoundary from './components/ErrorBoundary';
import TargetCursor from './components/ui/target-cursor';
import Toggles from './components/Toggles';
import { Spinner } from './components/kit';

const Home = lazy(() => import('./pages/Landing/Home'));
const StudentLogin = lazy(() => import('./pages/Auth/StudentLogin'));
const TeacherLogin = lazy(() => import('./pages/Auth/TeacherLogin'));
const AdminLogin = lazy(() => import('./pages/Auth/AdminLogin'));
const Register = lazy(() => import('./pages/Auth/Register'));
const OAuthSuccess = lazy(() => import('./pages/Auth/OAuthSuccess'));
const StudentHome = lazy(() => import('./pages/StudentHome'));
const Groups = lazy(() => import('./pages/Groups'));
const GroupDetail = lazy(() => import('./pages/GroupDetail'));
const Live = lazy(() => import('./pages/Live'));
const Room = lazy(() => import('./pages/Room/Room'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Assignments = lazy(() => import('./pages/Assignments'));
const StudySyllabus = lazy(() => import('./pages/StudySyllabus'));
const Practice = lazy(() => import('./pages/Practice'));
const Progress = lazy(() => import('./pages/Progress'));
const Compete = lazy(() => import('./pages/Compete'));
const Campus = lazy(() => import('./pages/Campus'));
const Teach = lazy(() => import('./pages/Teach'));
const Join = lazy(() => import('./pages/Join'));
const Settings = lazy(() => import('./pages/Settings'));
const TeacherDashboard = lazy(() => import('./pages/Dashboard/TeacherDashboard'));
const AdminDashboard = lazy(() => import('./pages/Dashboard/AdminDashboard'));
const MyCourses = lazy(() => import('./pages/MyCourses'));
const PersonalSyllabi = lazy(() => import('./components/PersonalSyllabi'));
const SubjectDetail = lazy(() => import('./pages/SubjectDetail'));
const CollegeManagement = lazy(() => import('./pages/Admin/CollegeManagement'));
const BranchManagement = lazy(() => import('./pages/Admin/BranchManagement'));
const YearManagement = lazy(() => import('./pages/Admin/YearManagement'));
const SubjectManagement = lazy(() => import('./pages/Admin/SubjectManagement'));
const SectionManagement = lazy(() => import('./pages/Admin/SectionManagement'));
const ManageUsers = lazy(() => import('./pages/Admin/ManageUsers'));

// Signed-in pages: [path, roles allowed, page]. All share the AppShell navigation.
const PAGES = [
  ['/dashboard/student', ['student'], StudentHome],
  ['/dashboard/teacher', ['teacher'], TeacherDashboard],
  ['/dashboard/admin', ['admin'], AdminDashboard],
  ['/my-courses', ['student'], Courses],
  ['/course/:subjectId', ['student'], SubjectDetail],
  ['/assignments', ['student'], Assignments],
  ['/study/:syllabusId', ['student', 'teacher', 'admin'], StudySyllabus],
  ['/groups', ['student', 'teacher'], Groups],
  ['/groups/:groupId', ['student', 'teacher'], GroupDetail],
  ['/live', ['student', 'teacher'], Live],
  ['/room/:kind/:id', ['student', 'teacher'], Room],
  ['/leaderboard', ['student', 'teacher'], Leaderboard],
  ['/settings', ['student', 'teacher', 'admin'], Settings],
  ['/practice', ['student'], Practice],
  ['/progress', ['student'], Progress],
  ['/compete', ['student', 'teacher'], Compete],
  ['/campus', ['student', 'teacher', 'admin'], Campus],
  ['/teach', ['teacher', 'admin'], Teach],
  ['/admin/colleges', ['admin'], CollegeManagement],
  ['/admin/branches/:collegeId', ['admin'], BranchManagement],
  ['/admin/years/:branchId', ['admin'], YearManagement],
  ['/admin/subjects/:yearId', ['admin'], SubjectManagement],
  ['/admin/sections/:yearId', ['admin'], SectionManagement],
  ['/admin/users', ['admin'], ManageUsers]
];

// Personal accounts bring their own syllabus; college accounts get subjects from the admin.
function Courses() {
  const { user } = useAuth();
  return user?.accountType === 'personal' ? <PersonalSyllabi /> : <MyCourses />;
}

// Sign-in screens have no header, so the switches sit in the corner.
function CornerToggles() {
  const { pathname } = useLocation();
  if (!/^\/(login|register|auth)/.test(pathname)) return null;
  return <div className="fixed right-4 top-4 z-40 flex gap-2 bg-white"><Toggles /></div>;
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <TargetCursor />
        <CornerToggles />
        <ErrorBoundary>
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login/student" element={<StudentLogin />} />
              <Route path="/login/teacher" element={<TeacherLogin />} />
              <Route path="/login/admin" element={<AdminLogin />} />
              <Route path="/register" element={<Register />} />
              <Route path="/auth/success" element={<OAuthSuccess />} />
              <Route path="/join" element={<Join />} />

              <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
                {PAGES.map(([path, roles, Page]) => (
                  <Route key={path} path={path} element={<ProtectedRoute allowedRoles={roles}><Page /></ProtectedRoute>} />
                ))}
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </Router>
    </AuthProvider>
  );
}

export default App;
