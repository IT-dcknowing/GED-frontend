import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    createUser,
    customizeRole,
    deleteRole,
    resetRoleCustomization,
    resetUserPassword,
    getUser,
    listDepartments,
    listLoginRules,
    listRoleMembers,
    listRoles,
    listUsers,
    setUserActive,
    unlockUser,
    updateRole,
    updateUser,
    type AdminUser,
    type RolesCatalog,
} from '@/api/admin';
import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { createGrant, grantTargets, listGrants } from '@/api/perimeter';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/perimeter', () => ({
    listGrants: vi.fn(),
    grantTargets: vi.fn(),
    createGrant: vi.fn(),
    revokeGrant: vi.fn(),
}));

vi.mock('@/api/admin', () => ({
    listUsers: vi.fn(),
    getUser: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    setUserActive: vi.fn(),
    resetUserPassword: vi.fn(),
    unlockUser: vi.fn(),
    listRoles: vi.fn(),
    listDepartments: vi.fn(),
    listRoleMembers: vi.fn(),
    listLoginRules: vi.fn(),
    createRole: vi.fn(),
    customizeRole: vi.fn(),
    resetRoleCustomization: vi.fn(),
    deleteRole: vi.fn(),
    updateRole: vi.fn(),
    updateUserPermissions: vi.fn(),
}));

const PATH = '/administration/utilisateurs';

const ADMIN: CurrentUser = {
    id: 1,
    name: 'Admin Principal',
    email: 'admin@exemple.test',
    role: { key: 'admin_compagnie', label: 'Administrateur de compagnie' },
    permissions: ['users.manage', 'journal.view'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const COLLABORATOR: CurrentUser = {
    ...ADMIN,
    id: 5,
    name: 'Collaborateur Test',
    role: { key: 'collaborateur', label: 'Collaborateur' },
    permissions: ['documents.upload'],
};

const ADMIN_ROW: AdminUser = {
    id: 1,
    name: 'Admin Principal',
    email: 'admin@exemple.test',
    role: { key: 'admin_compagnie', label: 'Administrateur de compagnie' },
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    is_active: true,
    must_change_password: false,
    locked_until: null,
    last_login_at: '2026-11-25T08:00:00+00:00',
    password_changed_at: '2026-11-24T10:00:00+00:00',
    created_at: '2026-11-24T10:00:00+00:00',
    created_by: null,
};

const FATOU: AdminUser = {
    id: 2,
    name: 'Fatou Bamba',
    email: 'f.bamba@exemple.test',
    role: { key: 'collaborateur', label: 'Collaborateur' },
    department: { id: 1, code: 'DEP-TEST', name: 'Département de test' },
    is_active: true,
    must_change_password: true,
    locked_until: '2099-01-01T10:15:00+00:00',
    last_login_at: null,
    password_changed_at: '2026-11-24T11:00:00+00:00',
    created_at: '2026-11-24T11:00:00+00:00',
    created_by: { id: 1, name: 'Admin Principal' },
};

const CATALOG: RolesCatalog = {
    roles: [
        {
            id: 1,
            key: 'super_admin',
            is_system: true,
            scope: 'cabinet',
            locked: true,
            label: 'Super Administrateur',
            description: 'Paramétrage global, comptes, rôles, référentiels et supervision technique.',
            users_count: 1,
            permissions: [
                { key: 'documents.download', label: 'Télécharger des documents' },
                { key: 'users.manage', label: 'Gérer les comptes utilisateurs' },
            ],
        },
        {
            id: 7,
            key: 'auditeur',
            is_system: true,
            scope: 'nominatif',
            locked: false,
            label: 'Auditeur / Lecteur',
            description: 'Consultation seule des espaces et documents explicitement ouverts à son profil.',
            users_count: 1,
            permissions: [{ key: 'documents.download', label: 'Télécharger des documents' }],
        },
    ],
    permissions: [
        { key: 'documents.download', label: 'Télécharger des documents', module: 'Documents', platform_only: false },
        { key: 'users.manage', label: 'Gérer les comptes utilisateurs', module: 'Administration', platform_only: false },
    ],
    modules: ['Documents', 'Administration'],
    scopes: [
        { key: 'cabinet', label: 'Toute la compagnie' },
        { key: 'departement', label: 'Son département' },
        { key: 'nominatif', label: 'Accès nominatifs uniquement' },
    ],
    canManage: false,
};

function validationError(field: string, message: string) {
    const headers = new AxiosHeaders();

    return new AxiosError('422', 'ERR_BAD_REQUEST', { headers }, null, {
        status: 422,
        statusText: 'Unprocessable Content',
        headers: {},
        config: { headers },
        data: { message, errors: { [field]: [message] } },
    });
}

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(ADMIN);
    vi.mocked(listUsers).mockReset().mockResolvedValue({
        data: [ADMIN_ROW, FATOU],
        meta: { current_page: 1, last_page: 1, per_page: 25, total: 2, from: 1, to: 2 },
    });
    vi.mocked(listRoles).mockReset().mockResolvedValue(CATALOG);
    vi.mocked(listDepartments).mockReset().mockResolvedValue([{ id: 1, code: 'DEP-TEST', name: 'Département de test' }]);
    vi.mocked(getUser).mockReset().mockResolvedValue(FATOU);
    vi.mocked(createUser).mockReset();
    vi.mocked(updateUser).mockReset();
    vi.mocked(setUserActive).mockReset();
    vi.mocked(unlockUser).mockReset();
    vi.mocked(listRoleMembers).mockReset().mockResolvedValue([
        { id: 9, name: 'Awa Koné', email: 'a.kone@exemple.test', is_active: true, department: null, company: 'DC-KNOWING' },
    ]);
    vi.mocked(listLoginRules).mockReset().mockResolvedValue([{ key: 'lockout', label: 'Verrouillage', value: '5 échecs consécutifs : compte verrouillé 15 minutes' }]);
    vi.mocked(updateRole).mockReset();
    vi.mocked(deleteRole).mockReset();
    vi.mocked(customizeRole).mockReset();
    vi.mocked(resetRoleCustomization).mockReset();
});

