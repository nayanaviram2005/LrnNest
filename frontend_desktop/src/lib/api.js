import axios from 'axios';
import { celebrate } from './fx';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = API_URL.replace(/\/api\/?$/, '');

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Celebrate any action that reports new points, and send an expired session back to sign in.
api.interceptors.response.use((response) => {
  celebrate(response.data?.earned);
  return response;
}, (error) => {
  if (error.response?.status === 401 && localStorage.getItem('token')) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.assign('/login/student');
  }
  return Promise.reject(error);
});

export const errorText = (error, fallback = 'Something went wrong') =>
  error.response?.data?.message || fallback;

export default api;
