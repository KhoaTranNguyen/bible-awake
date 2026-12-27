import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { RoadmapPage } from './pages/RoadmapPage';
import { StudyPage } from './pages/StudyPage';
import { VideoPage } from './pages/VideoPage';
import { ProfilePage } from './pages/ProfilePage';
import { RewindPage } from './pages/RewindPage';
import { AdminPage } from './pages/AdminPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { useAppStore } from './store/useAppStore';

export default function App() {
  const theme = useAppStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RoadmapPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/video" element={<VideoPage />} />
          <Route path="/rewind" element={<RewindPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <MobileBottomNav />
      </BrowserRouter>
    </MotionConfig>
  );
}
