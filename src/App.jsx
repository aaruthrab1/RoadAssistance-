import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute'

import Splash from './pages/Splash'
import Onboarding from './pages/Onboarding'
import Auth from './pages/Auth'
import AuthCallback from './pages/AuthCallback'
import Setup from './pages/Setup'
import Home from './pages/Home'
import SOS from './pages/SOS'
import MapPage from './pages/Map'
import Community from './pages/Community'
import Profile from './pages/Profile'
import AppSettings from './pages/AppSettings'
import Medical from './pages/Medical'
import Documents from './pages/Documents'
import Insurance from './pages/Insurance'
import Mechanic from './pages/Mechanic'
import TrustedCircle from './pages/TrustedCircle'
import PendingSosSyncer from './components/PendingSosSyncer'
import LocationTracker from './components/LocationTracker'
import AppBootstrap from './components/AppBootstrap'

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ThemeProvider>
          <PendingSosSyncer />
          <LocationTracker />
          <BrowserRouter>
          <AppBootstrap>
          <Routes>
            <Route path="/" element={<Navigate to="/splash" replace />} />
            <Route path="/splash" element={<Splash />} />
            <Route path="/onboarding" element={<Onboarding />} />

            <Route
              path="/auth"
              element={
                <PublicOnlyRoute>
                  <Auth />
                </PublicOnlyRoute>
              }
            />
            <Route path="/auth/callback" element={<AuthCallback />} />

            <Route
              path="/setup"
              element={
                <ProtectedRoute requireSetup={false}>
                  <Setup />
                </ProtectedRoute>
              }
            />

            <Route
              path="/home"
              element={
                <ProtectedRoute>
                  <Home />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sos"
              element={
                <ProtectedRoute>
                  <SOS />
                </ProtectedRoute>
              }
            />
            <Route
              path="/map"
              element={
                <ProtectedRoute>
                  <MapPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/community"
              element={
                <ProtectedRoute>
                  <Community />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile/app-settings"
              element={
                <ProtectedRoute>
                  <AppSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/medical"
              element={
                <ProtectedRoute>
                  <Medical />
                </ProtectedRoute>
              }
            />
            <Route
              path="/documents"
              element={
                <ProtectedRoute>
                  <Documents />
                </ProtectedRoute>
              }
            />
            <Route
              path="/insurance"
              element={
                <ProtectedRoute>
                  <Insurance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mechanic"
              element={
                <ProtectedRoute>
                  <Mechanic />
                </ProtectedRoute>
              }
            />
            <Route
              path="/trusted-circle"
              element={
                <ProtectedRoute>
                  <TrustedCircle />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/splash" replace />} />
          </Routes>
          </AppBootstrap>
          </BrowserRouter>
        </ThemeProvider>
      </ToastProvider>
    </AuthProvider>
  )
}