describe('accès au module', () => {
    it('affiche « Accès refusé » et masque le menu sans la permission users.manage', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue(COLLABORATOR);
        renderApp(PATH);

        // Premier chargement du module à la demande : la transformation du code peut dépasser 1 s.
        expect(await screen.findByRole('heading', { name: 'Accès refusé' }, { timeout: 10000 })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Utilisateurs et rôles' })).not.toBeInTheDocument();
        expect(listUsers).not.toHaveBeenCalled();
    }, 15000);

    it('affiche le menu Administration et la liste des comptes au Super Administrateur', async () => {
        renderApp(PATH);

        expect(await screen.findByRole('heading', { level: 1, name: 'Utilisateurs et rôles' })).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Utilisateurs et rôles' })[0]).toHaveAttribute('href', PATH);

        const row = (await screen.findByRole('button', { name: 'Fatou Bamba' })).closest('tr') as HTMLElement;
        expect(within(row).getByText('Département de test')).toBeInTheDocument();
        expect(within(row).getByText('Mot de passe à changer')).toBeInTheDocument();
        expect(within(row).getByText(/Verrouillé jusqu'à/)).toBeInTheDocument();
        expect(within(row).getByText('Jamais')).toBeInTheDocument();
        expect(screen.getByText('Transverse')).toBeInTheDocument();
    });
});

describe('compte principal protégé (étape B)', () => {
    it('signale le compte principal et retire ses actions de désactivation et de modification', async () => {
        const PRIMARY: AdminUser = {
            ...ADMIN_ROW,
            id: 40,
            name: 'Principal Plateforme',
            email: 'principal@exemple.test',
            role: { key: 'super_admin', label: 'Super Administrateur' },
            company: null,
            is_primary: true,
        };
        vi.mocked(listUsers).mockResolvedValue({
            data: [ADMIN_ROW, PRIMARY],
            meta: { current_page: 1, last_page: 1, per_page: 25, total: 2, from: 1, to: 2 },
        });
        renderApp(PATH);

        const row = (await screen.findByRole('button', { name: 'Principal Plateforme' })).closest('tr') as HTMLElement;
        expect(within(row).getByText('Compte principal protégé')).toBeInTheDocument();
        expect(within(row).getByRole('switch', { name: 'Compte actif : Principal Plateforme' })).toBeDisabled();
        expect(within(row).queryByRole('button', { name: 'Modifier Principal Plateforme' })).not.toBeInTheDocument();
    }, 15000);
});

describe('recherche et filtres', () => {
    it('transmet la recherche et le filtre de rôle à l’API', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await user.type(await screen.findByRole('searchbox', { name: 'Rechercher un compte' }), 'fat');
        await waitFor(() => expect(listUsers).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'fat', page: 1 })));

        await user.selectOptions(screen.getByRole('combobox', { name: 'Filtrer par rôle' }), 'auditeur');
        await waitFor(() => expect(listUsers).toHaveBeenLastCalledWith(expect.objectContaining({ role: 'auditeur', page: 1 })));
    });
});

