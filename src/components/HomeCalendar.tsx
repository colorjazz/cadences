import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { CalendarPlus, ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { estimateMinutes, templateById } from '@/lib/program';
import { navigate } from '@/lib/router';
import { useApp } from '@/lib/store';
import type { Member, Session } from '@/lib/types';
import { capitalize, cn, dayKey, fmt, todayKey } from '@/lib/utils';
import { Avatar, Button, Card } from './ui';
import { Flame } from './visuals';
import { SessionRow } from './SessionCard';
import { PlanModal } from './PlanModals';

/** Calendrier du mois en page d'accueil : flammes pour les séances faites, points pour les séances prévues. */
export function HomeCalendar({ me }: { me: Member }) {
  const s = useApp();
  const today = todayKey();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(today);
  const [plan, setPlan] = useState(false);
  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }), [month]);
  const byDay = useMemo(() => {
    const map = new Map<string, Session[]>();
    s.sessions.forEach((x) => map.set(x.date, [...(map.get(x.date) ?? []), x]));
    return map;
  }, [s.sessions]);

  const mineOn = (k: string) => (byDay.get(k) ?? []).filter((x) => x.memberId === me.id);
  const othersOn = (k: string) => (byDay.get(k) ?? []).filter((x) => x.memberId !== me.id);
  const daySessions = mineOn(selected);
  const familyDay = othersOn(selected);
  const startable = selected === today ? daySessions.find((x) => x.status === 'planifie') : undefined;
  const t = startable ? templateById(s, startable.templateId) : undefined;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-3 pt-3">
        <button onClick={() => setMonth((m) => addMonths(m, -1))} className="rounded-xl p-2.5 text-muted active:bg-surface-2" aria-label="Mois précédent"><ChevronLeft size={18} /></button>
        <button onClick={() => { setMonth(startOfMonth(new Date())); setSelected(today); }} className="font-display text-base font-semibold">{capitalize(fmt(month, 'MMMM yyyy'))}</button>
        <button onClick={() => setMonth((m) => addMonths(m, 1))} className="rounded-xl p-2.5 text-muted active:bg-surface-2" aria-label="Mois suivant"><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 px-2 text-center text-[10px] font-medium uppercase tracking-wider text-faint">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <div key={i} className="py-1.5">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5 px-2 pb-2">
        {days.map((d) => {
          const key = dayKey(d);
          const mine = mineOn(key);
          const done = mine.some((x) => x.status === 'complete');
          const planned = mine.some((x) => x.status === 'planifie');
          const family = othersOn(key).length > 0;
          const isToday = key === today;
          const isSel = key === selected;
          return (
            <button
              key={key}
              onClick={() => setSelected(key)}
              aria-label={`${fmt(d, 'EEEE d MMMM')}${done ? ', séance faite' : planned ? ', séance prévue' : ''}`}
              className={cn('relative flex h-12 flex-col items-center justify-start rounded-xl pt-1', isSel ? 'bg-surface-2 ring-1 ring-accent/70' : 'active:bg-surface-2', !isSameMonth(d, month) && 'opacity-30')}
            >
              <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[13px]', isToday ? 'bg-accent font-semibold text-accent-ink' : 'text-ink')}>{d.getDate()}</span>
              <span className="mt-0.5 flex h-4 items-center gap-0.5">
                {done ? <Flame size={16} /> : planned ? <span className={cn('h-1.5 w-1.5 rounded-full', key < today ? 'border border-muted' : 'bg-muted')} /> : null}
                {family && !done && <span className="h-1 w-1 rounded-full bg-info/70" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-line p-3">
        <p className="mb-2 px-1 text-xs font-medium uppercase tracking-wider text-faint">{selected === today ? 'Aujourd’hui' : capitalize(fmt(selected, 'EEEE d MMMM'))}</p>
        {startable && t ? (
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="font-display text-lg font-semibold">{t.name}</p>
            <p className="text-xs text-muted">{t.focus} · {t.items.length} exercices · environ {estimateMinutes(t)} min{startable.time ? ` · ${startable.time}` : ''}</p>
            <Button variant="primary" size="lg" className="mt-3 w-full" onClick={() => navigate(`seance/${startable.id}`)}><Play size={16} /> Commencer la séance</Button>
          </div>
        ) : daySessions.length > 0 ? (
          <div className="space-y-2">{daySessions.map((x) => <SessionRow key={x.id} session={x} />)}</div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-3">
            <p className="text-sm text-muted">{selected < today ? 'Aucune séance ce jour-là.' : 'Repos. Rien de prévu.'}</p>
            {selected >= today && (
              <Button size="sm" onClick={() => (selected === today ? navigate('entrainements') : setPlan(true))}>
                <CalendarPlus size={14} /> {selected === today ? 'S’entraîner' : 'Planifier'}
              </Button>
            )}
          </div>
        )}
        {startable && daySessions.length > 1 && <div className="mt-2 space-y-2">{daySessions.filter((x) => x !== startable).map((x) => <SessionRow key={x.id} session={x} />)}</div>}
        {familyDay.length > 0 && (
          <div className="mt-3 space-y-1.5 px-1">
            {familyDay.map((x) => {
              const m = s.members.find((y) => y.id === x.memberId);
              return (
                <p key={x.id} className="flex items-center gap-2 text-xs text-muted">
                  <Avatar member={m} size={18} />
                  <span className="truncate">{m?.name} · {templateById(s, x.templateId)?.name}</span>
                  {x.status === 'complete' && <Flame size={13} />}
                </p>
              );
            })}
          </div>
        )}
      </div>
      <PlanModal me={me} open={plan} date={selected} onClose={() => setPlan(false)} />
    </Card>
  );
}
