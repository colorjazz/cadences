import { lazy, Suspense, useEffect } from 'react';
import { Shell } from '@/components/Shell';
import { useRoute } from '@/lib/router';
import { useApp, useCurrentMember } from '@/lib/store';
import { handleSpotifyRedirect } from '@/lib/spotify';
import { useCloud } from '@/lib/cloud';
import { CloudGate, Splash } from '@/pages/CloudGate';
import { Onboarding, WhoIsTraining } from '@/pages/Onboarding';
import { HomePage } from '@/pages/Home';

// Chargement à la demande : le téléphone ne télécharge que l'écran ouvert.
const CalendarPage = lazy(() => import('@/pages/Calendar').then((m) => ({ default: m.CalendarPage })));
const WorkoutsPage = lazy(() => import('@/pages/Workouts').then((m) => ({ default: m.WorkoutsPage })));
const SessionPage = lazy(() => import('@/pages/SessionRun').then((m) => ({ default: m.SessionPage })));
const HealthPage = lazy(() => import('@/pages/Health').then((m) => ({ default: m.HealthPage })));
const FamilyPage = lazy(() => import('@/pages/Family').then((m) => ({ default: m.FamilyPage })));
const ProgressPage = lazy(() => import('@/pages/Progress').then((m) => ({ default: m.ProgressPage })));
const CoachPage = lazy(() => import('@/pages/Coach').then((m) => ({ default: m.CoachPage })));
const MusicPage = lazy(() => import('@/pages/Music').then((m) => ({ default: m.MusicPage })));
const MePage = lazy(() => import('@/pages/Me').then((m) => ({ default: m.MePage })));
const ProfilePage = lazy(() => import('@/pages/Profile').then((m) => ({ default: m.ProfilePage })));

export default function App() {
  const cloud = useCloud();
  useEffect(() => {
    handleSpotifyRedirect().catch(() => undefined);
  }, []);
  return (
    <CloudGate status={cloud}>
      <Main local={cloud.phase === 'off'} />
    </CloudGate>
  );
}

function Main({ local }: { local: boolean }) {
  const s = useApp();
  const me = useCurrentMember();
  const [page, param] = useRoute();

  if (local && s.members.length === 0) return <Onboarding />;
  if (!me) return <WhoIsTraining />;

  const content = (() => {
    switch (page) {
      case 'calendrier': return <CalendarPage me={me} />;
      case 'entrainements': return <WorkoutsPage me={me} />;
      case 'seance': return <SessionPage key={param} me={me} id={param ?? ''} />;
      case 'sante': return <HealthPage key={me.id} me={me} />;
      case 'famille': return <FamilyPage me={me} />;
      case 'progres': return <ProgressPage key={me.id} me={me} />;
      case 'coach': return <CoachPage me={me} />;
      case 'musique': return <MusicPage key={me.id} me={me} />;
      case 'profil': return <ProfilePage me={me} />;
      case 'moi': return <MePage me={me} />;
      default: return <HomePage me={me} />;
    }
  })();
  return (
    <Shell>
      <Suspense fallback={<Splash />}>{content}</Suspense>
    </Shell>
  );
}