describe('création d’un compte', () => {
    it('crée le compte et envoie les identifiants par e-mail, sans jamais afficher le mot de passe', async () => {
        const user = userEvent.setup();
        vi.mocked(createUser).mockResolvedValue({
            user: { ...FATOU, id: 9, name: 'Claire Mensah', email: 'c.mensah@exemple.test' },
            credentialsSent: true,
            message: 'Compte créé. Les identifiants de connexion ont été envoyés par e-mail à c.mensah@exemple.test.',
        });
        renderApp(PATH);

        await user.click(await screen.findByRole('button', { name: 'Ajouter un utilisateur' }));
        const dialog = await screen.findByRole('dialog', { name: 'Nouveau compte' });
        await user.type(within(dialog).getByLabelText('Nom complet'), 'Claire Mensah');
        await user.type(within(dialog).getByLabelText('Adresse e-mail professionnelle'), 'c.mensah@exemple.test');
        await user.selectOptions(within(dialog).getByLabelText('Rôle'), 'auditeur');
        expect(dialog).toHaveTextContent('envoyé directement par e-mail à la personne');
        await user.click(within(dialog).getByRole('button', { name: 'Créer le compte' }));

        const notice = await within(screen.getByLabelText('Messages de l’application')).findByRole('status');
        expect(notice).toHaveTextContent('Compte créé');
        expect(notice).toHaveTextContent('envoyés par e-mail à c.mensah@exemple.test');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Mot de passe temporaire')).not.toBeInTheDocument();
        expect(vi.mocked(createUser).mock.calls[0]?.[0]).toEqual({
            name: 'Claire Mensah',
            email: 'c.mensah@exemple.test',
            role: 'auditeur',
            department_id: null,
        });
    });

    it('avertit quand la messagerie n’a pas pu envoyer les identifiants', async () => {
        const user = userEvent.setup();
        vi.mocked(createUser).mockResolvedValue({
            user: { ...FATOU, id: 9, name: 'Claire Mensah', email: 'c.mensah@exemple.test' },
            credentialsSent: false,
            message: 'Compte créé. L’invitation n’a pas pu être envoyée : le serveur de messagerie est injoignable. Corrigez le problème, puis utilisez « Renvoyer l’invitation » sur ce compte.',
        });
        renderApp(PATH);

        await user.click(await screen.findByRole('button', { name: 'Ajouter un utilisateur' }));
        const dialog = await screen.findByRole('dialog', { name: 'Nouveau compte' });
        await user.type(within(dialog).getByLabelText('Nom complet'), 'Claire Mensah');
        await user.type(within(dialog).getByLabelText('Adresse e-mail professionnelle'), 'c.mensah@exemple.test');
        await user.selectOptions(within(dialog).getByLabelText('Rôle'), 'auditeur');
        await user.click(within(dialog).getByRole('button', { name: 'Créer le compte' }));

        const warning = await within(screen.getByLabelText('Messages de l’application')).findByRole('alert');
        expect(warning).toHaveTextContent('Invitation non envoyée');
        expect(warning).toHaveTextContent('le serveur de messagerie est injoignable');
        expect(warning).toHaveTextContent('Renvoyer l’invitation');
    });

    it('répond sans attendre l’e-mail, puis annonce l’envoi dès qu’il est fait (08/12/2026)', async () => {
        const user = userEvent.setup();
        const created = { ...FATOU, id: 9, name: 'Claire Mensah', email: 'c.mensah@exemple.test' };
        vi.mocked(createUser).mockResolvedValue({
            user: { ...created, invitation: { status: 'en_attente', label: 'Invitation en attente', sent_at: null, expires_at: null, error: null } },
            credentialsSent: null,
            message: 'Compte créé. L’invitation est en cours d’envoi à c.mensah@exemple.test : son état s’affiche sur le compte.',
        });
        vi.mocked(getUser).mockResolvedValue({ ...created, invitation: { status: 'envoyee', label: 'Invitation envoyée', sent_at: '2026-12-08T10:00:00+00:00', expires_at: '2026-12-09T10:00:00+00:00', error: null } });
        renderApp(PATH);

        await user.click(await screen.findByRole('button', { name: 'Ajouter un utilisateur' }));
        const dialog = await screen.findByRole('dialog', { name: 'Nouveau compte' });
        await user.type(within(dialog).getByLabelText('Nom complet'), 'Claire Mensah');
        await user.type(within(dialog).getByLabelText('Adresse e-mail professionnelle'), 'c.mensah@exemple.test');
        await user.selectOptions(within(dialog).getByLabelText('Rôle'), 'auditeur');
        await user.click(within(dialog).getByRole('button', { name: 'Créer le compte' }));

        const messages = screen.getByLabelText('Messages de l’application');
        expect(await within(messages).findByText(/en cours d’envoi/)).toBeInTheDocument();
        expect(await within(messages).findByText('Invitation envoyée', undefined, { timeout: 5000 })).toBeInTheDocument();
        expect(getUser).toHaveBeenCalledWith(9);
    }, 15000);

    it('affiche sur le bon champ l’erreur renvoyée par le serveur', async () => {
        const user = userEvent.setup();
        vi.mocked(createUser).mockRejectedValue(validationError('email', 'Un compte existe déjà avec cette adresse e-mail.'));
        renderApp(PATH);

        await user.click(await screen.findByRole('button', { name: 'Ajouter un utilisateur' }));
        const dialog = await screen.findByRole('dialog', { name: 'Nouveau compte' });
        await user.type(within(dialog).getByLabelText('Nom complet'), 'Doublon');
        await user.type(within(dialog).getByLabelText('Adresse e-mail professionnelle'), 'admin@exemple.test');
        await user.selectOptions(within(dialog).getByLabelText('Rôle'), 'auditeur');
        await user.click(within(dialog).getByRole('button', { name: 'Créer le compte' }));

        expect(await within(dialog).findByText('Un compte existe déjà avec cette adresse e-mail.')).toBeInTheDocument();
        expect(within(dialog).getByLabelText('Adresse e-mail professionnelle')).toHaveAttribute('aria-invalid', 'true');
    });
});

