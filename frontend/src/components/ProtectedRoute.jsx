// src/components/ProtectedRoute.jsx
import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children }) {
  const token = localStorage.getItem('smartShelfToken');
  const user = localStorage.getItem('smartShelfUser');

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}