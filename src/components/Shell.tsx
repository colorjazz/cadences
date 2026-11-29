import {
  Bell, CalendarDays, CalendarPlus, Check, ChevronDown, Dumbbell, HeartPulse, Home, Music2, Play, Plus, Scale, Sparkles, Trophy, UserRound, Users, X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { markAllRead, respondInvitation, setCurrentMember, useApp, useCurrentMember } from '@/lib/store';
import { navigate, useRoute } from '@/lib/router';
import { memberStats } from '@/lib/gamification';
import { cn } from '@/lib/utils';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { frCA } from 'date-fns/locale';
import { Avatar, Button } from './ui';
import { Flame } from './visuals';
import { PlanModal } from './PlanModals';
import { memberProgram } from '@/lib/program';
import { todayKey } from '@/lib/utils';
import type { Member } from '@/lib/types';

const NAV = [
  { id: 'accueil', label: 'Accueil', icon: Home },
  { id: 'calendrier', label: 'Calendrier', icon: CalendarDays },
  { id: 'entrainements', label: 'Entraînements', icon: Dumbbell },
  { id: 'famille', label: 'Famille', icon: Users },
  { id: 'progres', label: 'Progrès et badges', icon: Trophy },
  { id: 'sante', label: 'Santé', icon: HeartPulse },
  { id: 'coach', label: 'Coach IA', icon: Sparkles },
  { id: 'musique', label: 'Musique', icon: Music2 },
];

export function Shell({ children }: { children: ReactNode }) {
  const [page] = useRoute();
  const me = useCurrentMember();
  const state = useApp();
  const stats = useMemo(() => (me ? memberStats(state, me.id) : null), [state, me]);
  const [plus, setPlus] = useState(false);

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Barre latérale (bureau) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-bg px-4 py-5 lg:flex">
        <div className="flex items-center justify-between">
          <Brand />
          <NotificationBell />
        </div>
        <nav className="mt-8 flex flex-col gap-0.5">
          {NAV.map((n) => (
            <NavLink key={n.id} {...n} active={page === n.id} />
          ))}
        </nav>
        <div className="mt-auto">
          {stats && (
            <div className="mb-3 rounded-xl border border-line p-3">
              <div className="flex items-center gap-2 text-sm">
                <Flame size={18} live={stats.streak > 0} muted={stats.streak === 0} />
                <span className="font-semibold">{stats.streak}</span>
                <span className="text-muted">{stats.streak > 1 ? 'semaines de suite' : 'semaine de série'}</span>
              </div>
            </div>
          )}
          <ProfileSwitcher />
        </div>
      </aside>

      {/* En-tête (mobile) */}
      <header className={cn(page === 'seance' && 'hidden', 'sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur lg:hidden')}>
        <Brand compact />
        <div className="flex items-center gap-1">
          <NotificationBell />
          <ProfileSwitcher compact />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:pb-12 lg:pt-8">{children}</main>

      {/* Navigation du bas (mobile), avec le bouton + au centre */}
      {page !== 'seance' && <BottomNav page={page ?? 'accueil'} onPlus={() => setPlus(true)} />}
      {plus && me && <QuickActions me={me} onClose={() => setPlus(false)} />}
    </div>
  );
}

const TABS = [
  { id: 'accueil', label: 'Accueil', icon: Home, match: ['accueil'] },
  { id: 'entrainements', label: 'Séances', icon: Dumbbell, match: ['entrainements'] },
  { id: 'famille', label: 'Famille', icon: Users, match: ['famille'] },
  { id: 'moi', label: 'Moi', icon: UserRound, match: ['moi', 'profil', 'progres', 'sante', 'coach', 'musique', 'calendrier'] },
];

