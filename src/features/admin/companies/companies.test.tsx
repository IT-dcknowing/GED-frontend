import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import {
    createCompany,
    createCompanyAdministrator,
    listCompanies,
    setCompanyActive,
    updateCompany,
    type Company,
    type CompanyListResponse,
} from '@/api/companies';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/companies', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/companies')>()),
    listCompanies: vi.fn(),
    createCompany: vi.fn(),
    updateCompany: vi.fn(),
    setCompanyActive: vi.fn(),
    createCompanyAdministrator: vi.fn(),
}));

const PATH = '/administration/compagnies';
const LAZY = { timeout: 10000 };

const PLATFORM: CurrentUser = {
    id: 1,
    name: 'Super Admin',
    email: 'super@exemple.test',
    role: { key: 'super_admin', label: 'Super Administrateur' },
    permissions: ['companies.manage', 'users.manage'],
    department: null,
    company: null,
    must_change_password: false,
    last_login_at: null,
};

const COMPANY_ADMIN: CurrentUser = {
    ...PLATFORM,
    id: 2,
    name: 'Admin DCK',
    role: { key: 'admin_compagnie', label: 'Administrateur de compagnie' },
    permissions: ['users.manage'],
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
};

const DCK: Company = {
    id: 1,
    code: 'DCK',
    name: 'DC-KNOWING',
    rccm: null,
    dfe: null,
    address: 'Abidjan',
    phone: null,
    email: 'contact@dck.test',
    type: 'cabinet',
    type_label: 'Cabinet',
    is_active: true,
    users_count: 12,
    administrators: [{ id: 2, name: 'Admin DCK', email: 'admin@dck.test', is_active: true }],
    created_at: '2026-11-27T10:00:00+00:00',
};

function listResponse(data: Company[]): CompanyListResponse {
    return {
        data,
        meta: { current_page: 1, last_page: 1, per_page: 25, total: data.length, from: data.length ? 1 : null, to: data.length || null },
    };
}

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(PLATFORM);
    vi.mocked(listCompanies).mockReset().mockResolvedValue(listResponse([DCK]));
    vi.mocked(createCompany).mockReset();
    vi.mocked(updateCompany).mockReset();
    vi.mocked(setCompanyActive).mockReset();
    vi.mocked(createCompanyAdministrator).mockReset();
});

