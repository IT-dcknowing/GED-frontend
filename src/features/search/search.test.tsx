import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { searchGlobal } from '@/api/header';
import { fetchSearchFilters, searchDocuments, type DocumentSearchHit } from '@/api/search';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/header', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/header')>()),
    searchGlobal: vi.fn(),
    listNotifications: vi.fn().mockResolvedValue({ data: [], unread: 0 }),
}));

vi.mock('@/api/search', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/search')>()),
    searchDocuments: vi.fn(),
    fetchSearchFilters: vi.fn(),
}));

const LAZY = { timeout: 10000 };

const USER: CurrentUser = {
    id: 5,
    name: 'Yann Gomis',
    email: 'y.gomis@exemple.test',
    role: { key: 'collaborateur', label: 'Collaborateur', scope: 'departement' },
    permissions: ['documents.view'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const HIT: DocumentSearchHit = {
    id: 11,
    name: '2026-01-15_CLI-0042_FACT-ACH_Orange-CI.pdf',
    label: 'Facture janvier',
    tiers: 'Orange CI',
    status: 'depose',
    status_label: 'Déposé',
    type: { id: 3, code: 'FACT-ACH', name: 'Facture fournisseur (achat)' },
    extension: 'pdf',
    document_date: '2026-01-15',
    deposited_at: '2026-02-02T09:00:00+00:00',
    depositor: 'Yann Gomis',
    space: 'client',
    client: { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION' },
    shared: false,
    folder: { id: 7, name: '01 Achats', path: ['EX_2026', 'Pièces comptables', 'Achats'] },
    matches: ['Type', 'Contenu'],
    excerpt: [
        { text: 'Net à payer : ', hit: false },
        { text: 'facture', hit: true },
        { text: ' du mois de janvier', hit: false },
    ],
    can: { download: true },
};

const SHARED: DocumentSearchHit = { ...HIT, id: 12, name: 'Budget-2027.pdf', shared: true, folder: null, excerpt: null, matches: ['Nom'], can: { download: false } };

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(USER);
    vi.mocked(fetchSearchFilters).mockReset().mockResolvedValue({
        types: [{ id: 3, code: 'FACT-ACH', name: 'Facture fournisseur (achat)' }],
        extensions: ['pdf', 'xlsx'],
        clients: [{ id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION' }],
    });
    vi.mocked(searchDocuments)
        .mockReset()
        .mockImplementation(async (params, page) =>
            page === 1
                ? { q: params.q ?? '', data: [HIT, SHARED], meta: { total: 3, page: 1, per_page: 2, has_more: true } }
                : { q: params.q ?? '', data: [{ ...HIT, id: 13, name: 'Autre-facture.pdf' }], meta: { total: 3, page: 2, per_page: 2, has_more: false } },
        );
    vi.mocked(searchGlobal).mockReset().mockResolvedValue({ q: 'facture', documents_total: 3, documents: [], clients: [], folders: [] });
});

describe('Recherche documentaire', () => {
    it("présente l'emplacement, les informations trouvées et l'extrait, puis les résultats suivants", async () => {
        const user = userEvent.setup();
        renderApp('/recherche?q=facture');

        expect(await screen.findByRole('heading', { level: 1, name: 'Recherche' }, LAZY)).toBeInTheDocument();
        await waitFor(() => expect(searchDocuments).toHaveBeenCalledWith(expect.objectContaining({ q: 'facture' }), 1, expect.anything()));
        const results = await screen.findByRole('list', { name: 'Documents trouvés' }, LAZY);
        expect(screen.getByText('3 documents trouvés')).toBeInTheDocument();

        const [first, second] = within(results).getAllByRole('listitem');
        expect(within(first!).getByRole('link', { name: HIT.name })).toHaveAttribute('href', '/explorateur?client=1&folder=7&document=11');
        expect(first).toHaveTextContent('Facture fournisseur (achat) · Orange CI · Daté du 15/01/2026 · Déposé le 02/02/2026');
        expect(first).toHaveTextContent('KANGA DISTRIBUTION');
        expect(first).toHaveTextContent('Achats');
        expect(first).toHaveTextContent('Trouvé dans : Type, Contenu');
        expect(within(first!).getByText('facture', { selector: 'mark' })).toBeInTheDocument();
        expect(within(first!).getByRole('link', { name: `Ouvrir le dossier de ${HIT.name}` })).toHaveAttribute('href', '/explorateur?client=1&folder=7');
        expect(within(first!).getByRole('link', { name: `Télécharger ${HIT.name}` })).toBeInTheDocument();

        // Partagé hors du périmètre : ouvert depuis « Partagés avec moi », sans dossier ni téléchargement.
        expect(within(second!).getByRole('link', { name: SHARED.name })).toHaveAttribute('href', '/partages');
        expect(within(second!).getByText('Partagé avec vous')).toBeInTheDocument();
        expect(within(second!).queryByRole('link', { name: /Ouvrir le dossier/ })).not.toBeInTheDocument();
        expect(within(second!).queryByRole('link', { name: /Télécharger/ })).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Afficher plus de résultats (1 restants)' }));
        expect(await within(results).findByRole('link', { name: 'Autre-facture.pdf' })).toBeInTheDocument();
        expect(searchDocuments).toHaveBeenCalledWith(expect.objectContaining({ q: 'facture' }), 2, expect.anything());
        expect(screen.queryByRole('button', { name: /Afficher plus/ })).not.toBeInTheDocument();
    }, 30000);

    it('filtre par type et par période, sans mot saisi', async () => {
        const user = userEvent.setup();
        renderApp('/recherche');

        expect(await screen.findByText('Saisissez au moins 2 caractères ou choisissez un filtre.', {}, LAZY)).toBeInTheDocument();
        expect(searchDocuments).not.toHaveBeenCalled();

        const type = screen.getByLabelText('Type de document');
        await within(type).findByRole('option', { name: 'Facture fournisseur (achat)' });
        await user.selectOptions(type, '3');
        await waitFor(() => expect(searchDocuments).toHaveBeenLastCalledWith(expect.objectContaining({ type_id: 3 }), 1, expect.anything()));

        await user.selectOptions(screen.getByLabelText('Période sur'), 'document');
        await user.type(screen.getByLabelText('Du'), '2026-01-01');
        await waitFor(() => expect(searchDocuments).toHaveBeenLastCalledWith(expect.objectContaining({ type_id: 3, date_field: 'document', from: '2026-01-01' }), 1, expect.anything()));

        await user.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
        expect(await screen.findByText('Saisissez au moins 2 caractères ou choisissez un filtre.')).toBeInTheDocument();
    }, 30000);

    it("s'ouvre depuis la recherche de l'en-tête avec les mots saisis", async () => {
        const user = userEvent.setup();
        renderApp('/profil/mot-de-passe');

        const box = await screen.findByRole('searchbox', { name: 'Recherche globale' }, LAZY);
        await user.type(box, 'facture');
        await user.click(await screen.findByRole('button', { name: 'Voir les 3 documents trouvés' }, LAZY));

        expect(await screen.findByRole('heading', { level: 1, name: 'Recherche' }, LAZY)).toBeInTheDocument();
        expect(screen.getByLabelText('Mots recherchés')).toHaveValue('facture');
        await waitFor(() => expect(searchDocuments).toHaveBeenCalledWith(expect.objectContaining({ q: 'facture' }), 1, expect.anything()));
    }, 30000);
});
