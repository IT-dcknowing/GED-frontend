import { CircleAlert, Clock, MailCheck, Send } from 'lucide-react';

import type { AdminUser, InvitationStatus } from '@/api/admin';
import { Badge } from '@/components/ui/Badge';
import { formatDateTime } from '@/lib/format';

const STYLE: Record<Exclude<InvitationStatus, 'acceptee'>, { tone: 'gold' | 'red' | 'grey'; icon: typeof Send }> = {
    en_attente: { tone: 'grey', icon: Clock },
    envoyee: { tone: 'gold', icon: Send },
    echec: { tone: 'red', icon: CircleAlert },
    expiree: { tone: 'red', icon: Clock },
};

/**
 * État de l'invitation d'un compte (08/12/2026) : en attente, envoyée, non envoyée ou expirée. Rien une
 * fois l'invitation acceptée (mot de passe choisi) ; « Mot de passe à changer » pour un compte plus
 * ancien, sans suivi d'invitation.
 */
export function InvitationBadge({ user }: { user: AdminUser }) {
    const invitation = user.invitation;

    if (!invitation) {
        return user.must_change_password ? (
            <Badge tone="gold" icon={<Clock aria-hidden="true" className="size-3" />}>
                Mot de passe à changer
            </Badge>
        ) : null;
    }

    if (invitation.status === 'acceptee') return null;

    const { tone, icon: Icon } = STYLE[invitation.status];
    const title = [
        invitation.error,
        invitation.sent_at ? `Dernier envoi le ${formatDateTime(invitation.sent_at)}` : null,
        invitation.expires_at && invitation.status !== 'echec' ? `Mot de passe temporaire valable jusqu'au ${formatDateTime(invitation.expires_at)}` : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <Badge tone={tone} icon={<Icon aria-hidden="true" className="size-3" />} title={title || undefined}>
            {invitation.label}
        </Badge>
    );
}

/** Détail de l'invitation dans la fiche du compte : état, dernier envoi, validité et cause d'un échec. */
export function InvitationDetails({ user }: { user: AdminUser }) {
    const invitation = user.invitation;

    if (!invitation) {
        return <>{user.must_change_password ? 'Mot de passe temporaire à changer (compte créé avant le suivi des invitations)' : 'Aucune invitation en cours'}</>;
    }

    return (
        <>
            {invitation.status === 'acceptee' ? (
                <span className="inline-flex items-center gap-1.5">
                    <MailCheck aria-hidden="true" className="size-3.5 text-ok" />
                    Acceptée : la personne a choisi son mot de passe
                </span>
            ) : (
                <InvitationBadge user={user} />
            )}
            <span className="mt-1 block text-xs font-normal text-ink-2">
                {invitation.sent_at ? `Dernier envoi le ${formatDateTime(invitation.sent_at)}` : 'Aucun envoi réussi'}
                {invitation.expires_at && invitation.status !== 'acceptee' && (
                    <>
                        {' · '}
                        {invitation.status === 'expiree' ? 'Expirée le' : 'Valable jusqu’au'} {formatDateTime(invitation.expires_at)}
                    </>
                )}
            </span>
            {invitation.error && <span className="mt-1 block text-xs font-normal text-danger">{invitation.error}</span>}
        </>
    );
}
