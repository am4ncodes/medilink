import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import Home from './pages/Home.jsx';
import Scan from './pages/Scan.jsx';
import Features from './pages/Features.jsx';
import Pricing from './pages/Pricing.jsx';
import Providers from './pages/Providers.jsx';
import Patients from './pages/Patients.jsx';
import AppointmentsPage from './pages/Appointments.jsx';
import Dependents from './pages/Dependents.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Admin from './pages/Admin.jsx';
import Contact from './pages/Contact.jsx';
import GenericPage from './pages/GenericPage.jsx';
import NotFound from './pages/NotFound.jsx';
import { pageContent } from './data/content.js';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { DataProvider } from './context/DataContext.jsx';
import { WSProvider } from './context/WSContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import ConsentBanner from './components/ConsentBanner.jsx';
import NotificationListener from './components/NotificationListener.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' }); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <DataProvider>
            <WSProvider>
              <LanguageProvider>
                <BrowserRouter>
                  <ScrollToTop />
                  <Layout>
                    <ConsentBanner />
                    <NotificationListener />
                    <ErrorBoundary>
                      <Routes>
                        {/* Public marketing + tools */}
                        <Route path="/" element={<Home />} />
                        <Route path="/scan" element={<Scan />} />
                        <Route path="/features" element={<Features />} />
                        <Route path="/pricing" element={<Pricing />} />
                        <Route path="/providers" element={<Providers />} />
                        <Route path="/contact" element={<Contact />} />

                        {/* Auth */}
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />

                        {/* Role-protected workspaces */}
                        <Route path="/patients" element={<RequireAuth roles={['patient', 'doctor', 'admin']}><Patients /></RequireAuth>} />
                        <Route path="/appointments" element={<RequireAuth roles={['patient', 'doctor', 'admin']}><AppointmentsPage /></RequireAuth>} />
                        <Route path="/dependents" element={<RequireAuth roles={['patient', 'doctor', 'admin']}><Dependents /></RequireAuth>} />
                        <Route path="/admin" element={<RequireAuth roles={['admin']}><Admin /></RequireAuth>} />
                        <Route path="/dashboard" element={<Navigate to="/patients" replace />} />

                        {/* Informational pages */}
                        {Object.keys(pageContent).map((path) => (
                          <Route key={path} path={path} element={<GenericPage />} />
                        ))}

                        {/* Fallback */}
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </ErrorBoundary>
                  </Layout>
                </BrowserRouter>
              </LanguageProvider>
            </WSProvider>
          </DataProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
