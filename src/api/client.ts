import axios, { CanceledError, isAxiosError, type InternalAxiosRequestConfig } from 'axios';

import { emitAuthEvent } from '@/app/authEvents';
import { BACKGROUND_HEADER, isIdleExpired, noteServerTouch, stopIdleTracking } from '@/lib/idle';

/**
 * Client HTTP unique vers l'API Laravel.
 * Authentification Sanctum par cookie de session : le jeton CSRF (cookie XSRF-TOKEN)
 * est renvoyé automatiquement par Axios dans l'en-tête X-XSRF-TOKEN.
 */
export const api = axios.create({
    baseURL: '/api/v1',
    withCredentials: true,
    withXSRFToken: true,
    headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    },
});

/** Obtient le cookie CSRF de Sanctum, à appeler avant les requêtes d'authentification. */
export async function ensureCsrfCookie(): Promise<void> {
    await api.get('/sanctum/csrf-cookie', { baseURL: '' });
}

type LaravelErrorBody = {
    message?: string;
    code?: string;
    errors?: Record<string, string[]>;
};

type RetriableConfig = InternalAxiosRequestConfig & { _csrfRetried?: boolean };

/** Routes dont la réponse 401 est attendue et traitée sur place (pas de redirection globale). */
const SELF_HANDLED_401 = ['/auth/me', '/auth/login', '/auth/logout'];

/*
| Inactivité (règle E1) : délai dépassé, aucune requête ne part (elle serait refusée en 401) ;
| l'interface ferme la session et revient à la connexion. Une requête lancée par l'utilisateur
| (sans l'en-tête X-GED-Background) relance le délai côté serveur.
*/
api.interceptors.request.use((config) => {
    const url = config.url ?? '';

    if (isIdleExpired() && !SELF_HANDLED_401.some((path) => url.startsWith(path))) {
        // Une seule fermeture : la session est close côté serveur, puis retour à la connexion.
        stopIdleTracking();
        void api
            .post('/auth/logout')
            .catch(() => undefined)
            .finally(() => emitAuthEvent('session-expired'));

        throw new CanceledError("Session expirée après une période d'inactivité.");
    }

    if (!config.headers?.has?.(BACKGROUND_HEADER)) {
        noteServerTouch();
    }

    return config;
});

api.interceptors.response.use(undefined, async (error: unknown) => {
    if (!isAxiosError<LaravelErrorBody>(error) || !error.response || !error.config) {
        throw error;
    }

    const config = error.config as RetriableConfig;
    const { status, data } = error.response;
    const url = config.url ?? '';

    // Jeton CSRF expiré : on en obtient un nouveau et on rejoue la requête une seule fois.
    if (status === 419 && !config._csrfRetried) {
        config._csrfRetried = true;
        await ensureCsrfCookie();

        return api.request(config);
    }

    if (status === 401 && data?.code === 'ACCOUNT_DISABLED') {
        emitAuthEvent('account-disabled');
    } else if (status === 401 && data?.code === 'SESSION_EXPIRED') {
        // Fermée par le serveur après inactivité, quelle que soit la requête (y compris /auth/me).
        emitAuthEvent('session-expired');
    } else if (status === 401 && !SELF_HANDLED_401.some((path) => url.startsWith(path))) {
        emitAuthEvent('session-expired');
    } else if (status === 403 && data?.code === 'PASSWORD_CHANGE_REQUIRED') {
        emitAuthEvent('password-change-required');
    }

    throw error;
});

/** Message lisible par l'utilisateur à partir d'une erreur d'appel à l'API. */
export function apiErrorMessage(error: unknown): string {
    // Renoncement à un partage avec tous (ShareConfirm) : message rédigé pour l'utilisateur.
    if (error instanceof Error && error.name === 'ShareCancelledError') {
        return error.message;
    }

    // Dépôt par lots interrompu (api/explorer.ts) : nombre de fichiers déjà enregistrés et motif du refus.
    if (error instanceof Error && error.name === 'PartialDepositError' && 'deposited' in error) {
        return `${String(error.deposited)} fichier(s) déposé(s), puis le lot suivant a été refusé : ${apiErrorMessage((error as Error & { reason?: unknown }).reason)}`;
    }

    if (!isAxiosError<LaravelErrorBody>(error)) {
        return 'Une erreur inattendue est survenue.';
    }

    if (!error.response) {
        return 'Le serveur ne répond pas. Vérifiez votre connexion puis réessayez.';
    }

    const { status, data } = error.response;
    const firstFieldError = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;

    if (firstFieldError) {
        return firstFieldError;
    }

    if (status === 419) {
        return 'Votre session a expiré. Réessayez.';
    }

    // Erreurs du serveur dont le message est rédigé pour l'utilisateur (sans détail technique) :
    // configuration incomplète (503) ou erreur inattendue (500).
    if (status >= 500 && (data?.code === 'SERVER_CONFIGURATION' || data?.code === 'SERVER_ERROR') && data.message) {
        return data.message;
    }

    if (status >= 500) {
        return 'Une erreur est survenue sur le serveur. Veuillez réessayer ; si le problème persiste, contactez l\'administrateur.';
    }

    // Réponse sans message lisible (page d'erreur du serveur web, avertissement PHP avant le JSON, etc.).
    if (typeof data !== 'object' || data === null || !data.message) {
        return `Le serveur a renvoyé une réponse inattendue (code ${status}). Réessayez ; si l’erreur persiste, prévenez l’administrateur.`;
    }

    return data.message;
}
