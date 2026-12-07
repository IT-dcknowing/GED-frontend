import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ShareConfirmProvider, useShareConfirm, withShareConfirmation } from '@/components/ui/ShareConfirm';

const refusal = Object.assign(new Error('Request failed with status code 409'), {
    isAxiosError: true,
    response: { status: 409, data: { code: 'SHARE_CONFIRMATION_REQUIRED', message: '« Partagés avec tous » est visible par tous les membres.' } },
});

function Mover({ run }: { run: (confirm: boolean) => Promise<string> }) {
    const ask = useShareConfirm();
    const [result, setResult] = useState('');

    return (
        <>
            <button type="button" onClick={() => withShareConfirmation(ask, run).then(setResult, (e: Error) => setResult(e.message))}>
                Déplacer
            </button>
            <output>{result}</output>
        </>
    );
}

describe('confirmation de partage avec tous', () => {
    it('demande la confirmation puis renvoie la demande avec confirm_share', async () => {
        const user = userEvent.setup();
        const run = vi.fn((confirm: boolean) => (confirm ? Promise.resolve('déplacé') : Promise.reject(refusal)));
        render(
            <ShareConfirmProvider>
                <Mover run={run} />
            </ShareConfirmProvider>,
        );

        await user.click(screen.getByRole('button', { name: 'Déplacer' }));
        const dialog = await screen.findByRole('dialog', { name: 'Partager avec tous les membres ?' });
        expect(dialog).toHaveTextContent('« Partagés avec tous » est visible par tous les membres.');
        await user.click(screen.getByRole('button', { name: 'Partager avec tous' }));

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('déplacé'));
        expect(run).toHaveBeenNthCalledWith(1, false);
        expect(run).toHaveBeenNthCalledWith(2, true);
    });

    it('ne déplace rien si l’utilisateur renonce', async () => {
        const user = userEvent.setup();
        const run = vi.fn(() => Promise.reject(refusal));
        render(
            <ShareConfirmProvider>
                <Mover run={run} />
            </ShareConfirmProvider>,
        );

        await user.click(screen.getByRole('button', { name: 'Déplacer' }));
        await screen.findByRole('dialog', { name: 'Partager avec tous les membres ?' });
        await user.click(screen.getByRole('button', { name: 'Annuler' }));

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Déplacement annulé'));
        expect(run).toHaveBeenCalledTimes(1);
    });
});
