import { Navigate, Outlet } from 'react-router-dom';

export default function ProtectedRoute() {
  const token = localStorage.getItem('access_token');
    console.log('ProtectedRoute token:', token);
  return token ? <Outlet /> : <Navigate to="/auth/login" replace />;
}