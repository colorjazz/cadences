import { addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { CalendarPlus, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Eye, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EXERCISE_BY_ID, GROUP_LABEL } from '@/data/library';
import { estimateMinutes, templateById } from '@/lib/program';
import { navigate } from '@/lib/router';
import { useApp } from '@/lib/store';
import type { Member, MuscleGroup, Session } from '@/lib/types';
import { capitalize, cn, dayKey, fmt, todayKey } from '@/lib/utils';
import { Avatar } from './ui';
import { Flame } from './visuals';
import { PlanModal } from './PlanModals';

const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/**
 * Ligne de la semaine (dépliable en calendrier du mois) + grande carte de la séance du jour sélectionné.
 */
export function HomeCalendar({ me }: { me: Member }) {
  const s = useApp();
  const today = todayKey();
  const [selected, setSelected] = useState(today);
  const [expanded, setExpanded] = useState(false);
  const [anchor, setAnchor] = useState(() => new Date());
  const [plan, setPlan] = useState(false);

  const byDay = useMemo(() => {
    const map = new Map<string, Session[]>();
    s.sessions.forEach((x) => map.set(x.date, [...(map.get(x.date) ?? []), x]));
    return map;
  }, [s.sessions]);
  const mineOn = (k: string) => (byDay.get(k) ?? []).filter((x) => x.memberId === me.id);

  const days = useMemo(() => {
    if (!expanded) {
      const start = startOfWeek(anchor, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const m = startOfMonth(anchor);
    return eachDayOfInterval({ start: startOfWeek(m, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(m), { weekStartsOn: 1 }) });
  }, [anchor, expanded]);

  const shift = (dir: number) => setAnchor((a) => (expanded ? addMonths(a, dir) : addWeeks(a, dir)));
  const isCurrent = expanded ? isSameMonth(anchor, new Date()) : dayKey(startOfWeek(anchor, { weekStartsOn: 1 })) === dayKey(startOfWeek(new Date(), { weekStartsOn: 1 }));

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-line bg-surface p-3">
        <div className="mb-1 flex items-center justify-between px-1">
          <button onClick={() => shift(-1)} className="rounded-full p-2 text-faint active:bg-surface-2" aria-label={expanded ? 'Mois précédent' : 'Semaine précédente'}><ChevronLeft size={17} /></button>
          <button onClick={() => { setAnchor(new Date()); setSelected(today); }} className={cn('text-xs font-semibold', isCurrent ? 'text-muted' : 'text-accent')}>
            {expanded ? capitalize(fmt(anchor, 'MMMM yyyy')) : isCurrent ? 'Cette semaine' : `Semaine du ${fmt(startOfWeek(anchor, { weekStartsOn: 1 }), 'd MMM')}`}
          </button>
          <button onClick={() => shift(1)} className="rounded-full p-2 text-faint active:bg-surface-2" aria-label={expanded ? 'Mois suivant' : 'Semaine suivante'}><ChevronRight size={17} /></button>
        </div>
        {expanded && (
          <div className="grid grid-cols-7 text-center text-[11px] font-bold text-faint">
            {LETTERS.map((l, i) => <span key={i} className="py-1">{l}</span>)}
          </div>
        )}
        <div className="grid grid-cols-7 gap-1 text-center">
          {days.map((d, i) => {
            const key = dayKey(d);
            const mine = mineOn(key);
            const done = mine.some((x) => x.status === 'complete');
            const planned = mine.some((x) => x.status === 'planifie');
            const isSel = key === selected;
            const isToday = key === today;
            const out = expanded && !isSameMonth(d, anchor);
            return (
              <button
                key={key}
                onClick={() => setSelected(key)}
                aria-label={`${fmt(d, 'EEEE d MMMM')}${done ? ', séance faite' : planned ? ', séance prévue' : ''}`}
                className={cn('flex flex-col items-center gap-1 rounded-2xl py-1.5 transition-colors', isSel ? 'bg-surface-2' : 'active:bg-surface-2', out && 'opacity-30')}
              >
                {!expanded && <span className={cn('text-[11px] font-bold', isToday ? 'text-accent' : 'text-faint')}>{LETTERS[i]}</span>}
                <span
                  className={cn(
                    'relative flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all',
                    isSel ? 'scale-105 bg-accent text-accent-ink shadow-md shadow-accent/25' : done ? 'border border-accent/40 bg-accent/15 text-accent' : isToday ? 'border border-accent/50 text-ink' : 'bg-surface-2 text-muted',
                  )}
                >
                  {done && !isSel ? <Check size={15} strokeWidth={3} /> : d.getDate()}
                </span>
                <span className="flex h-3 items-center">
                  {done ? <Flame size={12} /> : planned ? <span className={cn('h-1.5 w-1.5 rounded-full', key < today ? 'border border-faint' : 'bg-muted')} /> : null}
                </span>
              </button>
            );
          })}
        </div>
        <button onClick={() => setExpanded((e) => !e)} className="mt-1 flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold text-faint active:bg-surface-2">
          {expanded ? 'Voir la semaine' : 'Voir le mois'}
          <ChevronDown size={14} className={cn('transition-transform', expanded && 'rotate-180')} />
        </button>
      </div>

      <DayHero me={me} date={selected} sessions={mineOn(selected)} others={(byDay.get(selected) ?? []).filter((x) => x.memberId !== me.id)} onPlan={() => setPlan(true)} />
      <PlanModal me={me} open={plan} date={selected >= today ? selected : today} onClose={() => setPlan(false)} />
    </div>
  );
}

function DayHero({ me, date, sessions, others, onPlan }: { me: Member; date: string; sessions: Session[]; others: Session[]; onPlan: () => void }) {
  const s = useApp();
  const today = todayKey();
  const isToday = date === today;
  const session = sessions.find((x) => x.status === 'planifie') ?? sessions[0];
  const t = session ? templateById(s, session.templateId) : undefined;
  const done = session?.status === 'complete';
  const missed = session && !done && date < today;
  const groups = t ? [...new Set(t.items.map((it) => EXERCISE_BY_ID[it.exerciseId]?.group).filter(Boolean))].slice(0, 4) as MuscleGroup[] : [];
  const partners = session?.groupId
    ? s.sessions.filter((x) => x.groupId === session.groupId && x.memberId !== me.id).map((x) => s.members.find((m) => m.id === x.memberId)!).filter(Boolean)
    : [];
  const next = !session
    ? s.sessions.filter((x) => x.memberId === me.id && x.status === 'planifie' && x.date > date).sort((a, b) => a.date.localeCompare(b.date))[0]
    : undefined;

  const label = done ? 'Séance complétée' : missed ? 'Séance manquée' : !session ? (date < today ? 'Aucune séance' : 'Repos') : isToday ? 'Séance du jour' : 'Planifiée';
  const badgeTone = done ? 'bg-ok/20 text-ok' : missed ? 'bg-bad/15 text-bad' : !session ? 'bg-info/20 text-info' : 'bg-accent/20 text-accent';

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-[#16181d] via-[#14161a] to-[#1c2118] p-6 shadow-xl">
      <div className={cn('pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full blur-3xl', !session ? 'bg-info/20' : 'bg-accent/20')} />
      <div className="relative space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider', badgeTone)}>
            {done ? <Flame size={13} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            {label}
          </span>
          <span className="flex items-center gap-1 text-xs font-semibold text-muted">
            {t ? <><Clock size={13} /> {estimateMinutes(t)} min</> : capitalize(fmt(date, 'EEE d MMM'))}
          </span>
        </div>

        {t ? (
          <>
            <div>
              {!isToday && <p className="text-xs font-semibold text-muted">{capitalize(fmt(date, 'EEEE d MMMM'))}{session?.time ? ` · ${session.time}` : ''}</p>}
              <h2 className="font-display text-2xl font-extrabold leading-snug tracking-tight">{t.name}</h2>
              <p className="mt-1.5 text-xs text-muted">
                {t.items.length} exercices · {t.focus}{isToday && session?.time ? ` · ${session.time}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {groups.map((g) => <span key={g} className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-ink/90">{GROUP_LABEL[g]}</span>)}
              {partners.length > 0 && (
                <span className="flex items-center gap-1.5 rounded-lg bg-white/10 py-0.5 pl-1 pr-2.5 text-[11px] font-medium">
                  {partners.map((p) => <Avatar key={p.id} member={p} size={18} />)} avec {partners.map((p) => p.name).join(', ')}
                </span>
              )}
            </div>
            {done ? (
              <button onClick={() => navigate(`seance/${session!.id}`)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 py-4 text-sm font-bold active:scale-[0.98]">
                <Eye size={17} /> Voir le résumé
              </button>
            ) : (
              <button
                onClick={() => navigate(`seance/${session!.id}`)}
                className={cn(
                  'flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-extrabold uppercase tracking-wide transition-transform active:scale-[0.98]',
                  isToday || missed ? 'bg-accent text-accent-ink shadow-lg shadow-accent/25' : 'border border-white/15 bg-white/10 text-ink',
                )}
              >
                <Play size={18} fill="currentColor" /> {isToday ? 'Démarrer la séance' : missed ? 'Faire cette séance' : 'Voir la séance'}
              </button>
            )}
          </>
        ) : (
          <>
            <div>
              <h2 className="font-display text-2xl font-extrabold leading-snug tracking-tight">{date < today ? 'Rien d’enregistré' : 'Journée de récupération'}</h2>
              <p className="mt-1.5 text-xs text-muted">
                {next ? `Prochaine séance : ${templateById(s, next.templateId)?.name}, ${fmt(next.date, 'EEEE d MMMM')}` : 'Aucune séance prévue.'}
              </p>
            </div>
            {date >= today && (
              <button
                onClick={() => (isToday ? navigate('entrainements') : onPlan())}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-info py-4 text-sm font-extrabold uppercase tracking-wide text-bg active:scale-[0.98]"
              >
                {isToday ? <><Play size={18} fill="currentColor" /> S’entraîner quand même</> : <><CalendarPlus size={18} /> Planifier une séance</>}
              </button>
            )}
          </>
        )}

        {others.length > 0 && (
          <div className="space-y-1 border-t border-white/10 pt-3">
            {others.map((x) => {
              const m = s.members.find((y) => y.id === x.memberId);
              return (
                <p key={x.id} className="flex items-center gap-2 text-xs text-muted">
                  <Avatar member={m} size={18} />
                  <span className="truncate">{m?.name} · {templateById(s, x.templateId)?.name}</span>
                  {x.status === 'complete' && <Flame size={12} />}
                </p>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
