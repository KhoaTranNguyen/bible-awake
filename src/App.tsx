import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { RequireAuth, RequireStaff } from './components/RouteGuard';
import { LandingPage } from './pages/LandingPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { StudyPage } from './pages/StudyPage';
import { VideoPage } from './pages/VideoPage';
import { EndingPage } from './pages/EndingPage';
import { ProfilePage } from './pages/ProfilePage';
import { RewindPage } from './pages/RewindPage';
import { AdminPage } from './pages/AdminPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { LearnerPreviewBanner } from './components/LearnerPreviewBanner';

export default function App() {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route
              path="/roadmap"
              element={
                <RequireAuth>
                  <RoadmapPage />
                </RequireAuth>
              }
            />
            <Route
              path="/study"
              element={
                <RequireAuth>
                  <StudyPage />
                </RequireAuth>
              }
            />
            <Route
              path="/video"
              element={
                <RequireAuth>
                  <VideoPage />
                </RequireAuth>
              }
            />
            <Route
              path="/ending"
              element={
                <RequireAuth>
                  <EndingPage />
                </RequireAuth>
              }
            />
            <Route
              path="/rewind"
              element={
                <RequireAuth>
                  <RewindPage />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireStaff>
                  <AdminPage />
                </RequireStaff>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <LearnerPreviewBanner />
          <MobileBottomNav />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}
