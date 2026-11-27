import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';

const PrivateRoute = ({ children }) => {
  const { token, loading, user } = useAuth();
  if (loading) return <div className="terminal">Loading...</div>;
  if (!token) return <Navigate to="/login" />;
  if (!user?.onboardingComplete) return <Navigate to="/onboarding" />;
  return children;
};

const OnboardingRoute = ({ children }) => {
  const { token, loading, user } = useAuth();
  if (loading) return <div className="terminal">Loading...</div>;
  if (!token) return <Navigate to="/login" />;
  if (user?.onboardingComplete) return <Navigate to="/" />;
  return children;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/onboarding" element={<OnboardingRoute><Onboarding /></OnboardingRoute>} />
          <Route path="/*" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
