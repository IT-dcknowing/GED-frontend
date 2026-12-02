import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { archiveAction, archivesSummary, fetchArchives, type ArchiveExercise } from '@/api/archives';
import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/archives', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/archives')>()),
    fetchArchives: vi.fn(),
    archivesSummary: vi.fn(),
    archiveAction: vi.fn(),
}));

const LAZY = { timeout: 10000 };

const DIRECTOR: CurrentUser = {
    id: 2,
    name: 'Jean Kouassi',
    email: 'j.kouassi@exemple.test',
    role: { key: 'directeur', label: 'Directeur du Cabinet' },
    permissions: ['archives.confirm', 'archives.reopen', 'documents.validate', 'documents.download'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const base: ArchiveExercise = {
    id: 7,
    year: 2025,
    status: 'cloture',
    client: { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION' },
    folder_id: 30,
    documents: 12,
    unfinished: 0,
    closed_on: '2026-01-15',
    closed_by: 'Jean Kouassi',
    proposal: { by: 'Awa Traoré', at: '2026-11-20T10:00:00+00:00', own: false },
    archived_at: null,
    archived_by: null,
    can: { propose: false, withdraw: false, confirm: true, reopen: false },
};

const archived: ArchiveExercise = {
    ...base,
    id: 8,
    year: 2023,
    status: 'archive',
    proposal: null,
    archived_at: '2026-02-01T09:00:00+00:00',
    archived_by: 'Jean Kouassi',
    can: { propose: false, withdraw: false, confirm: false, reopen: true },
};

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(DIRECTOR);
    vi.mocked(fetchArchives).mockReset().mockResolvedValue({ candidates: [base], archived: [archived], can: { propose: false, confirm: true, reopen: true } });
    vi.mocked(archivesSummary).mockReset().mockResolvedValue({ count: 1 });
    vi.mocked(archiveAction).mockReset();
});

describe('Archives', () => {
    it("confirme l'archivage après la case à cocher", async () => {
        const user = userEvent.setup();
        vi.mocked(archiveAction).mockResolvedValue({ exercise: { ...base, status: 'archive' } as ArchiveExercise, message: "Archivage confirmé : l'exercice est en lecture seule." });
        renderApp('/archives');

        expect(await screen.findByRole('heading', { level: 1, name: 'Archives' }, LAZY)).toBeInTheDocument();
        expect(await screen.findByText(/En attente, Awa Traoré/)).toBeInTheDocument();
        expect(await screen.findByRole('link', { name: /Archives, 1 à traiter/ })).toHaveAttribute('href', '/archives');

        await user.click(screen.getByRole('button', { name: 'Confirmer' }));
        const dialog = await screen.findByRole('dialog', { name: "Confirmer l'archivage ?" });
        const confirm = within(dialog).getByRole('button', { name: "Confirmer l'archivage" });
        expect(confirm).toBeDisabled();
        await user.click(within(dialog).getByRole('checkbox'));
        await user.click(confirm);
        await waitFor(() => expect(archiveAction).toHaveBeenCalledWith(7, 'confirm', undefined));
        expect(await screen.findByText("Archivage confirmé : l'exercice est en lecture seule.")).toBeInTheDocument();
    }, 30000);

    it('refuse une proposition et rouvre un exercice archivé avec un motif', async () => {
        const user = userEvent.setup();
        vi.mocked(archiveAction).mockResolvedValue({ exercise: base, message: 'Action enregistrée.' });
        renderApp('/archives');

        await user.click(await screen.findByRole('button', { name: 'Refuser' }, LAZY));
        let dialog = await screen.findByRole('dialog', { name: 'Refuser la proposition' });
        await user.type(within(dialog).getByRole('textbox'), 'Pièces à compléter');
        await user.click(within(dialog).getByRole('button', { name: 'Refuser la proposition' }));
        await waitFor(() => expect(archiveAction).toHaveBeenCalledWith(7, 'refuse', 'Pièces à compléter'));

        const archivedTable = screen.getByRole('region', { name: 'Dossiers archivés, conservation contrôlée' });
        expect(within(archivedTable).getByText('Lecture seule')).toBeInTheDocument();
        await user.click(within(archivedTable).getByRole('button', { name: 'Rouvrir' }));
        dialog = await screen.findByRole('dialog', { name: 'Réouverture exceptionnelle' });
        const ok = within(dialog).getByRole('button', { name: 'Autoriser la réouverture' });
        await user.type(within(dialog).getByRole('textbox'), 'Trop court');
        await user.clear(within(dialog).getByRole('textbox'));
        await user.type(within(dialog).getByRole('textbox'), 'court');
        expect(ok).toBeDisabled();
        await user.type(within(dialog).getByRole('textbox'), ' : correction du commissaire aux comptes');
        await user.click(ok);
        await waitFor(() => expect(archiveAction).toHaveBeenCalledWith(8, 'reopen', 'court : correction du commissaire aux comptes'));
    }, 30000);

    it('est refusé sans droit d\'archivage', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...DIRECTOR, permissions: ['documents.download'] });
        renderApp('/archives');

        expect(await screen.findByRole('heading', { level: 1, name: 'Accès refusé' }, LAZY)).toBeInTheDocument();
        expect(fetchArchives).not.toHaveBeenCalled();
    }, 20000);
});
