import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { fetchJournalOptions, listJournal, type JournalEntry } from '@/api/journal';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/journal', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/journal')>()),
    listJournal: vi.fn(),
    fetchJournalOptions: vi.fn(),
}));

const LAZY = { timeout: 10000 };

const DIRECTOR: CurrentUser = {
    id: 2,
    name: 'Directeur Test',
    email: 'directeur@exemple.test',
    role: { key: 'directeur', label: 'Directeur du Cabinet' },
    permissions: ['journal.view', 'documents.download'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const ENTRY: JournalEntry = {
    id: 41,
    occurred_at: '2026-11-30T09:15:00+00:00',
    event: { key: 'document.deleted', label: 'Suppression logique de document' },
    category: { key: 'documents', label: 'Documents' },
    result: 'success',
    email: 'a.kone@exemple.test',
    user: { id: 4, name: 'Awa Koné' },
    actor: { id: 4, name: 'Awa Koné' },
    target: '2026-03-31_CLI-0042_REL-BQ_SGBCI_Releve-mars.pdf',
    company_id: 1,
    ip: '127.0.0.1',
    user_agent: 'Mozilla/5.0',
    details: { document: { id: 9, name: '2026-03-31_CLI-0042_REL-BQ_SGBCI_Releve-mars.pdf' }, reason: 'Doublon', truncated: false },
};

const page = (data: JournalEntry[]) => ({ data, meta: { current_page: 1, last_page: 1, per_page: 50, total: data.length, from: data.length ? 1 : null, to: data.length || null } });

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(DIRECTOR);
    vi.mocked(listJournal).mockReset().mockResolvedValue(page([ENTRY]));
    vi.mocked(fetchJournalOptions).mockReset().mockResolvedValue({
        categories: [
            { key: 'auth', label: 'Connexion et sécurité' },
            { key: 'documents', label: 'Documents' },
        ],
        events: [
            { key: 'auth.login.failed', label: 'Connexion échouée', category: 'auth' },
            { key: 'document.deleted', label: 'Suppression logique de document', category: 'documents' },
        ],
        users: [{ id: 4, name: 'Awa Koné', email: 'a.kone@exemple.test' }],
        companies: [],
        export_limit: 10000,
    });
});

describe("Journal d'activité", () => {
    it('liste les entrées, filtre par catégorie et prépare l\'export filtré', async () => {
        const user = userEvent.setup();
        renderApp('/journal');

        expect(await screen.findByRole('heading', { level: 1, name: "Journal d'activité" }, LAZY)).toBeInTheDocument();
        const table = await screen.findByRole('table');
        expect(within(table).getByText('Suppression logique de document')).toBeInTheDocument();
        expect(within(table).getByText('2026-03-31_CLI-0042_REL-BQ_SGBCI_Releve-mars.pdf')).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: "Journal d'activité" })[0]).toHaveAttribute('href', '/journal');

        await user.selectOptions(await screen.findByRole('combobox', { name: 'Filtrer par catégorie' }), 'documents');
        await waitFor(() => expect(listJournal).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'documents', page: 1 })));
        const actions = screen.getByRole('combobox', { name: 'Filtrer par action' });
        expect(within(actions).queryByText('Connexion échouée')).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Exporter/ })).toHaveAttribute('href', '/api/v1/admin/audit-logs/export?category=documents');
    }, 20000);

    it("ouvre le détail d'une entrée avec les informations enregistrées", async () => {
        const user = userEvent.setup();
        renderApp('/journal');

        await user.click(await screen.findByRole('button', { name: /Détail de l'entrée Suppression logique de document/ }, LAZY));
        const panel = await screen.findByRole('dialog', { name: 'Suppression logique de document' });
        expect(within(panel).getByText('127.0.0.1')).toBeInTheDocument();
        expect(within(panel).getByText('Motif')).toBeInTheDocument();
        expect(within(panel).getByText('Doublon')).toBeInTheDocument();
        expect(within(panel).getByText('Non')).toBeInTheDocument();
    }, 20000);

    it('refuse une période incohérente sans interroger le serveur', async () => {
        const user = userEvent.setup();
        renderApp('/journal');

        await screen.findByRole('table', {}, LAZY);
        vi.mocked(listJournal).mockClear();
        await user.type(screen.getByLabelText('Période : du'), '2026-12-01');
        await user.type(screen.getByLabelText('Période : au'), '2026-11-01');
        expect(await screen.findByText('La date de fin doit suivre la date de début.')).toBeInTheDocument();
        expect(listJournal).not.toHaveBeenCalledWith(expect.objectContaining({ from: '2026-12-01', to: '2026-11-01' }));
    }, 20000);

    it("est refusé sans le droit journal.view", async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...DIRECTOR, permissions: ['documents.download'] });
        renderApp('/journal');

        expect(await screen.findByRole('heading', { level: 1, name: /Accès refusé|Accès non autorisé/ }, LAZY)).toBeInTheDocument();
        expect(listJournal).not.toHaveBeenCalled();
    }, 20000);
});
