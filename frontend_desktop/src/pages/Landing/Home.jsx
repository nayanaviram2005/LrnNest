import { Link, useNavigate } from 'react-router-dom';
import { TypewriterEffectSmooth } from '@/components/ui/typewriter-effect';
import { CampusScene, Logo, Sprite } from '../../components/PixelArt';
import Toggles from '../../components/Toggles';
import { useAuth } from '../../context/AuthContext';

const Home = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const words = [
    {
      text: "Adaptive",
      className: "text-white",
    },
    {
      text: "Learning",
      className: "text-white",
    },
    {
      text: "Platform",
      className: "text-mango",
    },
  ];

  return (
    <div className="min-h-screen bg-ink">
      {/* Navigation */}
      <nav className="border-b bg-white" style={{ borderBottomColor: '#221a3a' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <h1 className="text-primary-600"><Logo className="text-xl" /></h1>
            </div>
            <div className="flex items-center space-x-4">
              <Toggles />
              {isAuthenticated ? (
                <>
                  <span className="text-gray-700 text-sm">Welcome, {user?.name}</span>
                  <Link 
                    to={`/dashboard/${user?.role}`} 
                    className="cursor-target text-primary-600 hover:text-primary-700 px-4 py-2 text-sm font-medium"
                  >
                    Dashboard
                  </Link>
                  <button 
                    onClick={handleLogout}
                    className="cursor-target bg-gray-200 text-gray-700 hover:bg-gray-300 px-4 py-2 rounded-md text-sm font-medium"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login/student" className="cursor-target text-primary-600 hover:text-primary-700 px-4 py-2 text-sm font-medium">
                    Login
                  </Link>
                  <Link to="/register" className="cursor-target bg-primary-600 text-white hover:bg-primary-700 px-4 py-2 rounded-md text-sm font-medium">
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <CampusScene className="border-4 border-mango lg:order-2" />
          <div className="text-center">
          <div className="flex flex-col items-center justify-center">
            <p className="font-tag text-mango text-xs sm:text-sm mb-2">
              The future of education starts here
            </p>
            <TypewriterEffectSmooth words={words} />
          </div>
          <p className="mt-4 max-w-xl mx-auto text-lg text-[#e4dfff]">
            Empower students with personalized learning experiences. Track progress, manage classrooms, and deliver adaptive content seamlessly.
          </p>
          <div className="mt-10 flex justify-center space-x-4">
            {isAuthenticated ? (
              <Link 
                to={`/dashboard/${user?.role}`} 
                className="cursor-target bg-primary-600 text-white px-8 py-3 rounded-lg text-lg font-medium hover:bg-primary-700 transition"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link to="/register" className="cursor-target bg-primary-600 text-white px-8 py-3 rounded-lg text-lg font-medium hover:bg-primary-700 transition">
                  Start Learning
                </Link>
                <Link to="/login/student" className="cursor-target bg-white text-primary-600 border-2 border-primary-600 px-8 py-3 rounded-lg text-lg font-medium hover:bg-primary-50 transition">
                  Sign in
                </Link>
              </>
            )}
          </div>
          </div>
        </div>

        {/* Feature Grid */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="cursor-target border border-gray-300 bg-white p-8 rounded-xl shadow-md hover:shadow-lg transition">
            <Sprite name="book" className="mb-4 h-12 w-12 text-primary-600" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Adaptive Content</h3>
            <p className="text-gray-600">Personalized learning paths that adapt to each student's pace and style.</p>
          </div>

          <div className="cursor-target border border-gray-300 bg-white p-8 rounded-xl shadow-md hover:shadow-lg transition">
            <Sprite name="star" className="mb-4 h-12 w-12 text-primary-600" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Progress Tracking</h3>
            <p className="text-gray-600">Real-time insights into student performance and learning outcomes.</p>
          </div>

          <div className="cursor-target border border-gray-300 bg-white p-8 rounded-xl shadow-md hover:shadow-lg transition">
            <Sprite name="groups" className="mb-4 h-12 w-12 text-primary-600" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Classroom Management</h3>
            <p className="text-gray-600">Efficient tools for teachers to manage students and assignments.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
