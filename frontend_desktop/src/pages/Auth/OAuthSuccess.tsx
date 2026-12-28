import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';

const OAuthSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    const handleOAuthSuccess = async () => {
      const token = searchParams.get('token');
      
      if (!token) {
        navigate('/login/student?error=no_token');
        return;
      }

      try {
        // Get user info with the token
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const response = await axios.get(`${API_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        if (response.data.success) {
          // Save token and user info
          login(response.data.user, token);
          
          // Redirect based on user role
          navigate(`/dashboard/${response.data.user.role}`);
        } else {
          navigate('/login/student?error=auth_failed');
        }
      } catch (error) {
        console.error('OAuth success error:', error);
        navigate('/login/student?error=auth_failed');
      }
    };

    handleOAuthSuccess();
  }, [searchParams, navigate, login]);

  return (
    <div className="min-h-screen pixel-sky flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600 mx-auto mb-4"></div>
        <p className="text-gray-600 text-lg">Completing sign in...</p>
      </div>
    </div>
  );
};

export default OAuthSuccess;
