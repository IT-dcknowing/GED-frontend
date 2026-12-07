import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { fetchOwnIdentity, removeOwnLogo, updateOwnIdentity, uploadOwnLogo, uploadOwnStamp, type CompanyIdentity } from '@/api/companies';
import {
    computeName,
    fetchSettings,
    fetchValidationCircuits,
    saveValidationCircuit,
    updateDocumentType,
    updateRubricAccess,
    updateSettings,
    type CircuitCatalogue,
    type SettingsOverview,
} from '@/api/settings';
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
    uploadOwnLogo: vi.fn(),
    removeOwnLogo: vi.fn(),
    fetchOwnIdentity: vi.fn(),
    updateOwnIdentity: vi.fn(),
    uploadOwnStamp: vi.fn(),
    removeOwnStamp: vi.fn(),
}));

const IDENTITY: CompanyIdentity = {
    code: 'DCK', type: 'cabinet', type_label: 'Cabinet', name: 'DC-KNOWING', short_name: null, legal_form: null,
    rccm: null, dfe: null, address: null, phone: null, email: null, signatory_name: null, signatory_title: null,
    logo_url: null, stamp_url: null,
};

vi.mock('@/api/settings', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/settings')>()),
    fetchSettings: vi.fn(),
    updateSettings: vi.fn(),
    updateDocumentType: vi.fn(),
    createDocumentType: vi.fn(),
    renameCategory: vi.fn(),
    updateRubricAccess: vi.fn().mockResolvedValue({ message: 'Rubrique ouverte à tous les membres.' }),
    computeName: vi.fn(),
    fetchValidationCircuits: vi.fn(),
    saveValidationCircuit: vi.fn(),
    deleteValidationCircuit: vi.fn(),
}));

const CIRCUITS: CircuitCatalogue = {
    data: [
        { id: 1, name: 'Validation standard', is_default: true, types: 1, steps: [{ label: 'Validation', type: 'perimeter', role: null, type_label: 'Valideurs du périmètre', role_label: null }] },
        {
            id: 2,
            name: 'Deux niveaux',
            is_default: false,
            types: 0,
            steps: [
                { label: 'Contrôle du département', type: 'department_manager', role: null, type_label: 'Responsable du département du document', role_label: null },
                { label: 'Visa de la Direction', type: 'role', role: 'directeur', type_label: 'Un rôle', role_label: 'Directeur du Cabinet' },
            ],
        },
    ],
    approver_types: [
        { value: 'perimeter', label: 'Valideurs du périmètre' },
        { value: 'department_manager', label: 'Responsable du département du document' },
        { value: 'role', label: 'Un rôle' },
    ],
    roles: [
        { name: 'directeur', label: 'Directeur du Cabinet' },
        { name: 'resp_dept', label: 'Responsable de Département' },
    ],
    max_steps: 5,
};

const OVERVIEW: SettingsOverview = {
    settings: {
        'deposit.max_mb': 500,
        'deposit.multiple': true,
        'deposit.formats': ['pdf', 'docx', 'zip'],
        'archive.delay_years': 0,
        'notify.deposit': true,
        'notify.validation': true,
        'notify.rejection': true,
        'notify.archive': true,
        'notify.digest': false,
    },
    can: { manage: true, documentary: true },
    categories: [
        { id: 1, code: 'PIECES', name: 'Pièces comptables', types: 1 },
        { id: 2, code: 'COMMERCIAL', name: 'Commercial', types: 1 },
    ],
    types: [
        { id: 1, code: 'FACT-ACH', name: 'Facture fournisseur', requires_validation: false, is_active: true, space: 'client', target: 'ex/pc/ach', cabinet_only: false, category: { id: 1, code: 'PIECES', name: 'Pièces comptables' } },
        { id: 2, code: 'DEVIS', name: 'Devis', requires_validation: false, is_active: true, space: 'cabinet', target: 'cab/com', cabinet_only: false, category: { id: 2, code: 'COMMERCIAL', name: 'Commercial' } },
    ],
    targets: [{ key: 'ex/pc/ach', label: 'EX_AAAA › 01 Pièces comptables › 01 Achats', space: 'client' }],
    naming: { pattern: 'AAAA-MM-JJ_PROPRIETAIRE_TYPE_TIERS_LIBELLE.ext', rules: 'Règles.' },
    deposit: {
        max_cap_mb: 500,
        max_files: 20,
        formats: [
            { ext: 'pdf', label: 'PDF', allowed: true, active: false },
            { ext: 'docx', label: 'Word', allowed: true, active: false },
            { ext: 'zip', label: 'Archive ZIP', allowed: true, active: false },
            { ext: 'rar', label: 'Archive RAR', allowed: false, active: false },
            { ext: 'html', label: 'Page HTML', allowed: false, active: true },
        ],
        forbidden: ['EXE', 'BAT'],
        antivirus: 'Non analysé en local.',
    },
    departments: [{ id: 1, code: 'DEP-01', name: 'Comptabilité', manager: 'Awa Koné', clients: 3 }],
    rubrics: [
        { id: 31, code: '03', name: 'Finance cabinet', access_level: 'restreint', permission: false, locked: false },
        { id: 35, code: '05', name: 'Modèles', access_level: 'tous', permission: false, locked: false },
        { id: 39, code: '09', name: 'Partagés avec tous', access_level: 'tous', permission: false, locked: true },
    ],
    storage: { used_bytes: 858993459, quota_bytes: 1073741824, percent: 80, alert_percent: 80 },
};

