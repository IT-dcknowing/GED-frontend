import { isAxiosError } from 'axios';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

/*
| Partage involontaire (07/12/2026, série 2, point 9) : le serveur refuse de déplacer un document ou
| un dossier confidentiel vers un emplacement ouvert à tous (« Partagés avec tous », rubrique ouverte)
| tant que le partage n'est pas confirmé (409 SHARE_CONFIRMATION_REQUIRED). Cette fenêtre pose la
| question ; la demande n'est renvoyée, avec la confirmation, que si l'utilisateur accepte.
*/

type Ask = (message: string) => Promise<boolean>;

const ShareConfirmContext = createContext<Ask>(() => Promise.resolve(false));

export const SHARE_CONFIRMATION_REQUIRED = 'SHARE_CONFIRMATION_REQUIRED';

/** Erreur levée quand l'utilisateur renonce au partage : rien n'a été déplacé. */
export class ShareCancelledError extends Error {
    constructor() {
        super('Déplacement annulé : rien n\'a été partagé.');
        this.name = 'ShareCancelledError';
    }
}

export function isShareConfirmation(error: unknown): error is { response: { data: { message: string } } } {
    return isAxiosError<{ code?: string }>(error) && error.response?.status === 409 && error.response.data?.code === SHARE_CONFIRMATION_REQUIRED;
}

/**
 * Lance l'action ; si le serveur demande une confirmation de partage, pose la question puis relance
 * l'action avec la confirmation. Refus : ShareCancelledError.
 */
export async function withShareConfirmation<T>(ask: Ask, run: (confirmShare: boolean) => Promise<T>): Promise<T> {
    try {
        return await run(false);
    } catch (error) {
        if (!isShareConfirmation(error)) throw error;
        if (!(await ask(error.response.data.message))) throw new ShareCancelledError();

        return run(true);
    }
}

export function ShareConfirmProvider({ children }: { children: ReactNode }) {
    const [message, setMessage] = useState<string | null>(null);
    const resolver = useRef<((ok: boolean) => void) | null>(null);

    const ask = useCallback<Ask>(
        (text) =>
            new Promise<boolean>((resolve) => {
                resolver.current = resolve;
                setMessage(text);
            }),
        [],
    );

    const close = (ok: boolean) => {
        resolver.current?.(ok);
        resolver.current = null;
        setMessage(null);
    };

    return (
        <ShareConfirmContext.Provider value={ask}>
            {children}
            <ConfirmDialog
                open={message !== null}
                title="Partager avec tous les membres ?"
                subtitle="L'élément quitte un dossier confidentiel."
                confirmLabel="Partager avec tous"
                danger
                onConfirm={() => close(true)}
                onCancel={() => close(false)}
            >
                <p>{message}</p>
                <p className="mt-2">Après le déplacement, tous les membres de l'organisation pourront le consulter. Le partage est enregistré dans le journal.</p>
            </ConfirmDialog>
        </ShareConfirmContext.Provider>
    );
}

export function useShareConfirm(): Ask {
    return useContext(ShareConfirmContext);
}
