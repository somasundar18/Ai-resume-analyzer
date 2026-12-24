import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestOnlyRoute, ProtectedRoute } from './ProtectedRoute.jsx';
import LandingPage from '../pages/LandingPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import CandidateDashboardPage from '../pages/CandidateDashboardPage.jsx';
import ResumeUploadPage from '../pages/ResumeUploadPage.jsx';
import ResumeProfilePage from '../pages/ResumeProfilePage.jsx';
import JdSelectPage from '../pages/JdSelectPage.jsx';
import JdMatchPage from '../pages/JdMatchPage.jsx';
import JobRecommendationsPage from '../pages/JobRecommendationsPage.jsx';
import GovJobRecommendationsPage from '../pages/GovJobRecommendationsPage.jsx';
import LearningRecommendationsPage from '../pages/LearningRecommendationsPage.jsx';
import InterviewPage from '../pages/InterviewPage.jsx';
import InterviewFeedbackPage from '../pages/InterviewFeedbackPage.jsx';
import RoadmapPage from '../pages/RoadmapPage.jsx';
import AdminDashboardPage from '../pages/AdminDashboardPage.jsx';
import AdminJobsPage from '../pages/AdminJobsPage.jsx';
import AdminGovJobsPage from '../pages/AdminGovJobsPage.jsx';
import AdminCandidatesPage from '../pages/AdminCandidatesPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRole="candidate" />}>
        <Route path="/candidate/dashboard" element={<CandidateDashboardPage />} />
        <Route path="/candidate/resume/upload" element={<ResumeUploadPage />} />
        <Route path="/candidate/resume/profile" element={<ResumeProfilePage />} />
        <Route path="/candidate/jd/select" element={<JdSelectPage />} />
        <Route path="/candidate/jd/match" element={<JdMatchPage />} />
        <Route path="/candidate/recommendations/jobs" element={<JobRecommendationsPage />} />
        <Route path="/candidate/recommendations/gov-jobs" element={<GovJobRecommendationsPage />} />
        <Route path="/candidate/recommendations/learning" element={<LearningRecommendationsPage />} />
        <Route path="/candidate/interview" element={<InterviewPage />} />
        <Route path="/candidate/interview/feedback" element={<InterviewFeedbackPage />} />
        <Route path="/candidate/roadmap" element={<RoadmapPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRole="admin" />}>
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/jobs" element={<AdminJobsPage />} />
        <Route path="/admin/government-jobs" element={<AdminGovJobsPage />} />
        <Route path="/admin/candidates" element={<AdminCandidatesPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