const PATH = '/parametres';
const LAZY = { timeout: 10000 };

const ADMIN: CurrentUser = {
    id: 2,
    name: 'Admin DCK',
    email: 'admin@dck.test',
    role: { key: 'admin_compagnie', label: 'Administrateur de compagnie' },
    permissions: ['settings.manage', 'users.manage'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING', logo_url: null },
    must_change_password: false,
    last_login_at: null,
};

beforeAll(() => {
    // jsdom ne fournit pas les adresses d'aperçu des fichiers.
    URL.createObjectURL = vi.fn(() => 'blob:apercu');
    URL.revokeObjectURL = vi.fn();
});

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(ADMIN);
    vi.mocked(uploadOwnLogo).mockReset().mockResolvedValue('/api/v1/company/logo?v=1');
    vi.mocked(removeOwnLogo).mockReset().mockResolvedValue(undefined);
    vi.mocked(fetchSettings).mockReset().mockResolvedValue(OVERVIEW);
    vi.mocked(fetchOwnIdentity).mockReset().mockResolvedValue(IDENTITY);
    vi.mocked(updateOwnIdentity).mockReset();
    vi.mocked(uploadOwnStamp).mockReset();
    vi.mocked(updateSettings).mockReset().mockResolvedValue(OVERVIEW.settings);
    vi.mocked(updateDocumentType).mockReset().mockResolvedValue({ ...OVERVIEW.types[0]!, is_active: false });
    vi.mocked(computeName).mockReset().mockResolvedValue('2026-11-30_CLI-0001_FACT-ACH_Orange-CI_Abonnement-fibre-mars.pdf');
    vi.mocked(fetchValidationCircuits).mockReset().mockResolvedValue(CIRCUITS);
    vi.mocked(saveValidationCircuit).mockReset().mockResolvedValue({ circuit: { ...CIRCUITS.data[1]!, id: 3, name: 'Contrôle juridique' }, message: 'Circuit de validation créé.' });
});

function fileInput(container: ParentNode = document): HTMLInputElement {
    return container.querySelector('input[type="file"]') as HTMLInputElement;
}

function logoCard(): HTMLElement {
    return screen.getByRole('heading', { name: 'Logo de la compagnie' }).closest('section') as HTMLElement;
}

