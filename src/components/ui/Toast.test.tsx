import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders, CanceledError } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '@/app/queryClient';
import { notify, ToastProvider } from '@/components/ui/Toast';

/** Erreur HTTP telle que l'API la renvoie. */
function httpError(status: number, data: unknown): AxiosError {
    const config = { headers: new AxiosHeaders() };

    return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, { status, statusText: '', headers: {}, config, data });
}

function zone() {
    return screen.getByLabelText('Messages de l’application');
}

afterEach(() => {
    vi.useRealTimers();
});

describe('Notifications globales (série 2, point 18)', () => {
    it('affiche en haut à droite, colore selon la gravité, ferme seule ou à la demande', () => {
        vi.useFakeTimers();
        render(<ToastProvider>contenu</ToastProvider>);

        act(() => {
            notify({ tone: 'error', title: 'Action impossible', message: 'Une erreur est survenue sur le serveur. Veuillez réessayer.' });
            notify({ tone: 'success', title: 'Document partagé' });
        });
        const error = within(zone()).getByRole('alert');
        expect(error).toHaveTextContent('Erreur : Action impossible');
        expect(error).toHaveClass('bg-danger');
        expect(within(zone()).getByRole('status')).toHaveClass('bg-ok');
        expect(zone()).toHaveClass('fixed', 'top-[70px]', 'right-4');

        // Succès : 4,5 s ; erreur : 8 s (le temps de lire).
        act(() => vi.advanceTimersByTime(5000));
        expect(within(zone()).queryByRole('status')).not.toBeInTheDocument();
        expect(within(zone()).getByRole('alert')).toBeInTheDocument();

        fireEvent.click(within(zone()).getByRole('button', { name: 'Fermer la notification' }));
        expect(within(zone()).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('suspend la fermeture au survol et fusionne les messages identiques', () => {
        vi.useFakeTimers();
        render(<ToastProvider>contenu</ToastProvider>);

        act(() => notify({ tone: 'error', title: 'Action impossible', message: 'Refusé.' }));
        act(() => notify({ tone: 'error', title: 'Suppression impossible', message: 'Refusé.' }));
        expect(within(zone()).getAllByRole('alert')).toHaveLength(1);
        expect(within(zone()).getByRole('alert')).toHaveTextContent('Suppression impossible');

        fireEvent.mouseEnter(within(zone()).getByRole('alert'));
        act(() => vi.advanceTimersByTime(20000));
        expect(within(zone()).getByRole('alert')).toBeInTheDocument();
        fireEvent.mouseLeave(within(zone()).getByRole('alert'));
        act(() => vi.advanceTimersByTime(9000));
        expect(within(zone()).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('notifie toute erreur du serveur, sans détail technique, sauf les cas silencieux', async () => {
        const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
        const fail = (error: unknown) => () => Promise.reject(error);

        function Screen() {
            useQuery({ queryKey: ['a'], queryFn: fail(httpError(500, { message: 'SQLSTATE[42S22] /var/www/app/Models/Document.php', exception: 'QueryException', trace: [] })) });
            useQuery({ queryKey: ['b'], queryFn: fail(httpError(500, {})), meta: { silent: true } });
            useQuery({ queryKey: ['c'], queryFn: fail(new CanceledError()) });
            useQuery({ queryKey: ['d'], queryFn: fail(httpError(401, { code: 'SESSION_EXPIRED' })) });
            const save = useMutation({ mutationFn: fail(httpError(422, { message: 'Données invalides.', errors: { label: ['Le libellé est obligatoire.'] } })) });

            return (
                <button type="button" onClick={() => save.mutate()}>
                    Enregistrer
                </button>
            );
        }

        render(
            <QueryClientProvider client={client}>
                <ToastProvider>
                    <Screen />
                </ToastProvider>
            </QueryClientProvider>,
        );

        const loading = await within(zone()).findByRole('alert');
        expect(loading).toHaveTextContent('Chargement impossible');
        expect(loading).toHaveTextContent('Une erreur est survenue sur le serveur. Veuillez réessayer');
        expect(loading).not.toHaveTextContent(/SQLSTATE|\/var\/www|QueryException/);

        fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
        expect(await within(zone()).findByText('Le libellé est obligatoire.')).toBeInTheDocument();
        expect(within(zone()).getByText('Action impossible')).toBeInTheDocument();
        // Une notification par erreur : ni la requête silencieuse, ni l'annulation, ni la session fermée.
        expect(within(zone()).getAllByRole('alert')).toHaveLength(2);
    });
});
