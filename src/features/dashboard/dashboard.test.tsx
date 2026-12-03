import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { fetchDashboard, type DashboardData } from '@/api/dashboard';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/dashboard', () => ({ fetchDashboard: vi.fn() }));

const DIRECTOR: CurrentUser = {
    id: 3,
    name: 'Awa Koné',
    email: 'a.kone@exemple.test',
    role: { key: 'directeur', label: 'Directeur' },
    permissions: ['journal.view'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const DATA: DashboardData = {
    scope: 'company',
    kpis: [
        { key: 'clients', label: 'Clients suivis', value: 12, icon: 'building', link: '/clients', hint: null, tone: null },
        { key: 'documents', label: 'Documents visibles', value: null, icon: 'file-text', link: null, hint: 'Avec le module Documents', tone: null },
        { key: 'active_exercises', label: 'Exercices actifs', value: 9, icon: 'layers', link: '/exercices', hint: null, tone: 'green' },
    ],
    departments: [
        { id: 1, code: 'DEP-01', name: 'Comptabilité', clients: 8 },
        { id: 2, code: 'DEP-02', name: 'Fiscalité', clients: 4 },
    ],
    activity: [
        { id: 1, occurred_at: '2026-11-29T09:30:00+00:00', event: 'auth.login', label: 'Connexion', success: true, who: 'Fatou Bamba', target: null },
    ],
    alerts: [{ tone: 'gold', icon: 'layers', message: '3 client(s) actif(s) sans exercice 2026.', link: '/exercices' }],
};

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(DIRECTOR);
    vi.mocked(fetchDashboard).mockReset().mockResolvedValue(DATA);
});

describe('tableau de bord (étape E)', () => {
    it('affiche l’accueil, les indicateurs réels et signale ceux des modules à venir', async () => {
        renderApp('/');

        expect(await screen.findByRole('heading', { name: 'Bonjour, Awa' })).toBeInTheDocument();
        expect(await screen.findByRole('link', { name: /12\s*Clients suivis/ })).toHaveAttribute('href', '/clients');
        expect(screen.getByLabelText('Documents visibles : non disponible')).toHaveTextContent('Avec le module Documents');
        expect(screen.getAllByRole('link', { name: 'Tableau de bord' })[0]).toHaveAttribute('href', '/');
    });

    it('présente la répartition, l’activité et les alertes', async () => {
        const user = userEvent.setup();
        const { router } = renderApp('/');

        const bars = await screen.findByRole('list', { name: 'Clients par département' });
        expect(within(bars).getByText('Comptabilité')).toBeInTheDocument();
        expect(within(bars).getByText('8')).toBeInTheDocument();
        expect(screen.getByText('Fatou Bamba')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /3 client\(s\) actif\(s\) sans exercice 2026\./ }));
        await waitFor(() => expect(router.state.location.pathname).toBe('/exercices'), { timeout: 10000 });
    });

    it('réserve le journal aux profils autorisés', async () => {
        vi.mocked(fetchDashboard).mockResolvedValue({ ...DATA, activity: null, alerts: [] });
        renderApp('/');

        expect(await screen.findByText("Le journal d'activité est réservé aux profils autorisés.")).toBeInTheDocument();
        expect(screen.getByText('Aucune alerte : tout est à jour dans votre périmètre.')).toBeInTheDocument();
    });

    it('adapte le tableau de bord et le menu à une entreprise', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({
            ...DIRECTOR,
            permissions: ['journal.view', 'departments.manage'],
            company: { id: 2, code: 'ACME', name: 'ACME Industries', type: 'entreprise', modules: ['services'], internal_space_label: 'Espace Entreprise' },
        });
        vi.mocked(fetchDashboard).mockResolvedValue({
            ...DATA,
            organization_type: 'entreprise',
            kpis: [{ key: 'services', label: 'Services actifs', value: 6, icon: 'briefcase', link: '/departements', hint: null, tone: null }],
            departments: [{ id: 5, code: 'FIN', name: 'Finances', documents: 7 }],
            alerts: [],
        });
        renderApp('/');

        const bars = await screen.findByRole('list', { name: 'Documents par service' });
        expect(within(bars).getByText('Finances')).toBeInTheDocument();
        expect(within(bars).getByText('7')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Ouvrir les documents' })).toHaveAttribute('href', '/explorateur');
        expect(screen.queryByRole('link', { name: 'Ouvrir les clients' })).not.toBeInTheDocument();

        const nav = screen.getAllByRole('complementary', { name: 'Navigation principale' })[0]!;
        expect(within(nav).getByRole('link', { name: 'Services' })).toHaveAttribute('href', '/departements');
        for (const name of ['Clients', 'Exercices annuels', 'Dossiers permanents', 'Archives']) {
            expect(within(nav).queryByRole('link', { name })).not.toBeInTheDocument();
        }
        expect(screen.getAllByText('GED · Entreprise').length).toBeGreaterThan(0);
    });

    it('refuse l’accès direct à un module de cabinet pour une entreprise', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({
            ...DIRECTOR,
            company: { id: 2, code: 'ACME', name: 'ACME Industries', type: 'entreprise', modules: ['services'], internal_space_label: 'Espace Entreprise' },
        });
        renderApp('/clients');

        expect(await screen.findByRole('heading', { name: /accès refusé/i }, { timeout: 10000 })).toBeInTheDocument();
    });
});
