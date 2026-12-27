import { AdminPage, DetailsPage, PartnerPage } from './pages/Marketplace';
import { AnnouncementsPage } from './pages/Announcements';
import { EventsPage } from './pages/Events';
import { SpeakBoothPage } from './pages/SpeakBooth';
import { SectionPage } from './pages/Sections';
import { StartupLaunchPage } from './pages/StartupLaunchPage';
import { StreakArenaPage } from './pages/StreakArenaPage';
import { MemberPortal } from './pages/MemberPortal';
import { CommitteeDirectoryPage } from './pages/CommitteeDirectoryPage';
import { AccountPage } from './pages/AccountPage';
import { ProfilePage } from './pages/ProfilePage';
import { MatchesPage } from './pages/MatchesPage';
import { useSiteMotion } from './motion';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ExploreHub } from './pages/ExploreHub';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { FieldLabPage } from './pages/FieldLabPage';
import { StudentsPage } from './pages/StudentsPage';
import { CollegesPage } from './pages/CollegesPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { CommunityPage } from './pages/CommunityPage';

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

export default function App() {
  useSiteMotion();
  return (
    <BrowserRouter>
      <ScrollManager />
      <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#0F172A]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#1D4ED8] focus:text-white focus:rounded-sm"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main-content" className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/opportunities/:id" element={<DetailsPage />} />
            <Route path="/partner" element={<PartnerPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/speak-booth" element={<SpeakBoothPage />} />
            <Route path="/startup-launch" element={<StartupLaunchPage />} />
            <Route path="/mind-nutrients" element={<SectionPage key="mind" kind="mind" />} />
            <Route path="/immersion" element={<SectionPage key="immersion" kind="immersion" />} />
            <Route path="/impact" element={<SectionPage key="impact" kind="impact" />} />
            <Route path="/committee" element={<CommitteeDirectoryPage />} />
            <Route path="/streak-arena" element={<StreakArenaPage />} />
            <Route path="/member" element={<MemberPortal />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/explore" element={<ExploreHub />} />
            <Route path="/opportunities" element={<OpportunitiesPage />} />
            <Route path="/field-lab" element={<FieldLabPage />} />
            <Route path="/students" element={<StudentsPage />} />
            <Route path="/colleges" element={<CollegesPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
