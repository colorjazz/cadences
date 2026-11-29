import { Download, KeyRound, Loader2, LogIn, UserPlus, Users } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { createFamily, frError, joinFamily, logOut, resetPassword, signIn, signUp, type CloudStatus } from '@/lib/cloud';
import { addMember, loadLocal, setCurrentMember, update, useApp } from '@/lib/store';
import { Avatar, Button, Field, inputCls } from '@/components/ui';
import { MemberForm } from '@/components/MemberForm';
import { cn } from '@/lib/utils';

function Logo() {
  return (
    <svg width="44" height="44" viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="14" fill="#1d212a" />
      <path d="M14 40h8l5-16 7 22 6-14h10" fill="none" stroke="#f2a33a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">{children}</div>;
}

export function Splash({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 text-muted">
      <Logo />
      <p className="flex items-center gap-2 text-sm"><Loader2 size={15} className="animate-spin" /> {label}</p>
    </div>
  );
}

/** Écrans qui précèdent l'app quand la synchronisation en ligne est active. */
export function CloudGate({ status, children }: { status: CloudStatus; children: ReactNode }) {
  if (status.phase === 'off') return <>{children}</>;
  if (status.phase === 'demarrage') return <Splash />;
  if (status.phase === 'deconnecte') return <AuthScreen />;
  if (status.phase === 'sans-famille') return <FamilySetup email={status.user.email ?? ''} />;
  if (status.phase === 'chargement') return <Splash label={`Synchronisation de ${status.family.name}…`} />;
  return <ProfileGate uid={status.user.uid}>{children}</ProfileGate>;
}

function AuthScreen() {
  const [mode, setMode] = useState<'connexion' | 'inscription' | 'oubli'>('connexion');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'connexion') await signIn(email, password);
      else if (mode === 'inscription') await signUp(email, password);
      else {
        await resetPassword(email);
        setMsg({ ok: true, text: 'Courriel envoyé. Suis le lien pour choisir un nouveau mot de passe.' });
      }
    } catch (err) {
      setMsg({ text: frError(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <Logo />
      <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight">Cadence</h1>
      <p className="mt-1 text-muted">Ton programme, et la progression de toute la famille, synchronisés sur tous vos téléphones.</p>
      <div className="mt-8 inline-flex rounded-xl border border-line bg-surface-2 p-0.5">
        {(['connexion', 'inscription'] as const).map((m) => (
          <button key={m} onClick={() => { setMode(m); setMsg(null); }} className={cn('flex-1 rounded-[10px] px-4 py-2 text-sm font-medium', mode === m ? 'bg-ink text-bg' : 'text-muted')}>
            {m === 'connexion' ? 'Se connecter' : 'Créer un compte'}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <Field label="Courriel">
          <input className={inputCls} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        {mode !== 'oubli' && (
          <Field label="Mot de passe" hint={mode === 'inscription' ? 'Au moins 6 caractères.' : undefined}>
            <input className={inputCls} type="password" autoComplete={mode === 'inscription' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          </Field>
        )}
        {msg && <p className={cn('rounded-xl p-3 text-sm', msg.ok ? 'bg-ok/10 text-ok' : 'bg-bad/10 text-bad')}>{msg.text}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : mode === 'connexion' ? <LogIn size={16} /> : mode === 'inscription' ? <UserPlus size={16} /> : <KeyRound size={16} />}
          {mode === 'connexion' ? 'Se connecter' : mode === 'inscription' ? 'Créer mon compte' : 'Envoyer le lien'}
        </Button>
      </form>
      <button onClick={() => { setMode(mode === 'oubli' ? 'connexion' : 'oubli'); setMsg(null); }} className="mt-4 text-sm text-muted hover:text-ink">
        {mode === 'oubli' ? 'Retour à la connexion' : 'Mot de passe oublié?'}
      </button>
    </Screen>
  );
}

function FamilySetup({ email }: { email: string }) {
  const [mode, setMode] = useState<'choix' | 'creer' | 'rejoindre'>('choix');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const local = loadLocal();
  const hasLocal = Boolean(local?.members.length);
  const [importLocal, setImportLocal] = useState(hasLocal);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(frError(e));
      setBusy(false);
    }
  };
  return (
    <Screen>
      <p className="text-sm text-muted">Connecté : {email}</p>
      <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">Ta famille</h1>
      {mode === 'choix' && (
        <div className="mt-6 space-y-3">
          <button onClick={() => setMode('creer')} className="w-full rounded-2xl border border-line bg-surface p-4 text-left hover:border-faint">
            <p className="font-medium">Créer la famille</p>
            <p className="text-sm text-muted">Tu obtiendras un code à partager avec les autres membres.</p>
          </button>
          <button onClick={() => setMode('rejoindre')} className="w-full rounded-2xl border border-line bg-surface p-4 text-left hover:border-faint">
            <p className="font-medium">Rejoindre avec un code</p>
            <p className="text-sm text-muted">Un membre de ta famille te donne le code à 6 caractères.</p>
          </button>
        </div>
      )}
      {mode === 'creer' && (
        <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => createFamily(name, importLocal && local ? local : undefined)); }}>
          <Field label="Nom de la famille"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Famille Tremblay" autoFocus /></Field>
          {hasLocal && (
            <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-accent)]" checked={importLocal} onChange={(e) => setImportLocal(e.target.checked)} />
              <span><span className="flex items-center gap-1.5 font-medium"><Download size={14} /> Mettre en ligne les données de ce téléphone</span><span className="text-muted">{local!.members.map((m) => m.name).join(', ')} · {local!.sessions.filter((x) => x.status === 'complete').length} séances faites</span></span>
            </label>
          )}
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Users size={16} />} Créer la famille</Button>
        </form>
      )}
      {mode === 'rejoindre' && (
        <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => joinFamily(code)); }}>
          <Field label="Code de la famille">
            <input className={cn(inputCls, 'h-14 text-center font-mono text-2xl uppercase tracking-[0.3em]')} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} autoCapitalize="characters" autoComplete="off" autoFocus />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || code.length < 6}>{busy ? <Loader2 size={16} className="animate-spin" /> : null} Rejoindre</Button>
        </form>
      )}
      {error && <p className="mt-4 rounded-xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
      <div className="mt-8 flex justify-between text-sm">
        {mode !== 'choix' ? <button className="text-muted hover:text-ink" onClick={() => { setMode('choix'); setError(''); }}>Retour</button> : <span />}
        <button className="text-muted hover:text-ink" onClick={() => logOut()}>Se déconnecter</button>
      </div>
    </Screen>
  );
}

