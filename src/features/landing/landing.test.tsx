import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { renderApp } from '@/test/renderWithRouter';

import { ROLES } from './content';

vi.mock('@/api/dashboard', () => ({
    fetchDashboard: vi.fn().mockResolvedValue({ scope: 'company', kpis: [], departments: [], activity: null, alerts: [] }),
}));

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

const USER: CurrentUser = {
    id: 1,
    name: 'Utilisateur Test',
    email: 'test@exemple.test',
    role: { key: 'collaborateur', label: 'Collaborateur' },
    permissions: [],
    department: null,
    must_change_password: false,
    last_login_at: null,
};

describe('page de présentation', () => {
    beforeEach(() => {
        vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(null);
    });

    it('accueille un visiteur à la racine du site et mène à la connexion', async () => {
        const { router } = renderApp('/');

        expect(await screen.findByRole('heading', { level: 1, name: /Centralisez, classez et sécurisez/ })).toBeInTheDocument();
        expect(router.state.location.pathname).toBe('/');

        const logins = screen.getAllByRole('link', { name: /Se connecter/ });
        expect(logins.length).toBeGreaterThan(0);
        logins.forEach((link) => expect(link).toHaveAttribute('href', '/connexion'));

        await userEvent.click(logins[0]!);
        expect(await screen.findByRole('heading', { name: 'Connexion sécurisée' })).toBeInTheDocument();
        expect(router.state.location.pathname).toBe('/connexion');
    });

    it('présente les huit rôles réels et aucune adresse de compte', async () => {
        const { container } = renderApp('/');
        await screen.findByRole('heading', { level: 2, name: /8 rôles, un périmètre pour chacun/ });

        expect(ROLES).toHaveLength(8);
        for (const role of ROLES) {
            expect(screen.getByRole('heading', { level: 3, name: role.title })).toBeInTheDocument();
        }
        // Aucune adresse e-mail ni démonstration : il n'existe pas de compte public.
        expect(container.textContent).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
        expect(container.textContent).not.toMatch(/démo/i);
    });

    it('déplie l’arborescence et bascule entre cabinet et entreprise', async () => {
        renderApp('/');

        const permanent = await screen.findByRole('button', { name: /00_PERMANENT/ });
        expect(permanent).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(permanent);
        expect(permanent).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByText('06 Relation cabinet')).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Entreprise' }));
        const tree = screen.getByRole('list', { name: /entreprise/ });
        expect(within(tree).getByText('10 Services')).toBeInTheDocument();
        expect(within(tree).queryByText('00_PERMANENT')).not.toBeInTheDocument();
    });

    it('ouvre le menu sur petit écran', async () => {
        renderApp('/');

        await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir le menu' }));
        const nav = screen.getByRole('navigation', { name: 'Navigation mobile' });
        expect(within(nav).getByRole('link', { name: 'Sécurité' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Fermer le menu' })).toHaveAttribute('aria-expanded', 'true');
    });

    it('laisse une personne connectée sur son tableau de bord', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue(USER);
        renderApp('/');

        expect(await screen.findByRole('heading', { name: 'Bonjour, Utilisateur' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { level: 1, name: /Centralisez, classez/ })).not.toBeInTheDocument();
    });
});
