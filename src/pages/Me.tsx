import { CalendarDays, ChevronRight, HeartPulse, Music2, Settings, Sparkles, Trophy } from 'lucide-react';
import { useMemo } from 'react';
import { GOAL_BY_ID, LEVEL_LABEL } from '@/data/goals';
import { memberStats } from '@/lib/gamification';
import { navigate } from '@/lib/router';
import { useApp } from '@/lib/store';
import type { Member } from '@/lib/types';
import { Avatar, Card, ProgressBar } from '@/components/ui';
import { Flame } from '@/components/visuals';

const LINKS = [
  { id: 'calendrier', label: 'Calendrier', body: 'Mois complet, planifier, inviter', icon: CalendarDays },
  { id: 'progres', label: 'Progrès et badges', body: 'Niveau, séries, graphiques, analyse IA', icon: Trophy },
  { id: 'sante', label: 'Santé', body: 'Poids, sommeil, pouls, stress', icon: HeartPulse },
  { id: 'coach', label: 'Coach IA', body: 'Questions et séances sur mesure', icon: Sparkles },
  { id: 'musique', label: 'Musique et balados', body: 'Listes Spotify pour tes séances', icon: Music2 },
  { id: 'profil', label: 'Profil et famille', body: 'Objectif, jours, membres, code de famille', icon: Settings },
];

/** Page « Moi » : tout ce qui concerne la personne, regroupé pour garder le menu du bas simple. */
export function MePage({ me }: { me: Member }) {
  const s = useApp();
  const st = useMemo(() => memberStats(s, me.id), [s, me.id]);
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 pt-1">
        <Avatar member={me} size={60} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-extrabold tracking-tight">{me.name}</h1>
          <p className="text-xs text-muted">{GOAL_BY_ID[me.goalId].label} · {LEVEL_LABEL[me.level]} · {me.daysPerWeek} séances par semaine</p>
        </div>
      </div>
      <Card className="rounded-3xl p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Niveau {st.level}</span>
          <span className="flex items-center gap-1 font-semibold"><Flame size={16} muted={!st.streak} /> {st.streak} sem.</span>
        </div>
        <ProgressBar className="mt-2.5" value={st.xp - st.levelFloor} max={st.levelCeil - st.levelFloor} />
        <p className="mt-2 text-xs text-muted">{st.xp.toLocaleString('fr-CA')} XP · {st.total} séances · {(st.levelCeil - st.xp).toLocaleString('fr-CA')} XP avant le niveau {st.level + 1}</p>
      </Card>
      <Card className="divide-y divide-line overflow-hidden rounded-3xl">
        {LINKS.map((l) => (
          <button key={l.id} onClick={() => navigate(l.id)} className="flex w-full items-center gap-3.5 p-4 text-left active:bg-surface-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-accent"><l.icon size={19} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{l.label}</span>
              <span className="block truncate text-xs text-muted">{l.body}</span>
            </span>
            <ChevronRight size={17} className="text-faint" />
          </button>
        ))}
      </Card>
    </div>
  );
}