function BottomNav({ page, onPlus }: { page: string; onPlus: () => void }) {
  const tab = (t: (typeof TABS)[number]) => {
    const active = t.match.includes(page);
    return (
      <button key={t.id} onClick={() => navigate(t.id)} className={cn('flex min-h-12 flex-col items-center justify-center gap-1 transition-colors', active ? 'text-accent' : 'text-faint')}>
        <t.icon size={24} strokeWidth={active ? 2.3 : 2} />
        <span className={cn('text-[10px]', active ? 'font-bold' : 'font-semibold')}>{t.label}</span>
      </button>
    );
  };
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line/90 bg-[#111215]/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden">
      <div className="grid grid-cols-5 items-center">
        {tab(TABS[0]!)}
        {tab(TABS[1]!)}
        <div className="-mt-7 flex justify-center">
          <button
            onClick={onPlus}
            aria-label="Action rapide"
            className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-bg bg-accent text-accent-ink shadow-lg shadow-accent/30 transition-transform active:scale-90"
          >
            <Plus size={28} strokeWidth={2.8} />
          </button>
        </div>
        {tab(TABS[2]!)}
        {tab(TABS[3]!)}
      </div>
    </nav>
  );
}

function QuickActions({ me, onClose }: { me: Member; onClose: () => void }) {
  const s = useApp();
  const [plan, setPlan] = useState(false);
  const today = s.sessions.find((x) => x.memberId === me.id && x.date === todayKey() && x.status === 'planifie');
  const go = (fn: () => void) => {
    onClose();
    fn();
  };
  const first = memberProgram(me)[0];
  const actions = [
    {
      icon: Play,
      title: today ? 'Commencer la séance du jour' : 'Démarrer une séance',
      body: today ? 'Ton programme d’aujourd’hui' : 'Choisis parmi ton programme ou tes entraînements',
      run: () => go(() => (today ? navigate(`seance/${today.id}`) : navigate('entrainements'))),
      strong: true,
    },
    { icon: CalendarPlus, title: 'Planifier et inviter', body: 'Une séance à venir, seul ou avec la famille', run: () => setPlan(true) },
    { icon: Scale, title: 'Noter une mesure', body: 'Poids, sommeil, stress', run: () => go(() => navigate('sante')) },
    { icon: Sparkles, title: 'Demander au coach IA', body: 'Conseil ou séance sur mesure', run: () => go(() => navigate('coach')) },
  ];
  if (plan) return <PlanModal me={me} open templateId={first?.id} onClose={onClose} />;
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden" onClick={onClose}>
      <div className="rise absolute inset-x-0 bottom-0 space-y-4 rounded-t-[2rem] border-t border-line bg-surface p-6 pb-[max(2rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto h-1.5 w-12 rounded-full bg-line" />
        <h3 className="text-center text-base font-extrabold">Action rapide</h3>
        <div className="grid gap-2.5">
          {actions.map((a) => (
            <button key={a.title} onClick={a.run} className="flex items-center gap-3.5 rounded-2xl bg-surface-2 p-4 text-left transition-transform active:scale-[0.98]">
              <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', a.strong ? 'bg-accent text-accent-ink' : 'bg-bg text-accent')}>
                <a.icon size={19} />
              </span>
              <span>
                <span className="block text-sm font-bold">{a.title}</span>
                <span className="block text-xs text-muted">{a.body}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <button onClick={() => navigate('accueil')} className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden>
        <rect width="64" height="64" rx="14" fill="#1d212a" />
        <path d="M14 40h8l5-16 7 22 6-14h10" fill="none" stroke="#a3e635" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-left leading-tight">
        <span className="block font-display text-[15px] font-bold tracking-tight">Cadence</span>
        {!compact && <span className="block text-[11px] text-muted">Entraînement en famille</span>}
      </span>
    </button>
  );
}

function NavLink({ id, label, icon: Icon, active, onClick }: { id: string; label: string; icon: typeof Home; active: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={() => {
        navigate(id);
        onClick?.();
      }}
      className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors', active ? 'bg-surface-2 text-ink' : 'text-muted hover:text-ink')}
    >
      <Icon size={18} className={active ? 'text-accent' : ''} />
      {label}
    </button>
  );
}

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open, close]);
  return ref;
}

