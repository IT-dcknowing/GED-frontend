import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { logout } from '@/api/auth';
import { api } from '@/api/client';
import { emitAuthEvent } from '@/app/authEvents';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useCurrentUser } from '@/features/auth/useAuth';
import { idleLimitMs, markActivity, remainingMs, serverTouchDue, setIdleLimit, startIdleTracking, stopIdleTracking } from '@/lib/idle';

/** Avertissement affiché avant la fermeture de la session. */
const WARNING_MS = 2 * 60 * 1000;
const CHECK_MS = 10 * 1000;
const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll', 'mousemove'] as const;

function formatRemaining(ms: number): string {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;

    return minutes > 0 ? `${minutes} min ${String(seconds).padStart(2, '0')} s` : `${seconds} s`;
}

/**
 * Inactivité (règle E1) : après le délai fixé par le serveur (60 minutes par défaut) sans action de
 * l'utilisateur, la session est fermée et l'utilisateur revient à la connexion avec un message.
 * Deux minutes avant, une fenêtre propose de rester connecté. Une action de l'utilisateur relance
 * aussi le délai côté serveur (au plus toutes les 5 minutes), même sans autre requête.
 */
export function IdleSession() {
    const { data: user } = useCurrentUser();
    const [remaining, setRemaining] = useState<number | null>(null);
    const expired = useRef(false);

    useEffect(() => {
        setIdleLimit(user?.session_idle_minutes);
    }, [user?.session_idle_minutes]);

    useEffect(() => {
        startIdleTracking();
        expired.current = false;

        const touchServer = () => {
            // Requête de l'utilisateur (sans en-tête X-GED-Background) : relance le délai côté serveur.
            void api.get('/auth/me').catch(() => undefined);
        };

        let lastMark = 0;
        const onActivity = () => {
            const now = Date.now();
            if (expired.current || now - lastMark < 1000) return;
            // Avertissement affiché : seul le bouton « Rester connecté » prolonge la session.
            if (remainingMs(now) <= WARNING_MS) return;
            lastMark = now;
            markActivity(now);
            if (serverTouchDue(now)) touchServer();
        };

        const check = () => {
            if (expired.current) return;
            const left = remainingMs();

            if (left <= 0) {
                expired.current = true;
                setRemaining(null);
                stopIdleTracking();
                // Fermeture côté serveur (sans effet si elle est déjà fermée), puis retour à la connexion.
                void logout()
                    .catch(() => undefined)
                    .finally(() => emitAuthEvent('session-expired'));

                return;
            }

            setRemaining(left <= WARNING_MS ? left : null);
        };

        EVENTS.forEach((event) => window.addEventListener(event, onActivity, { passive: true, capture: true }));
        document.addEventListener('visibilitychange', check);
        window.addEventListener('focus', check);
        const timer = window.setInterval(check, CHECK_MS);

        return () => {
            EVENTS.forEach((event) => window.removeEventListener(event, onActivity, { capture: true }));
            document.removeEventListener('visibilitychange', check);
            window.removeEventListener('focus', check);
            window.clearInterval(timer);
            stopIdleTracking();
        };
    }, []);

    // Compte à rebours de l'avertissement, à la seconde.
    useEffect(() => {
        if (remaining === null) return;
        const tick = window.setTimeout(() => setRemaining(Math.max(0, remainingMs())), 1000);

        return () => window.clearTimeout(tick);
    }, [remaining]);

    const stay = () => {
        markActivity();
        setRemaining(null);
        void api.get('/auth/me').catch(() => undefined);
    };

    const leave = () => {
        expired.current = true;
        setRemaining(null);
        stopIdleTracking();
        void logout()
            .catch(() => undefined)
            .finally(() => emitAuthEvent('session-expired'));
    };

    return (
        <Modal
            open={remaining !== null}
            onClose={stay}
            icon={Clock}
            tone="gold"
            title="Votre session va expirer"
            subtitle={`Sans action de votre part, vous serez déconnecté dans ${formatRemaining(remaining ?? 0)}.`}
            footer={
                <>
                    <Button variant="secondary" onClick={leave}>
                        Se déconnecter
                    </Button>
                    <Button onClick={stay} data-autofocus>
                        Rester connecté
                    </Button>
                </>
            }
        >
            <p className="text-[13px] text-ink-2">
                Pour protéger les documents, la session se ferme après {Math.round(idleLimitMs() / 60000)} minutes d'inactivité. Les rafraîchissements automatiques (notifications) ne
                comptent pas comme une activité.
            </p>
        </Modal>
    );
}