describe('son propre compte (A1, G1)', () => {
    it('empêche de modifier son propre rôle et renvoie le rôle inchangé', async () => {
        const user = userEvent.setup();
        vi.mocked(updateUser).mockResolvedValue({ ...ADMIN_ROW, name: 'Admin Renommé' });
        renderApp(PATH);

        await user.click(await screen.findByRole('button', { name: 'Modifier Admin Principal' }));
        const dialog = await screen.findByRole('dialog', { name: 'Modifier le compte' });
        expect(within(dialog).getByLabelText('Rôle')).toBeDisabled();
        expect(within(dialog).getByText(/Vous ne pouvez pas modifier votre propre rôle/)).toBeInTheDocument();

        const name = within(dialog).getByLabelText('Nom complet');
        await user.clear(name);
        await user.type(name, 'Admin Renommé');
        await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

        await waitFor(() => expect(updateUser).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Admin Renommé', role: 'admin_compagnie' })));
    });

    it('ne permet pas de désactiver son propre compte depuis la liste', async () => {
        renderApp(PATH);

        expect(await screen.findByRole('switch', { name: 'Compte actif : Admin Principal' })).toBeDisabled();
    });
});

describe('activation et désactivation', () => {
    it('demande une confirmation avant de désactiver un compte', async () => {
        const user = userEvent.setup();
        vi.mocked(setUserActive).mockResolvedValue({ ...FATOU, is_active: false });
        renderApp(PATH);

        await user.click(await screen.findByRole('switch', { name: 'Compte actif : Fatou Bamba' }));
        const dialog = await screen.findByRole('dialog', { name: 'Désactiver ce compte ?' });
        expect(within(dialog).getByText(/toutes ses sessions ouvertes seront fermées/)).toBeInTheDocument();
        expect(setUserActive).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole('button', { name: 'Désactiver' }));

        await waitFor(() => expect(setUserActive).toHaveBeenCalledWith(2, false));
        expect(await screen.findByText('Compte désactivé')).toBeInTheDocument();
    });

    it('affiche le refus du serveur sans le masquer', async () => {
        const user = userEvent.setup();
        vi.mocked(setUserActive).mockRejectedValue(
            validationError('user', 'Impossible de désactiver ce compte : il doit toujours rester au moins un Super Administrateur actif.'),
        );
        renderApp(PATH);

        await user.click(await screen.findByRole('switch', { name: 'Compte actif : Fatou Bamba' }));
        await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Désactiver' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('au moins un Super Administrateur actif');
    });
});

