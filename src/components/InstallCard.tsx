import { Download, Share, SquarePlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card } from './ui';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Android/Chrome : l'événement arrive tôt, on le garde pour plus tard.
let deferred: InstallEvent | null = null;
const subs = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    subs.forEach((f) => f());
  });
}

const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
const isIos = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
const DISMISS = 'cadence-install-masque';

/** Invite à ajouter l'app à l'écran d'accueil (Android : bouton; iPhone : marche à suivre). */
export function InstallCard({ dismissible }: { dismissible?: boolean }) {
  const [, force] = useState(0);
  const [hidden, setHidden] = useState(() => dismissible && localStorage.getItem(DISMISS) === '1');
  useEffect(() => {
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  if (hidden || isStandalone()) return null;
  const ios = isIos();
  if (!ios && !deferred) return null;
  return (
    <Card className="relative p-4">
      {dismissible && (
        <button className="absolute right-2 top-2 rounded-lg p-2 text-faint" aria-label="Masquer" onClick={() => { localStorage.setItem(DISMISS, '1'); setHidden(true); }}>
          <X size={16} />
        </button>
      )}
      <p className="pr-8 text-sm font-semibold">Installer Cadence sur ton téléphone</p>
      {ios ? (
        <ol className="mt-2 space-y-1.5 text-sm text-muted">
          <li className="flex items-center gap-2">1. Dans Safari, touche <Share size={15} className="text-info" /> <span className="text-ink">Partager</span></li>
          <li className="flex items-center gap-2">2. Choisis <SquarePlus size={15} className="text-ink" /> <span className="text-ink">Sur l’écran d’accueil</span></li>
          <li>3. Ouvre Cadence depuis l’icône pour recevoir les notifications.</li>
        </ol>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Une icône sur l’écran d’accueil, plein écran, et ça fonctionne même sans réseau au gym.</p>
          <Button variant="primary" className="mt-3" onClick={async () => { await deferred?.prompt(); deferred = null; force((n) => n + 1); }}>
            <Download size={15} /> Installer
          </Button>
        </>
      )}
    </Card>
  );
}
