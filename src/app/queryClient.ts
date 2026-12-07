import { MutationCache, QueryCache, QueryClient, type DefaultOptions } from '@tanstack/react-query';
import { isAxiosError, isCancel } from 'axios';

import { apiErrorMessage } from '@/api/client';
import { notify } from '@/components/ui/Toast';

/**
 * Options propres à une requête ou une modification :
 * - silent : erreur non notifiée (rafraîchissement automatique, erreur traitée sur place par une page entière) ;
 * - errorTitle : titre de la notification d'erreur.
 */
type AppMeta = { silent?: boolean; errorTitle?: string };

declare module '@tanstack/react-query' {
    interface Register {
        queryMeta: AppMeta;
        mutationMeta: AppMeta;
    }
}

/**
 * Erreurs sans notification : requête annulée (session expirée côté navigateur), session fermée
 * (401 : retour à la connexion avec son message), partage avec tous refusé par l'utilisateur.
 */
export function isSilentError(error: unknown): boolean {
    if (isCancel(error)) return true;
    if (error instanceof Error && (error.name === 'CanceledError' || error.name === 'ShareCancelledError')) return true;

    return isAxiosError(error) && error.response?.status === 401;
}

/**
 * Client React Query de l'application (série 2, point 18) : toute erreur d'un chargement ou d'une
 * action est notifiée en haut à droite, avec un message compréhensible (apiErrorMessage : jamais de
 * trace, de chemin ni de requête ; le détail reste dans les journaux du serveur). Les écrans peuvent
 * garder un message sur place (champ de formulaire, page vide) : la notification s'y ajoute.
 */
export function createQueryClient(defaults: DefaultOptions = {}): QueryClient {
    const client: QueryClient = new QueryClient({
        queryCache: new QueryCache({
            onError: (error, query) => {
                if (query.meta?.silent || isSilentError(error)) return;
                notify({ tone: 'error', title: query.meta?.errorTitle ?? 'Chargement impossible', message: apiErrorMessage(error) });
            },
        }),
        mutationCache: new MutationCache({
            // Après toute modification réussie, toutes les données sont marquées périmées sans être
            // rechargées sur-le-champ : un autre écran (Validations, Tableau de bord...) les relira à son
            // ouverture, même dans le délai de fraîcheur. Chaque module recharge déjà lui-même les
            // données affichées qu'il modifie.
            onSuccess: () => {
                void client.invalidateQueries({ refetchType: 'none' });
            },
            onError: (error, _variables, _context, mutation) => {
                if (mutation.meta?.silent || isSilentError(error)) return;
                notify({ tone: 'error', title: mutation.meta?.errorTitle ?? 'Action impossible', message: apiErrorMessage(error) });
            },
        }),
        defaultOptions: defaults,
    });

    return client;
}
