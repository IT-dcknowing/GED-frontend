/*
| Inactivité (règle E1, 30 minutes par défaut ; la durée vient du serveur : session_idle_minutes).
|
| Seules les actions de l'utilisateur comptent (souris, clavier, défilement, toucher). Les
| rafraîchissements automatiques de l'interface (notifications, pastilles du menu) portent l'en-tête
| X-GED-Background : ils ne prolongent pas la session côté serveur. Le dernier instant d'activité est
| partagé entre les onglets (localStorage). Une fois le délai dépassé, l'interface ne lance plus de
| requête : elle ferme la session et revient à la connexion, sans appel refusé (401) au passage.
*/

export const BACKGROUND_HEADER = 'X-GED-Background';

/** En-têtes d'une requête lancée par l'interface elle-même (pas par l'utilisateur). */
export const BACKGROUND = { headers: { [BACKGROUND_HEADER]: '1' } } as const;

const STORAGE_KEY = 'ged.last-activity';

/** Une action de l'utilisateur relance le délai côté serveur au plus toutes les 5 minutes. */
export const SERVER_TOUCH_MS = 5 * 60 * 1000;

let limitMs = 30 * 60 * 1000;
let tracking = false;
let memory = Date.now();
let lastServerTouch = Date.now();

export function setIdleLimit(minutes: number | undefined): void {
    if (minutes && minutes > 0) limitMs = minutes * 60 * 1000;
}

export function idleLimitMs(): number {
    return limitMs;
}

export function lastActivity(): number {
    try {
        const stored = Number(window.localStorage.getItem(STORAGE_KEY));
        if (Number.isFinite(stored) && stored > 0) return Math.max(stored, memory);
    } catch {
        // Stockage indisponible : la valeur en mémoire suffit pour cet onglet.
    }

    return memory;
}

export function markActivity(now = Date.now()): void {
    memory = now;
    try {
        window.localStorage.setItem(STORAGE_KEY, String(now));
    } catch {
        // Stockage indisponible : la valeur en mémoire suffit pour cet onglet.
    }
}

/** Délai restant avant la fermeture de la session, en millisecondes (négatif : dépassé). */
export function remainingMs(now = Date.now()): number {
    return limitMs - (now - lastActivity());
}

/** Vrai quand la session doit être considérée comme fermée (suivi actif uniquement). */
export function isIdleExpired(now = Date.now()): boolean {
    return tracking && remainingMs(now) <= 0;
}

export function startIdleTracking(): void {
    tracking = true;
    markActivity();
    lastServerTouch = Date.now();
}

export function stopIdleTracking(): void {
    tracking = false;
}

/** Une requête de l'utilisateur vient de relancer le délai côté serveur. */
export function noteServerTouch(now = Date.now()): void {
    lastServerTouch = now;
}

export function serverTouchDue(now = Date.now()): boolean {
    return now - lastServerTouch >= SERVER_TOUCH_MS;
}
