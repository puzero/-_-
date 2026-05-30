// App.js
import './App.css';
import 'react-chat-elements/dist/main.css';
import { Routes, Route, Navigate } from "react-router-dom";
import Login from '../pages/Login/Login';
import AuthLayout from '../layouts/AuthLayout';
import MainLayout from '../layouts/MainLayout/MainLayout';
import Chat from '../features/chat/Chat';
import ProtectedRoute from '../guard/ProtectedRoute';

export default function App() {
  return (
    <Routes>
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={
            <div className="no-chat-selected">
              <h3>Выберите чат из списка слева</h3>
            </div>
          } />
          <Route path="/chat/:chat-id" element={<Chat />} />
        </Route>
      </Route>

      <Route path="/auth" element={<AuthLayout />}>
        <Route path="login" element={<Login />} />

      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}