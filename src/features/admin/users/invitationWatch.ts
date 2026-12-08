import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { getUser, type AdminUser, type CredentialsOutcome } from '@/api/admin';
import { notify } from '@/components/ui/Toast';

/** Intervalle et durée maximale du suivi d'une invitation en cours d'envoi. */
const POLL_MS = 2000;
const MAX_POLLS = 30;

/**
 * Invitation (08/12/2026) : le serveur répond dès le compte enregistré et envoie l'e-mail juste après.
 * Résultat connu (credentialsSent vrai ou faux) : annoncé aussitôt. Envoi en cours (null) : annonce
 * immédiate, puis l'état du compte est relu jusqu'à l'envoi ou l'échec, annoncé à son tour.
 */
export function useAnnounceCredentials() {
    const queryClient = useQueryClient();

    return useCallback(
        (title: string, outcome: CredentialsOutcome, user: Pick<AdminUser, 'id' | 'email'>) => {
            if (outcome.credentialsSent === true) {
                notify({ tone: 'success', title, message: outcome.message });
                return;
            }
            if (outcome.credentialsSent === false) {
                notify({ tone: 'warning', title: 'Invitation non envoyée', message: outcome.message });
                return;
            }

            notify({ tone: 'info', title, message: outcome.message });

            const poll = (attempt: number) => {
                // Le suivi continue si l'administrateur change de page : le résultat s'annonce où qu'il soit.
                setTimeout(() => {
                    getUser(user.id)
                        .then((fresh) => {
                            const status = fresh.invitation?.status;

                            if (status === 'en_attente' || status === undefined) {
                                if (attempt < MAX_POLLS) poll(attempt + 1);
                                return;
                            }

                            void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

                            if (status === 'echec') {
                                notify({
                                    tone: 'warning',
                                    title: 'Invitation non envoyée',
                                    message: fresh.invitation?.error ?? `L'e-mail n'a pas pu être envoyé à ${user.email}. Renvoyez l'invitation une fois la messagerie vérifiée.`,
                                });
                            } else {
                                notify({ tone: 'success', title: 'Invitation envoyée', message: `L'invitation a été envoyée à ${user.email}.` });
                            }
                        })
                        // Compte illisible (droits, réseau) : on s'arrête, la liste affiche l'état à jour.
                        .catch(() => void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }));
                }, POLL_MS);
            };

            poll(1);
        },
        [queryClient],
    );
}