describe('paramètres de la compagnie : logo', () => {
    it('affiche un aperçu avant validation puis enregistre le logo', async () => {
        renderApp(PATH);

        expect(await screen.findByRole('heading', { level: 1, name: 'Paramètres' }, LAZY)).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Paramètres' })[0]).toHaveAttribute('href', PATH);
        const card = screen.getByRole('heading', { name: 'Logo de la compagnie' }).closest('section') as HTMLElement;
        expect(within(card).getByText('Aucun logo')).toBeInTheDocument();

        const logo = new File(['png'], 'logo.png', { type: 'image/png' });
        fireEvent.change(fileInput(card), { target: { files: [logo] } });

        expect(await within(card).findByText('Aperçu : le logo n’est pas encore enregistré.')).toBeInTheDocument();
        expect(within(card).getByAltText('Aperçu du nouveau logo')).toHaveAttribute('src', 'blob:apercu');
        expect(uploadOwnLogo).not.toHaveBeenCalled();

        await userEvent.click(within(card).getByRole('button', { name: 'Enregistrer le logo' }));
        await waitFor(() => expect(uploadOwnLogo).toHaveBeenCalledWith(logo));
        expect(await screen.findByText('Logo enregistré.')).toBeInTheDocument();
    }, 15000);

    it('refuse un SVG sans appeler le serveur', async () => {
        renderApp(PATH);

        await screen.findByRole('heading', { level: 1, name: 'Paramètres' }, LAZY);
        fireEvent.change(fileInput(logoCard()), { target: { files: [new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })] } });

        expect(await screen.findByText('Le logo doit être une image PNG, JPG ou WebP.')).toBeInTheDocument();
        expect(uploadOwnLogo).not.toHaveBeenCalled();
    }, 15000);

    it('retire le logo après confirmation', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...ADMIN, company: { ...ADMIN.company!, logo_url: '/api/v1/company/logo?v=1' } });
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Retirer le logo' }, LAZY));
        expect(removeOwnLogo).not.toHaveBeenCalled();
        await userEvent.click(screen.getByRole('button', { name: 'Confirmer le retrait' }));

        await waitFor(() => expect(removeOwnLogo).toHaveBeenCalled());
        expect(await screen.findByText('Logo retiré.')).toBeInTheDocument();
    }, 15000);
});

describe('paramètres de la compagnie : fiche d’identité', () => {
    it('l’Administrateur complète et enregistre la fiche d’identité', async () => {
        const user = userEvent.setup();
        vi.mocked(updateOwnIdentity).mockResolvedValue({ ...IDENTITY, short_name: 'DCK', legal_form: 'SARL', signatory_name: 'Awa Koné' });
        renderApp(PATH);

        const card = await screen.findByRole('region', { name: "Fiche d'identité de l'organisation" }, LAZY);
        expect(await within(card).findByText('Code DCK · Cabinet')).toBeInTheDocument();
        expect(within(card).getByRole('button', { name: 'Enregistrer la fiche' })).toBeDisabled();

        await user.type(within(card).getByLabelText('Sigle'), 'DCK');
        await user.type(within(card).getByLabelText('Forme juridique'), 'SARL');
        await user.type(within(card).getByLabelText('Signataire'), 'Awa Koné');
        await user.click(within(card).getByRole('button', { name: 'Enregistrer la fiche' }));

        await waitFor(() => expect(updateOwnIdentity).toHaveBeenCalledTimes(1));
        expect(vi.mocked(updateOwnIdentity).mock.calls[0]![0]).toEqual(expect.objectContaining({
            name: 'DC-KNOWING', short_name: 'DCK', legal_form: 'SARL', signatory_name: 'Awa Koné', phone: null,
        }));
        expect(vi.mocked(updateOwnIdentity).mock.calls[0]![0]).not.toHaveProperty('code');
        expect(await screen.findByText('Fiche d’identité enregistrée')).toBeInTheDocument();
        expect(within(card).getByRole('region', { name: "Cachet de l'organisation" })).toHaveTextContent('Aucun cachet');
    }, 30000);

    it('le Responsable GED ne voit pas la fiche modifiable', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...ADMIN, role: { key: 'resp_ged', label: 'Responsable GED' }, permissions: ['settings.documentary'] });
        vi.mocked(fetchSettings).mockResolvedValue({ ...OVERVIEW, can: { manage: false, documentary: true } });
        renderApp(PATH);

        expect(await screen.findByRole('heading', { name: 'Informations de la compagnie' }, LAZY)).toBeInTheDocument();
        expect(screen.queryByRole('region', { name: "Fiche d'identité de l'organisation" })).not.toBeInTheDocument();
        expect(fetchOwnIdentity).not.toHaveBeenCalled();
    }, 15000);
});