export function ProfileSwitcher({ compact }: { compact?: boolean }) {
  const s = useApp();
  const me = useCurrentMember();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  if (!me) return null;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className={cn('flex items-center gap-2 rounded-xl', compact ? 'p-1' : 'w-full border border-line p-2 hover:border-faint')}>
        <Avatar member={me} size={compact ? 30 : 34} />
        {!compact && (
          <>
            <span className="flex-1 text-left">
              <span className="block text-sm font-medium">{me.name}</span>
              <span className="block text-[11px] text-muted">Changer de profil</span>
            </span>
            <ChevronDown size={16} className="text-muted" />
          </>
        )}
      </button>
      {open && (
        <div className={cn('rise absolute z-50 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-2xl', compact ? 'right-0 top-12' : 'bottom-14 left-0')}>
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-faint">Qui s’entraîne?</p>
          {s.members.map((m) => {
            const pending = s.notifications.filter((n) => n.memberId === m.id && !n.read).length;
            return (
              <button key={m.id} onClick={() => { setCurrentMember(m.id); setOpen(false); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm hover:bg-surface-2">
                <Avatar member={m} size={28} />
                <span className="flex-1 text-left">{m.name}</span>
                {pending > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-ink">{pending}</span>}
                {m.id === me.id && <Check size={16} className="text-accent" />}
              </button>
            );
          })}
          <div className="my-1 h-px bg-line" />
          <button onClick={() => { navigate('profil'); setOpen(false); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
            <UserRound size={16} /> Profil et famille
          </button>
        </div>
      )}
    </div>
  );
}

export function NotificationBell() {
  const s = useApp();
  const me = useCurrentMember();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  if (!me) return null;
  const mine = s.notifications.filter((n) => n.memberId === me.id).slice(0, 30);
  const unread = mine.filter((n) => !n.read).length;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Notifications">
        <Bell size={19} />
        {unread > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-4 text-accent-ink">{unread}</span>}
      </button>
      {open && (
        <div className="rise fixed inset-x-3 top-16 z-50 max-h-[70dvh] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96 lg:left-0 lg:right-auto">
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <button onClick={() => markAllRead(me.id)} className="text-xs text-muted hover:text-ink">
                Tout marquer comme lu
              </button>
            )}
          </div>
          {mine.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted">Rien de nouveau.</p>}
          {mine.map((n) => {
            const inv = n.invitationId ? s.invitations.find((i) => i.id === n.invitationId) : undefined;
            const from = inv ? s.members.find((m) => m.id === inv.fromId) : undefined;
            return (
              <div key={n.id} className={cn('rounded-xl px-2.5 py-2.5', !n.read && 'bg-surface-2')}>
                <div className="flex gap-2.5">
                  {from ? <Avatar member={from} size={30} /> : <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: n.read ? 'transparent' : 'var(--color-accent)' }} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted">{n.body}</p>
                    <p className="mt-1 text-[11px] text-faint">{formatDistanceToNow(parseISO(n.createdAt), { addSuffix: true, locale: frCA })}</p>
                    {inv?.status === 'en-attente' && (
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="primary" onClick={() => respondInvitation(inv.id, true)}>
                          <Check size={14} /> Accepter
                        </Button>
                        <Button size="sm" onClick={() => respondInvitation(inv.id, false)}>
                          <X size={14} /> Décliner
                        </Button>
                      </div>
                    )}
                    {inv && inv.status !== 'en-attente' && <p className="mt-1 text-xs font-medium" style={{ color: inv.status === 'acceptee' ? 'var(--color-ok)' : 'var(--color-muted)' }}>{inv.status === 'acceptee' ? 'Acceptée' : 'Déclinée'}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