describe('fiche du compte (A4)', () => {
    it('affiche la création du compte et permet de le déverrouiller', async () => {
        const user = userEvent.setup();
        vi.mocked(unlockUser).mockResolvedValue('Le compte a été déverrouillé.');
        renderApp(PATH);

        await user.click(await screen.findByRole('button', { name: 'Fiche de Fatou Bamba' }));
        const dialog = await screen.findByRole('dialog', { name: 'Fatou Bamba' });

        expect(await within(dialog).findByText('Par Admin Principal')).toBeInTheDocument();
        expect(within(dialog).getByText(/^Le 24\/11\/2026/)).toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', { name: 'Déverrouiller' }));
        await waitFor(() => expect(vi.mocked(unlockUser).mock.calls[0]?.[0]).toBe(2));
        expect(await screen.findByText('Compte déverrouillé')).toBeInTheDocument();
    });
});

describe('invitations (08/12/2026)', () => {
    const FAILED: AdminUser = {
        ...FATOU,
        locked_until: null,
        invitation: { status: 'echec', label: 'Invitation non envoyée', sent_at: null, expires_at: '2026-12-09T10:00:00+00:00', error: 'Le serveur de messagerie est injoignable.' },
    };
    const SENT: AdminUser = {
        ...ADMIN_ROW,
        id: 3,
        name: 'Koffi Yao',
        email: 'k.yao@exemple.test',
        must_change_password: true,
        invitation: { status: 'envoyee', label: 'Invitation envoyée', sent_at: '2026-12-08T09:00:00+00:00', expires_at: '2026-12-09T09:00:00+00:00', error: null },
    };

    it('montre l’état des invitations et renvoie une invitation sans jamais afficher le mot de passe', async () => {
        const user = userEvent.setup();
        vi.mocked(listUsers).mockResolvedValue({ data: [ADMIN_ROW, FAILED, SENT], meta: { current_page: 1, last_page: 1, per_page: 25, total: 3, from: 1, to: 3 } });
        vi.mocked(getUser).mockResolvedValue(FAILED);
        vi.mocked(resetUserPassword).mockResolvedValue({ credentialsSent: true, message: 'Nouveau mot de passe temporaire généré. L’invitation a été envoyée par e-mail à f.bamba@exemple.test.' });
        renderApp(PATH);

        const failedRow = (await screen.findByRole('button', { name: 'Fatou Bamba' })).closest('tr') as HTMLElement;
        expect(within(failedRow).getByText('Invitation non envoyée')).toBeInTheDocument();
        const sentRow = screen.getByRole('button', { name: 'Koffi Yao' }).closest('tr') as HTMLElement;
        expect(within(sentRow).getByText('Invitation envoyée')).toHaveAttribute('title', expect.stringContaining('Dernier envoi le 08/12/2026'));
        // Compte sans invitation en cours : aucune pastille.
        expect(within(screen.getByText('admin@exemple.test').closest('tr') as HTMLElement).queryByText(/Invitation|Mot de passe à changer/)).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Fiche de Fatou Bamba' }));
        const dialog = await screen.findByRole('dialog', { name: 'Fatou Bamba' });
        expect(await within(dialog).findByText('Le serveur de messagerie est injoignable.')).toBeInTheDocument();
        expect(within(dialog).getByText(/Aucun envoi réussi/)).toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', { name: 'Renvoyer l’invitation' }));
        const confirm = await screen.findByRole('dialog', { name: 'Renvoyer l’invitation ?' });
        await user.click(within(confirm).getByRole('button', { name: 'Générer et envoyer' }));

        await waitFor(() => expect(vi.mocked(resetUserPassword).mock.calls[0]?.[0]).toBe(2));
        const messages = screen.getByLabelText('Messages de l’application');
        expect(await within(messages).findByText('Invitation renvoyée')).toBeInTheDocument();
        expect(within(messages).getByText(/envoyée par e-mail à f.bamba@exemple.test/)).toBeInTheDocument();
    }, 30000);
});