describe('paramètres documentaires', () => {
    const GED: CurrentUser = { ...ADMIN, role: { key: 'resp_ged', label: 'Responsable GED', scope: 'cabinet' }, permissions: ['settings.documentary', 'documents.upload'] };

    it('le Responsable GED règle le dépôt ; les notifications sont en lecture seule', async () => {
        const user = userEvent.setup();
        vi.mocked(fetchCurrentUser).mockResolvedValue(GED);
        vi.mocked(fetchSettings).mockResolvedValue({ ...OVERVIEW, can: { manage: false, documentary: true } });
        renderApp(PATH);

        const deposit = await screen.findByRole('region', { name: 'Paramètres de dépôt' }, LAZY);
        expect(screen.queryByRole('region', { name: 'Logo de la compagnie' })).not.toBeInTheDocument();
        await user.selectOptions(within(deposit).getByRole('combobox', { name: 'Taille maximale par fichier' }), '25');
        await user.click(within(deposit).getByRole('switch', { name: 'Dépôt multiple' }));
        await user.click(within(deposit).getByRole('button', { name: 'Enregistrer' }));
        await waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ 'deposit.max_mb': 25, 'deposit.multiple': false }));

        const notifications = screen.getByRole('region', { name: 'Paramètres de notification' });
        expect(within(notifications).getByText('Lecture seule')).toBeInTheDocument();
        expect(within(notifications).getByRole('switch', { name: 'Rejet' })).toBeDisabled();
    }, 30000);

    it('désactive un type et calcule un nom avec le testeur', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        const types = await screen.findByRole('region', { name: 'Types de documents' }, LAZY);
        await user.click(within(types).getByRole('button', { name: 'Modifier le type FACT-ACH' }));
        const dialog = await screen.findByRole('dialog', { name: 'Modifier le type FACT-ACH' });
        await user.click(within(dialog).getByRole('switch', { name: 'Type actif' }));
        await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
        await waitFor(() => expect(updateDocumentType).toHaveBeenCalledWith(1, { name: 'Facture fournisseur', requires_validation: false, validation_circuit_id: null, is_active: false }));

        const naming = screen.getByRole('region', { name: 'Règles de nommage' });
        expect(await within(naming).findByText('2026-11-30_CLI-0001_FACT-ACH_Orange-CI_Abonnement-fibre-mars.pdf')).toBeInTheDocument();
        expect(computeName).toHaveBeenCalledWith(expect.objectContaining({ type_code: 'FACT-ACH', client_code: 'CLI-0001' }));
    }, 30000);

    it('crée un circuit de validation à plusieurs étapes', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        const card = await screen.findByRole('region', { name: 'Circuits de validation' }, LAZY);
        const steps = await within(card).findByRole('list', { name: 'Étapes du circuit Deux niveaux' });
        expect(within(steps).getByText('Visa de la Direction')).toBeInTheDocument();
        expect(within(steps).getByText('· Directeur du Cabinet')).toBeInTheDocument();
        // Le circuit par défaut ne se supprime pas.
        expect(within(card).queryByRole('button', { name: 'Supprimer le circuit Validation standard' })).not.toBeInTheDocument();

        await user.click(within(card).getByRole('button', { name: 'Nouveau circuit' }));
        const dialog = await screen.findByRole('dialog', { name: 'Nouveau circuit de validation' });
        await user.type(within(dialog).getByRole('textbox', { name: 'Nom du circuit *' }), 'Contrôle juridique');
        await user.clear(within(dialog).getByRole('textbox', { name: "Libellé de l'étape 1" }));
        await user.type(within(dialog).getByRole('textbox', { name: "Libellé de l'étape 1" }), 'Contrôle du département');
        await user.selectOptions(within(dialog).getByRole('combobox', { name: "Valideur de l'étape 1" }), 'department_manager');
        await user.click(within(dialog).getByRole('button', { name: 'Ajouter une étape' }));
        await user.type(within(dialog).getByRole('textbox', { name: "Libellé de l'étape 2" }), 'Visa');
        // Un rôle doit être choisi avant d'enregistrer.
        expect(within(dialog).getByRole('button', { name: 'Créer le circuit' })).toBeDisabled();
        await user.selectOptions(within(dialog).getByRole('combobox', { name: "Rôle de l'étape 2" }), 'directeur');
        await user.click(within(dialog).getByRole('button', { name: "Monter l'étape 2" }));
        await user.click(within(dialog).getByRole('button', { name: 'Créer le circuit' }));

        await waitFor(() =>
            expect(saveValidationCircuit).toHaveBeenCalledWith(null, {
                name: 'Contrôle juridique',
                steps: [
                    { label: 'Visa', type: 'role', role: 'directeur' },
                    { label: 'Contrôle du département', type: 'department_manager', role: null },
                ],
            }),
        );
    }, 30000);

    it('relie un type de document à un circuit', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        const types = await screen.findByRole('region', { name: 'Types de documents' }, LAZY);
        await user.click(within(types).getByRole('button', { name: 'Modifier le type FACT-ACH' }));
        const dialog = await screen.findByRole('dialog', { name: 'Modifier le type FACT-ACH' });
        await within(dialog).findByRole('option', { name: 'Deux niveaux (2 étapes)' });
        await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Circuit de validation' }), '2');
        await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
        await waitFor(() => expect(updateDocumentType).toHaveBeenCalledWith(1, { name: 'Facture fournisseur', requires_validation: true, validation_circuit_id: 2, is_active: true }));
    }, 30000);

    it('affiche tous les types dans un seul tableau, filtrable par catégorie', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        const types = await screen.findByRole('region', { name: 'Types de documents' }, LAZY);
        expect(within(types).queryByRole('tab')).not.toBeInTheDocument();
        expect(within(types).getByText('FACT-ACH')).toBeInTheDocument();
        expect(within(types).getByText('DEVIS')).toBeInTheDocument();

        await user.selectOptions(within(types).getByRole('combobox', { name: 'Filtrer par catégorie' }), '2');
        expect(within(types).queryByText('FACT-ACH')).not.toBeInTheDocument();
        expect(within(types).getByText('DEVIS')).toBeInTheDocument();
    }, 30000);

    it('déplace les formats par clic ou glisser-déposer, signale les changements puis enregistre', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        const card = await screen.findByRole('region', { name: 'Formats autorisés' }, LAZY);
        const allowedZone = within(card).getByRole('region', { name: 'Zone des formats autorisés' });
        const refusedZone = within(card).getByRole('region', { name: 'Zone des formats refusés' });
        expect(within(card).getByText('EXE, BAT')).toBeInTheDocument();
        expect(within(card).getByRole('button', { name: 'Enregistrer' })).toBeDisabled();

        // Clic (ou clavier) : ZIP passe dans les refusés et reste signalé.
        await user.click(within(allowedZone).getByRole('button', { name: /^ZIP \(Archive ZIP\) : autorisé/ }));
        expect(within(refusedZone).getByRole('button', { name: /^ZIP \(Archive ZIP\) : refusé, modifié/ })).toBeInTheDocument();

        // Glisser-déposer : RAR passe dans les autorisés.
        const store: Record<string, string> = {};
        const dataTransfer = { setData: (k: string, v: string) => (store[k] = v), getData: (k: string) => store[k] ?? '', effectAllowed: '' };
        fireEvent.dragStart(within(refusedZone).getByRole('button', { name: /^RAR/ }), { dataTransfer });
        fireEvent.dragOver(allowedZone, { dataTransfer });
        fireEvent.drop(allowedZone, { dataTransfer });
        expect(within(allowedZone).getByRole('button', { name: /^RAR \(Archive RAR\) : autorisé, modifié/ })).toBeInTheDocument();
        expect(within(card).getByRole('status')).toHaveTextContent('2 formats déplacés');

        await user.click(within(card).getByRole('button', { name: 'Enregistrer' }));
        await waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ 'deposit.formats': ['pdf', 'docx', 'rar'] }));
    }, 30000);

    it('règle la confidentialité d’une rubrique ; « Partagés avec tous » reste ouverte', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        const card = await screen.findByRole('region', { name: 'Confidentialité des rubriques' }, LAZY);
        expect(within(card).queryByRole('combobox', { name: 'Accès à la rubrique Partagés avec tous' })).not.toBeInTheDocument();
        expect(within(card).getByRole('combobox', { name: 'Accès à la rubrique Finance cabinet' })).toHaveValue('restreint');

        await user.selectOptions(within(card).getByRole('combobox', { name: 'Accès à la rubrique Finance cabinet' }), 'tous');
        await waitFor(() => expect(updateRubricAccess).toHaveBeenCalledWith(31, 'tous'));
    }, 30000);
});
