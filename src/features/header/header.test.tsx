import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { listNotifications, readAllNotifications, readNotification, searchGlobal } from '@/api/header';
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
    listNotifications: vi.fn(),
    readNotification: vi.fn(),
    readAllNotifications: vi.fn(),
}));

const LAZY = { timeout: 10000 };
const PATH = '/profil/mot-de-passe';

const USER: CurrentUser = {
    id: 5,
    name: 'Jean-Baptiste Koffi',
    email: 'jb.koffi@exemple.test',
    role: { key: 'resp_dept', label: 'Responsable de Département', scope: 'departement' },
    permissions: ['documents.validate', 'documents.submit'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(USER);
    vi.mocked(listNotifications).mockReset().mockResolvedValue({
        data: [
            { id: 5, kind: 'document.submitted', icon: 'stamp', text: 'Document à valider : « TVA octobre » (KANGA DISTRIBUTION), déposé par Yann Gomis.', link: '/validations', read: false, created_at: '2026-11-30T10:00:00+00:00' },
            { id: 4, kind: 'document.approved', icon: 'circle-check', text: 'Votre document « Bilan » a été validé.', link: '/validations', read: true, created_at: '2026-11-29T10:00:00+00:00' },
        ],
        unread: 1,
    });
    vi.mocked(readNotification).mockReset().mockResolvedValue();
    vi.mocked(readAllNotifications).mockReset().mockResolvedValue();
    vi.mocked(searchGlobal).mockReset().mockResolvedValue({
        q: 'kanga',
        documents: [{ id: 11, name: '2026-10-31_CLI-0042_DECL-TVA_DGI_TVA-octobre.pdf', label: 'TVA octobre', status: 'attente', status_label: 'En attente', space: 'client', client: { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION' }, folder_id: 7, folder_path: 'CLI-0042/EX_2026/02 Fiscal/01 TVA' }],
        clients: [{ id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION', is_active: true }],
        folders: [],
    });
});

describe("En-tête", () => {
    it('affiche les notifications non lues et ouvre le module concerné', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        const bell = await screen.findByRole('button', { name: 'Notifications, 1 non lue' }, LAZY);
        await user.click(bell);
        const panel = screen.getByRole('region', { name: 'Notifications' });
        expect(within(panel).getByText(/TVA octobre/)).toBeInTheDocument();

        await user.click(within(panel).getByRole('button', { name: 'Tout marquer comme lu' }));
        await waitFor(() => expect(readAllNotifications).toHaveBeenCalled());

        await user.click(within(panel).getByText(/TVA octobre/));
        await waitFor(() => expect(readNotification).toHaveBeenCalledWith(5));
        expect(await screen.findByRole('heading', { level: 1, name: /Validations|Mes dépôts/ }, LAZY)).toBeInTheDocument();
    }, 30000);

    it('cherche dans le périmètre et ouvre un client dans l\'explorateur', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await user.type(await screen.findByRole('searchbox', { name: 'Recherche globale' }, LAZY), 'kanga');
        await waitFor(() => expect(searchGlobal).toHaveBeenCalledWith('kanga'));
        const results = await screen.findByRole('region', { name: 'Résultats de la recherche' });
        expect(within(results).getByText('TVA octobre')).toBeInTheDocument();

        await user.click(within(results).getByRole('button', { name: /KANGA DISTRIBUTION\s*CLI-0042/ }));
        expect(await screen.findByRole('heading', { level: 1, name: 'Explorateur documentaire' }, LAZY)).toBeInTheDocument();
    }, 30000);
});

describe('en-tête et menu (04/12/2026)', () => {
    it("affiche le nom de l'organisation, sans le répéter dans le fil d'Ariane", async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({
            ...USER,
            company: { id: 1, code: 'ENT', name: 'ENTREPRISE ANGRÉ', short_name: 'Abidjan, Angré 7eme tranche', type: 'entreprise' },
        });
        renderApp(PATH);

        const nav = (await screen.findAllByRole('complementary', { name: 'Navigation principale' }, LAZY))[0] as HTMLElement;
        expect(within(nav).getByText('ENTREPRISE ANGRÉ')).toBeInTheDocument();
        expect(screen.queryByText('Abidjan, Angré 7eme tranche')).not.toBeInTheDocument();
        expect(within(screen.getByRole('navigation', { name: "Fil d'Ariane" })).queryByText(/ENTREPRISE ANGRÉ|GED /)).not.toBeInTheDocument();
    }, 20000);

    it('ne propose au Super Administrateur ni Clients, ni Départements, ni Exercices annuels', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({
            ...USER,
            role: { key: 'super_admin', label: 'Super Administrateur' },
            permissions: ['companies.manage', 'users.manage', 'roles.manage', 'habilitations.manage', 'journal.view'],
            company: null,
        });
        renderApp(PATH);

        const nav = (await screen.findAllByRole('complementary', { name: 'Navigation principale' }, LAZY))[0] as HTMLElement;
        expect(within(nav).getByRole('link', { name: /Compagnies/ })).toBeInTheDocument();
        expect(within(nav).getByRole('link', { name: /Utilisateurs et rôles/ })).toBeInTheDocument();
        for (const name of [/Clients/, /Départements/, /Exercices annuels/, /Explorateur/, /Validations/, /Paramètres/]) {
            expect(within(nav).queryByRole('link', { name })).not.toBeInTheDocument();
        }
    }, 20000);
});