/** Relie le compte connecté à un profil de la famille. */
function ProfileGate({ uid, children }: { uid: string; children: ReactNode }) {
  const s = useApp();
  const mine = s.members.find((m) => m.uid === uid);
  const [creating, setCreating] = useState(false);
  const hasCurrent = Boolean(s.currentMemberId && s.members.some((m) => m.id === s.currentMemberId));
  useEffect(() => {
    if (!hasCurrent && mine) setCurrentMember(mine.id);
  }, [hasCurrent, mine]);
  if (hasCurrent) return <>{children}</>;
  if (mine) return <Splash />;
  const unlinked = s.members.filter((m) => !m.uid);
  if (creating || s.members.length === 0)
    return (
      <div className="mx-auto max-w-2xl px-5 pb-10 pt-[max(2.5rem,env(safe-area-inset-top))]">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Ton profil</h1>
        <p className="mb-5 text-sm text-muted">Ton programme est généré selon ton objectif et tes jours d’entraînement.</p>
        <MemberForm usedColors={s.members.map((m) => m.color)} submitLabel="Générer mon programme" onSubmit={(m) => { const id = addMember({ ...m, uid }); setCurrentMember(id); }} />
        {s.members.length > 0 && <Button variant="ghost" className="mt-3 w-full" onClick={() => setCreating(false)}>Retour</Button>}
      </div>
    );
  return (
    <Screen>
      <h1 className="font-display text-2xl font-semibold tracking-tight">Qui es-tu?</h1>
      <p className="mt-1 text-sm text-muted">Choisis ton profil s’il existe déjà dans la famille.</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {unlinked.map((m) => (
          <button key={m.id} onClick={() => update((st) => ({ ...st, currentMemberId: m.id, members: st.members.map((x) => (x.id === m.id ? { ...x, uid } : x)) }))} className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-5 active:bg-surface-2">
            <Avatar member={m} size={52} />
            <span className="font-medium">{m.name}</span>
          </button>
        ))}
      </div>
      <Button className="mt-4 w-full" onClick={() => setCreating(true)}><UserPlus size={16} /> Créer mon profil</Button>
      {unlinked.length === 0 && s.members.length > 0 && (
        <p className="mt-3 text-center text-xs text-faint">Tous les profils existants sont déjà reliés à un compte.</p>
      )}
    </Screen>
  );
}