describe('module Compagnies', () => {
    it('affiche les compagnies au Super Administrateur et son menu', async () => {
        renderApp(PATH);

        expect(await screen.findByRole('heading', { level: 1, name: 'Compagnies' }, LAZY)).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Compagnies' })[0]).toHaveAttribute('href', PATH);
        const table = await screen.findByRole('table');
        expect(within(table).getByText('DCK')).toBeInTheDocument();
        expect(within(table).getByText('DC-KNOWING')).toBeInTheDocument();
        expect(within(table).getByText('Admin DCK')).toBeInTheDocument();
        expect(within(table).getByText('Active')).toBeInTheDocument();
        expect(screen.getAllByText('Plateforme GED').length).toBeGreaterThan(0);
    }, 15000);

    it('refuse le module à un administrateur de compagnie', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue(COMPANY_ADMIN);
        renderApp(PATH);

        expect(await screen.findByRole('heading', { name: /Accès refusé|accès refusé/i }, LAZY)).toBeInTheDocument();
        expect(listCompanies).not.toHaveBeenCalled();
        expect(screen.queryByRole('link', { name: 'Compagnies' })).not.toBeInTheDocument();
    }, 15000);

    it('crée une compagnie puis propose de créer son administrateur', async () => {
        const created: Company = { ...DCK, id: 2, code: 'NVC', name: 'Nouveau cabinet', users_count: 0, administrators: [] };
        vi.mocked(createCompany).mockResolvedValue(created);
        vi.mocked(createCompanyAdministrator).mockResolvedValue({
            user: {
                id: 9,
                name: 'Admin NVC',
                email: 'admin@nvc.test',
                role: { key: 'admin_compagnie', label: 'Administrateur de compagnie' },
                department: null,
                company: { id: 2, code: 'NVC', name: 'Nouveau cabinet' },
                is_active: true,
                must_change_password: true,
                locked_until: null,
                last_login_at: null,
                password_changed_at: null,
                created_at: null,
                created_by: null,
            },
            credentialsSent: true,
            message: 'Administrateur créé. Les identifiants de connexion ont été envoyés par e-mail à admin@nvc.test.',
        });
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle compagnie' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Nouvelle compagnie' });
        expect(within(dialog).queryByLabelText('Code *')).not.toBeInTheDocument();
        await userEvent.type(within(dialog).getByLabelText('Nom de la compagnie *'), 'Nouveau cabinet');
        expect(within(dialog).getByText(/NOU-01, ou le numéro suivant/)).toBeInTheDocument();
        await userEvent.click(within(dialog).getByRole('radio', { name: /Cabinet/ }));
        await userEvent.click(within(dialog).getByRole('button', { name: 'Créer la compagnie' }));

        await waitFor(() => expect(createCompany).toHaveBeenCalledWith(expect.objectContaining({ name: 'Nouveau cabinet', type: 'cabinet' })));
        expect(vi.mocked(createCompany).mock.calls[0]![0]).not.toHaveProperty('code');

        const adminDialog = await screen.findByRole('dialog', { name: 'Ajouter un administrateur' });
        await userEvent.type(within(adminDialog).getByLabelText('Nom complet *'), 'Admin NVC');
        await userEvent.type(within(adminDialog).getByLabelText('Adresse e-mail professionnelle *'), 'admin@nvc.test');
        await userEvent.click(within(adminDialog).getByRole('button', { name: 'Créer l’administrateur' }));

        await waitFor(() => expect(createCompanyAdministrator).toHaveBeenCalledWith(2, { name: 'Admin NVC', email: 'admin@nvc.test', must_change_password: false }));
        const messages = screen.getByLabelText('Messages de l’application');
        expect(await within(messages).findByText('Administrateur créé')).toBeInTheDocument();
        expect(within(messages).getByText(/envoyés par e-mail à admin@nvc.test/)).toBeInTheDocument();
    }, 20000);

    it('crée l’administrateur avec un mot de passe défini par le Super Administrateur', async () => {
        vi.mocked(createCompanyAdministrator).mockResolvedValue({
            user: {
                id: 9, name: 'Admin DCK', email: 'admin@dck.test', role: { key: 'admin_compagnie', label: 'Administrateur de compagnie' },
                department: null, company: { id: 1, code: 'DCK', name: 'DC-KNOWING' }, is_active: true, must_change_password: true,
                locked_until: null, last_login_at: null, password_changed_at: null, created_at: null, created_by: null,
            },
            credentialsSent: true,
            message: 'Administrateur créé. Les identifiants de connexion ont été envoyés par e-mail à admin@dck.test.',
        });
        renderApp(PATH);

        const table = await screen.findByRole('table', {}, LAZY);
        await userEvent.click(within(table).getAllByRole('button', { name: /Ajouter un administrateur/ })[0]!);
        const dialog = await screen.findByRole('dialog', { name: 'Ajouter un administrateur' });
        await userEvent.type(within(dialog).getByLabelText('Nom complet *'), 'Admin DCK');
        await userEvent.type(within(dialog).getByLabelText('Adresse e-mail professionnelle *'), 'admin@dck.test');
        await userEvent.click(within(dialog).getByRole('radio', { name: /Définir le mot de passe/ }));

        // Politique de mot de passe vérifiée avant l'envoi.
        await userEvent.type(within(dialog).getByLabelText('Mot de passe *'), 'court');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Créer l’administrateur' }));
        expect(await within(dialog).findByText('Au moins 8 caractères, avec une majuscule, une minuscule et un chiffre.')).toBeInTheDocument();
        expect(createCompanyAdministrator).not.toHaveBeenCalled();

        await userEvent.clear(within(dialog).getByLabelText('Mot de passe *'));
        await userEvent.type(within(dialog).getByLabelText('Mot de passe *'), 'AdminDck2026');
        await userEvent.type(within(dialog).getByLabelText('Confirmation *'), 'AdminDck2026');
        await userEvent.click(within(dialog).getByRole('checkbox', { name: /Exiger un changement/ }));
        await userEvent.click(within(dialog).getByRole('button', { name: 'Créer l’administrateur' }));

        await waitFor(() => expect(createCompanyAdministrator).toHaveBeenCalledWith(1, {
            name: 'Admin DCK', email: 'admin@dck.test', password: 'AdminDck2026', password_confirmation: 'AdminDck2026', must_change_password: true,
        }));
        expect(await screen.findByText('Administrateur créé')).toBeInTheDocument();
        expect(screen.queryByRole('dialog', { name: 'Compte créé' })).not.toBeInTheDocument();
    }, 30000);

    it('annonce le code généré à partir du nom, sans le faire saisir', async () => {
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle compagnie' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Nouvelle compagnie' });
        expect(within(dialog).getByText(/Généré automatiquement à partir du nom/)).toBeInTheDocument();
        await userEvent.type(within(dialog).getByLabelText('Nom de la compagnie *'), 'ABS Corporation');
        expect(within(dialog).getByText(/ABS-01, ou le numéro suivant/)).toBeInTheDocument();
    }, 15000);

    it('exige le type d’organisation à la création et le fige ensuite', async () => {
        vi.mocked(createCompany).mockResolvedValue({ ...DCK, id: 3, code: 'ACME', name: 'ACME Industries', type: 'entreprise', users_count: 0, administrators: [] });
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle compagnie' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Nouvelle compagnie' });
        await userEvent.type(within(dialog).getByLabelText('Nom de la compagnie *'), 'ACME Industries');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Créer la compagnie' }));

        expect(await within(dialog).findByText('Choisissez le type d’organisation : Cabinet ou Entreprise.')).toBeInTheDocument();
        expect(createCompany).not.toHaveBeenCalled();

        await userEvent.click(within(dialog).getByRole('radio', { name: /Entreprise/ }));
        expect(within(dialog).getByText(/services par défaut/)).toBeInTheDocument();
        // Fiche d'identité (02/12/2026) : sigle, forme juridique et signataire dès la création.
        await userEvent.type(within(dialog).getByLabelText('Sigle'), 'ACME');
        await userEvent.type(within(dialog).getByLabelText('Forme juridique'), 'SARL');
        await userEvent.type(within(dialog).getByLabelText('Signataire'), 'Awa Koné');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Créer la compagnie' }));
        await waitFor(() => expect(createCompany).toHaveBeenCalledWith(expect.objectContaining({
            type: 'entreprise', short_name: 'ACME', legal_form: 'SARL', signatory_name: 'Awa Koné', signatory_title: null,
        })));
    }, 20000);

    it('affiche le type et le fige en modification', async () => {
        renderApp(PATH);

        const table = await screen.findByRole('table', {}, LAZY);
        expect(within(table).getByText('Cabinet')).toBeInTheDocument();

        await userEvent.click(within(table).getByRole('button', { name: 'Modifier DC-KNOWING' }));
        const dialog = await screen.findByRole('dialog', { name: 'Modifier la compagnie' });
        expect(within(dialog).getByRole('radio', { name: /Cabinet/ })).toBeChecked();
        expect(within(dialog).getByRole('radio', { name: /Entreprise/ })).toBeDisabled();
    }, 15000);

    it('désactive une compagnie après confirmation', async () => {
        vi.mocked(setCompanyActive).mockResolvedValue({ ...DCK, is_active: false });
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Désactiver DC-KNOWING' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Désactiver la compagnie' });
        expect(within(dialog).getByText(/seront déconnectés/)).toBeInTheDocument();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Désactiver' }));

        await waitFor(() => expect(setCompanyActive).toHaveBeenCalledWith(1, false));
        expect(await screen.findByText('Compagnie désactivée')).toBeInTheDocument();
    }, 15000);
});