describe('groupes d’utilisateurs (étape D)', () => {
    it('présente les groupes et leurs droits en lecture seule pour un administrateur de compagnie', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        const list = await screen.findByRole('region', { name: "Groupes d'accès" });
        await user.click(within(list).getByRole('button', { name: 'Auditeur / Lecteur' }));

        const sheet = screen.getByRole('region', { name: 'Fiche du groupe' });
        expect(within(sheet).getByRole('heading', { name: 'Groupe Auditeur / Lecteur' })).toBeInTheDocument();
        const download = within(sheet).getByRole('checkbox', { name: /Télécharger des documents/ });
        expect(download).toBeChecked();
        expect(download).toBeDisabled();
        expect(within(sheet).getByRole('checkbox', { name: /Gérer les comptes utilisateurs/ })).not.toBeChecked();
        // Ni section « Membres », ni identifiant technique des permissions (04/12/2026).
        expect(within(sheet).queryByText(/Membres/)).not.toBeInTheDocument();
        expect(within(sheet).queryByText('documents.download')).not.toBeInTheDocument();
        expect(within(list).queryByText('auditeur')).not.toBeInTheDocument();
        expect(within(sheet).queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Nouveau groupe' })).not.toBeInTheDocument();
    });

    it('permet au Super Administrateur de modifier les droits d’un groupe', async () => {
        vi.mocked(listRoles).mockResolvedValue({ ...CATALOG, canManage: true });
        vi.mocked(updateRole).mockResolvedValue(CATALOG.roles[1]!);
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        await user.click(within(await screen.findByRole('region', { name: "Groupes d'accès" })).getByRole('button', { name: 'Auditeur / Lecteur' }));
        const sheet = screen.getByRole('region', { name: 'Fiche du groupe' });
        await user.click(within(sheet).getByRole('checkbox', { name: /Gérer les comptes utilisateurs/ }));
        await user.click(within(sheet).getByRole('button', { name: 'Enregistrer' }));

        await waitFor(() => expect(vi.mocked(updateRole)).toHaveBeenCalled());
        const [id, payload] = vi.mocked(updateRole).mock.calls[0]!;
        expect(id).toBe(7);
        expect(payload.permissions).toEqual(['documents.download', 'users.manage']);
        expect(payload).not.toHaveProperty('scope');
        expect(screen.getByRole('button', { name: 'Nouveau groupe' })).toBeInTheDocument();
    });

    it('affiche le refus du serveur à côté du bouton Enregistrer', async () => {
        vi.mocked(listRoles).mockResolvedValue({ ...CATALOG, canManage: true });
        vi.mocked(updateRole).mockRejectedValue(new AxiosError('419', 'ERR_BAD_REQUEST', { headers: new AxiosHeaders() }, null, {
            status: 419, statusText: 'Session expirée', headers: {}, config: { headers: new AxiosHeaders() }, data: { message: 'Votre session a expiré. Reconnectez-vous.' },
        }));
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        await user.click(within(await screen.findByRole('region', { name: "Groupes d'accès" })).getByRole('button', { name: 'Auditeur / Lecteur' }));
        const sheet = screen.getByRole('region', { name: 'Fiche du groupe' });
        expect(within(sheet).getByText('Aucune modification en cours.')).toBeInTheDocument();
        await user.click(within(sheet).getByRole('checkbox', { name: /Gérer les comptes utilisateurs/ }));
        await user.click(within(sheet).getByRole('button', { name: 'Enregistrer' }));

        const alert = await within(sheet).findByRole('alert');
        expect(alert).toHaveTextContent(/session/i);
        // Le message est placé juste avant la barre d'actions.
        expect(alert.compareDocumentPosition(within(sheet).getByRole('button', { name: 'Enregistrer' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('ne montre ni ne fait saisir de code technique pour un nouveau groupe', async () => {
        vi.mocked(listRoles).mockResolvedValue({ ...CATALOG, canManage: true });
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        await user.click(await screen.findByRole('button', { name: 'Nouveau groupe' }));
        const sheet = within(screen.getByRole('region', { name: 'Fiche du groupe' }));
        expect(sheet.queryByText('Code')).not.toBeInTheDocument();
        await user.type(sheet.getByRole('textbox', { name: 'Nom du groupe' }), 'Assistant comptable');
        expect(sheet.getByRole('textbox', { name: 'Nom du groupe' })).toHaveValue('Assistant comptable');
    });

    it('supprime un groupe sans membre après confirmation, jamais un rôle système', async () => {
        const custom = { id: 12, key: 'assistant_compta', is_system: false, scope: 'departement' as const, locked: false, label: 'Assistant comptable', description: '', users_count: 0, permissions: [] };
        vi.mocked(listRoles).mockResolvedValue({ ...CATALOG, roles: [...CATALOG.roles, custom], canManage: true });
        vi.mocked(listRoleMembers).mockResolvedValue([]);
        vi.mocked(deleteRole).mockResolvedValue('Groupe supprimé.');
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        const list = await screen.findByRole('region', { name: "Groupes d'accès" });
        await user.click(within(list).getByRole('button', { name: 'Auditeur / Lecteur' }));
        expect(within(screen.getByRole('region', { name: 'Fiche du groupe' })).queryByRole('button', { name: 'Supprimer le groupe' })).not.toBeInTheDocument();

        await user.click(within(list).getByRole('button', { name: 'Assistant comptable' }));
        const sheet = screen.getByRole('region', { name: 'Fiche du groupe' });
        await user.click(await within(sheet).findByRole('button', { name: 'Supprimer le groupe' }));
        const dialog = await screen.findByRole('dialog', { name: 'Supprimer ce groupe ?' });
        expect(deleteRole).not.toHaveBeenCalled();
        await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

        await waitFor(() => expect(vi.mocked(deleteRole).mock.calls[0]?.[0]).toBe(12));
        expect(await screen.findByText('Groupe supprimé.')).toBeInTheDocument();
    });

    it('supprime un groupe qui a des membres en les déplaçant dans le groupe choisi', async () => {
        const custom = { id: 12, key: 'assistant_compta', is_system: false, scope: 'departement' as const, locked: false, label: 'Assistant comptable', description: '', users_count: 1, permissions: [] };
        vi.mocked(listRoles).mockResolvedValue({ ...CATALOG, roles: [...CATALOG.roles, custom], canManage: true });
        vi.mocked(deleteRole).mockResolvedValue('Groupe supprimé.');
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        await user.click(within(await screen.findByRole('region', { name: "Groupes d'accès" })).getByRole('button', { name: 'Assistant comptable' }));
        const sheet = screen.getByRole('region', { name: 'Fiche du groupe' });
        await user.click(await within(sheet).findByRole('button', { name: 'Supprimer le groupe' }));
        const dialog = await screen.findByRole('dialog', { name: 'Supprimer ce groupe ?' });

        const select = within(dialog).getByRole('combobox', { name: /accueille ses 1 membre/ });
        expect(within(select).queryByRole('option', { name: /super_admin/ })).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
        expect(await within(dialog).findByText('Choisissez le groupe qui accueillera les membres.')).toBeInTheDocument();
        expect(deleteRole).not.toHaveBeenCalled();

        await user.selectOptions(select, 'auditeur');
        await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
        await waitFor(() => expect(deleteRole).toHaveBeenCalledWith(12, 'auditeur'));
    });

    it('permet à l’Administrateur d’adapter les droits d’un groupe pour son organisation', async () => {
        vi.mocked(listRoles).mockResolvedValue({ ...CATALOG, canCustomize: true });
        vi.mocked(customizeRole).mockResolvedValue({ ...CATALOG.roles[1]!, customized: true });
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        await user.click(within(await screen.findByRole('region', { name: "Groupes d'accès" })).getByRole('button', { name: 'Auditeur / Lecteur' }));
        const sheet = screen.getByRole('region', { name: 'Fiche du groupe' });
        expect(within(sheet).getByText(/s’appliquent à votre organisation uniquement/)).toBeInTheDocument();
        expect(within(sheet).getByRole('textbox', { name: 'Nom du groupe' })).toBeDisabled();
        expect(screen.queryByRole('button', { name: 'Nouveau groupe' })).not.toBeInTheDocument();
        expect(within(sheet).queryByRole('button', { name: 'Supprimer le groupe' })).not.toBeInTheDocument();

        await user.click(within(sheet).getByRole('checkbox', { name: /Gérer les comptes utilisateurs/ }));
        await user.click(within(sheet).getByRole('button', { name: 'Enregistrer pour mon organisation' }));
        await waitFor(() => expect(customizeRole).toHaveBeenCalledWith(7, ['documents.download', 'users.manage']));
        expect(updateRole).not.toHaveBeenCalled();
        expect(await screen.findByText('Droits enregistrés pour votre organisation')).toBeInTheDocument();
    });

    it('rétablit les droits par défaut d’un groupe adapté', async () => {
        const adapted = { ...CATALOG.roles[1]!, customized: true };
        vi.mocked(listRoles).mockResolvedValue({ ...CATALOG, roles: [CATALOG.roles[0]!, adapted], canCustomize: true });
        vi.mocked(resetRoleCustomization).mockResolvedValue({ ...adapted, customized: false });
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: /Groupes d'utilisateurs/ }));
        await user.click(within(await screen.findByRole('region', { name: "Groupes d'accès" })).getByRole('button', { name: 'Auditeur / Lecteur' }));
        const sheet = screen.getByRole('region', { name: 'Fiche du groupe' });
        expect(within(sheet).getByText('Adapté à votre organisation')).toBeInTheDocument();
        await user.click(within(sheet).getByRole('button', { name: 'Revenir aux droits par défaut' }));
        await waitFor(() => expect(vi.mocked(resetRoleCustomization).mock.calls[0]?.[0]).toBe(7));
    });

    it('affiche les règles de connexion en consultation', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: 'Règles de connexion' }));
        expect(await screen.findByText('5 échecs consécutifs : compte verrouillé 15 minutes')).toBeInTheDocument();
    });
});

describe('périmètre d’un compte (lot 2.4)', () => {
    it('liste les accès nominatifs et en attribue un nouveau', async () => {
        const user = userEvent.setup();
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...ADMIN, permissions: [...ADMIN.permissions, 'access-grants.manage'] });
        vi.mocked(getUser).mockResolvedValue({ ...FATOU, company: { id: 1, code: 'DCK', name: 'DC-KNOWING' } });
        vi.mocked(listGrants).mockResolvedValue([
            { id: 3, user_id: 2, type: 'client', target_id: 7, target: 'CLI-0042 · KANGA DISTRIBUTION', mode: 'consultation', mode_label: 'Consultation', ends_on: null, expired: false, created_by: 'Admin Principal', created_at: null },
        ]);
        vi.mocked(grantTargets).mockResolvedValue({ clients: [{ id: 9, code: 'CLI-0050', name: 'ATLAS BTP' }], departments: [], folders: [] });
        vi.mocked(createGrant).mockResolvedValue({ id: 4, user_id: 2, type: 'client', target_id: 9, target: 'CLI-0050 · ATLAS BTP', mode: 'depot', mode_label: 'Consultation et dépôt', ends_on: null, expired: false, created_by: 'Admin Principal', created_at: null });
        renderApp(PATH);

        await user.click(await screen.findByRole('button', { name: 'Fiche de Fatou Bamba' }));
        const dialog = await screen.findByRole('dialog', { name: 'Fatou Bamba' });
        const panel = await within(dialog).findByRole('region', { name: 'Périmètre' });
        expect(await within(panel).findByText(/KANGA DISTRIBUTION/)).toBeInTheDocument();

        await user.click(within(panel).getByRole('button', { name: 'Ajouter un accès' }));
        await user.selectOptions(await within(panel).findByRole('combobox', { name: 'Client' }), '9');
        await user.selectOptions(within(panel).getByRole('combobox', { name: 'Mode' }), 'depot');
        await user.click(within(panel).getByRole('button', { name: "Attribuer l'accès" }));
        await waitFor(() => expect(createGrant).toHaveBeenCalledWith({ user_id: 2, type: 'client', target_id: 9, mode: 'depot', ends_on: null }));
        expect(await screen.findByText('Accès attribué')).toBeInTheDocument();
    });
});
