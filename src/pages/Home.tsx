import { ArrowRight, Check, CircleCheck, Clock, Scale, Trophy, X } from 'lucide-react';
import { useMemo } from 'react';
import { localInsights } from '@/lib/ai';
import { BADGES, memberStats } from '@/lib/gamification';
import { navigate } from '@/lib/router';
import { respondInvitation, useApp } from '@/lib/store';
import { templateById } from '@/lib/program';
import type { Member } from '@/lib/types';
import { capitalize, cn, dayKey, fmt, todayKey } from '@/lib/utils';
import { addDays, startOfWeek } from 'date-fns';
import { Avatar, Button, Card, ProgressBar, SectionTitle } from '@/components/ui';
import { BadgeMedal, Flame } from '@/components/visuals';
import { SessionRow } from '@/components/SessionCard';
import { HomeCalendar } from '@/components/HomeCalendar';
import { InstallCard } from '@/components/InstallCard';
import { InsightList } from '@/components/Insights';

const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`);

function BentoCard({ label, icon, tone, onClick, children }: { label: string; icon: React.ReactNode; tone: 'accent' | 'info' | 'none'; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex flex-col justify-between rounded-3xl border border-line bg-surface p-4 text-left transition-transform active:scale-[0.98]">
      <span className="mb-3 flex w-full items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted">{label}</span>
        <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full', tone === 'accent' && 'bg-accent/20 text-accent', tone === 'info' && 'bg-info/15 text-info')}>{icon}</span>
      </span>
      <span className="block w-full">{children}</span>
    </button>
  );
}

export function HomePage({ me }: { me: Member }) {
  const s = useApp();
  const stats = useMemo(() => memberStats(s, me.id), [s, me.id]);
  const today = todayKey();
  const mine = s.sessions.filter((x) => x.memberId === me.id).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')));
  const upcoming = mine.filter((x) => x.date > today && x.status === 'planifie').slice(0, 3);
  const invites = s.invitations.filter((i) => i.toId === me.id && i.status === 'en-attente');
  const unlocked = s.unlocked[me.id] ?? {};
  const nextBadge = BADGES.filter((b) => !unlocked[b.id])
    .map((b) => ({ b, p: b.progress(stats, s.members.length) }))
    .sort((a, b) => b.p[0] / b.p[1] - a.p[0] / a.p[1])[0];
  const insights = useMemo(() => localInsights(s, me).slice(0, 2), [s, me]);
  const loggedToday = s.health.some((h) => h.memberId === me.id && h.date === today);
  const hour = new Date().getHours();
  const weekStart = dayKey(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const lastWeekStart = dayKey(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), -7));
  const minutesBetween = (a: string, b: string) => stats.completed.filter((x) => x.date >= a && x.date < b).reduce((n, x) => n + (x.durationMin ?? 0), 0);
  const weekMinutes = minutesBetween(weekStart, '9999');
  const lastWeekMinutes = minutesBetween(lastWeekStart, weekStart);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">{capitalize(fmt(new Date(), 'EEEE d MMM'))}</p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{hour < 12 ? 'Bon matin' : hour < 18 ? 'Bonjour' : 'Bonsoir'} {me.name}</h1>
        </div>
        <button onClick={() => navigate('progres')} className={cn('flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold active:scale-95', stats.streak ? 'border-[#e2572b]/40 bg-[#e2572b]/15 text-[#f5a35c]' : 'border-line bg-surface-2 text-muted')}>
          <Flame size={16} live={stats.streak > 0} muted={!stats.streak} /> {stats.streak} sem.
        </button>
      </header>

      {invites.map((inv) => {
        const from = s.members.find((m) => m.id === inv.fromId);
        const t = templateById(s, inv.templateId);
        return (
          <Card key={inv.id} className="flex flex-col gap-3 border-accent/40 p-4 sm:flex-row sm:items-center">
            <Avatar member={from} size={40} />
            <div className="flex-1">
              <p className="text-sm font-semibold">{from?.name} t’invite à t’entraîner</p>
              <p className="text-sm text-muted">
                {t?.name} · {capitalize(fmt(inv.date, 'EEEE d MMMM'))}
                {inv.time && ` à ${inv.time}`}
              </p>
              {inv.message && <p className="mt-1 text-sm italic text-muted">« {inv.message} »</p>}
            </div>
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => respondInvitation(inv.id, true)}><Check size={16} /> Accepter</Button>
              <Button onClick={() => respondInvitation(inv.id, false)}><X size={16} /> Décliner</Button>
            </div>
          </Card>
        );
      })}

      <HomeCalendar me={me} />
      <InstallCard dismissible />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <BentoCard label="Objectif sem." icon={<CircleCheck size={16} />} tone="accent" onClick={() => navigate('calendrier')}>
          <p className="font-display text-2xl font-extrabold">{stats.weekDone} <span className="text-sm font-semibold text-faint">/ {stats.weekTarget} séances</span></p>
          <ProgressBar className="mt-2.5" value={stats.weekDone} max={stats.weekTarget} />
        </BentoCard>
        <BentoCard label="Temps actif" icon={<Clock size={16} />} tone="info" onClick={() => navigate('progres')}>
          <p className="font-display text-2xl font-extrabold">{fmtMinutes(weekMinutes)}</p>
          <p className="mt-2 text-xs text-muted">{lastWeekMinutes ? `${weekMinutes >= lastWeekMinutes ? '+' : ''}${Math.round(((weekMinutes - lastWeekMinutes) / lastWeekMinutes) * 100)} % vs sem. dern.` : 'cette semaine'}</p>
        </BentoCard>
        <BentoCard label={`Niveau ${stats.level}`} icon={<Trophy size={16} />} tone="accent" onClick={() => navigate('progres')}>
          <p className="font-display text-2xl font-extrabold">{stats.xp.toLocaleString('fr-CA')} <span className="text-sm font-semibold text-faint">XP</span></p>
          <ProgressBar className="mt-2.5" value={stats.xp - stats.levelFloor} max={stats.levelCeil - stats.levelFloor} color="#9ba2ae" />
        </BentoCard>
        <BentoCard label="Prochain badge" icon={nextBadge ? <BadgeMedal badge={nextBadge.b} unlocked={false} size={22} /> : <Trophy size={16} />} tone="none" onClick={() => navigate('progres')}>
          <p className="truncate text-sm font-bold">{nextBadge?.b.name ?? 'Tous débloqués'}</p>
          {nextBadge && <ProgressBar className="mt-2.5" value={nextBadge.p[0]} max={nextBadge.p[1]} color="#9ba2ae" />}
          {nextBadge && <p className="mt-1.5 text-xs text-muted">{Math.min(nextBadge.p[0], nextBadge.p[1]).toLocaleString('fr-CA')} / {nextBadge.p[1].toLocaleString('fr-CA')}</p>}
        </BentoCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <SectionTitle title="À venir" action={<Button size="sm" variant="ghost" onClick={() => navigate('calendrier')}>Calendrier <ArrowRight size={14} /></Button>} />
          <div className="space-y-2">
            {upcoming.map((x) => <SessionRow key={x.id} session={x} />)}
            {upcoming.length === 0 && <p className="text-sm text-muted">Aucune séance planifiée.</p>}
          </div>
        </section>
        <section>
          <SectionTitle title="La famille cette semaine" action={<Button size="sm" variant="ghost" onClick={() => navigate('famille')}>Voir <ArrowRight size={14} /></Button>} />
          <Card className="divide-y divide-line">
            {s.members.map((m) => {
              const st = memberStats(s, m.id);
              return (
                <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar member={m} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{m.name}{m.id === me.id && <span className="text-muted"> (toi)</span>}</span>
                      <span className="flex items-center gap-1 text-xs text-muted"><Flame size={14} muted={st.streak === 0} />{st.streak}</span>
                    </div>
                    <ProgressBar className="mt-1.5" value={st.weekDone} max={st.weekTarget} color={m.color} height={5} />
                  </div>
                </div>
              );
            })}
          </Card>
        </section>
      </div>

      <section>
        <SectionTitle title="Recommandations" sub="Selon ton objectif et tes dernières séances" action={<Button size="sm" variant="ghost" onClick={() => navigate('coach')}>Coach IA <ArrowRight size={14} /></Button>} />
        <InsightList items={insights} />
        {!loggedToday && (
          <button onClick={() => navigate('sante')} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-line px-4 py-3 text-left text-sm text-muted hover:border-faint hover:text-ink">
            <Scale size={17} /> Ajouter ton entrée santé du jour (poids, sommeil, stress)
          </button>
        )}
      </section>
    </div>
  );
}
