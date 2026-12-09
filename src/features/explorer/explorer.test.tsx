import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import {
    addVersion,
    bulkAction,
    checkZip,
    createFolder,
    restoreVersion,
    updateDocumentMetadata,
    deleteDocument,
    depositDocuments,
    fetchTree,
    listDocuments,
    listDocumentTypes,
    listExplorerClients,
    listTrash,
    listVersions,
    pasteItems,
    restoreDocument,
    type ExplorerDocument,
    type ExplorerFolder,
} from '@/api/explorer';
import { createDocumentType, fetchSettings, type SettingsOverview } from '@/api/settings';
import { fetchShareRecipients, listDocumentShares, revokeShare, shareDocument } from '@/api/shares';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/explorer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/explorer')>()),
    listExplorerClients: vi.fn(),
    fetchTree: vi.fn(),
    listDocumentTypes: vi.fn(),
    fetchDepositRules: vi.fn().mockResolvedValue({ formats: ['pdf', 'docx', 'zip'], max_mb: 500 }),
    fetchValidators: vi.fn().mockResolvedValue({
        data: [
            { id: 4, name: 'Jean-Baptiste Koffi', department: 'Comptabilité', role: 'Responsable de Département' },
            { id: 6, name: 'Awa Traoré', department: null, role: 'Directeur du Cabinet' },
        ],
        max: 10,
    }),
    listDocuments: vi.fn(),
    depositDocuments: vi.fn(),
    deleteDocument: vi.fn(),
    restoreDocument: vi.fn(),
    listTrash: vi.fn(),
    listVersions: vi.fn(),
    addVersion: vi.fn(),
    updateDocumentMetadata: vi.fn(),
    bulkAction: vi.fn(),
    checkZip: vi.fn(),
    createFolder: vi.fn(),
    restoreVersion: vi.fn(),
    pasteItems: vi.fn(),
}));

vi.mock('@/api/shares', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/shares')>()),
    fetchShareRecipients: vi.fn(),
    listDocumentShares: vi.fn(),
    shareDocument: vi.fn(),
    revokeShare: vi.fn(),
}));

vi.mock('@/api/settings', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/settings')>()),
    fetchSettings: vi.fn(),
    createDocumentType: vi.fn(),
}));

const LAZY = { timeout: 10000 };
const PATH = '/explorateur';

/** Chemin de la rubrique « 01 Achats » du client, de carte en carte. */
const ACHATS = ['KANGA DISTRIBUTION', 'EX_2026', '01 Pièces comptables', '01 Achats'];

/** Explorateur en cartes (série 2, point 19) : on ouvre le client, puis chaque dossier du chemin. */
async function openFolder(user: ReturnType<typeof userEvent.setup>, ...path: string[]) {
    const content = await screen.findByRole('region', { name: "Contenu de l'explorateur" }, LAZY);
    for (const name of path) {
        await user.click(await within(content).findByRole('button', { name }, LAZY));
    }
}

const USER: CurrentUser = {
    id: 4,
    name: 'Awa Koné',
    email: 'a.kone@exemple.test',
    role: { key: 'resp_ged', label: 'Responsable GED' },
    permissions: ['documents.upload', 'documents.download', 'folders.create'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const can = { add_folder: true, rename: true, move: false, delete: false };
const f = (id: number, parent: number | null, name: string, extra: Partial<ExplorerFolder> = {}): ExplorerFolder => ({
    id,
    parent_id: parent,
    name,
    code: null,
    kind: 'category',
    model_key: null,
    level: 1,
    restricted: false,
    read_only: false,
    custom: false,
    documents_count: 0,
    accepts_documents: true,
    can,
    ...extra,
});

const TREE: ExplorerFolder[] = [
    f(1, null, 'CLI-0042 KANGA DISTRIBUTION', { kind: 'client', level: 0, accepts_documents: false, can: { ...can, rename: false } }),
    f(2, 1, 'À classer', { kind: 'inbox', model_key: 'inbox', documents_count: 2, can: { ...can, add_folder: false, rename: false } }),
    f(3, 1, '00_PERMANENT', { kind: 'permanent', code: null, model_key: 'perm', accepts_documents: false, can: { ...can, rename: false } }),
    f(4, 3, 'Juridique', { code: '01', model_key: 'perm/jur', level: 2 }),
    f(5, 1, 'EX_2026', { kind: 'exercise', model_key: 'ex', accepts_documents: false, can: { ...can, rename: false } }),
    f(6, 5, 'Pièces comptables', { code: '01', model_key: 'ex/pc', level: 2 }),
    f(7, 6, 'Achats', { code: '01', model_key: 'ex/pc/ach', level: 3, documents_count: 1 }),
];

const DOC: ExplorerDocument = {
    id: 11,
    name: '2026-03-15_CLI-0042_FACT-ACH_Orange-CI_Abonnement-fibre-mars.pdf',
    label: 'Abonnement fibre mars',
    tiers: 'Orange CI',
    amount: 45000,
    document_date: '2026-03-15',
    status: 'depose',
    space: 'client',
    folder_id: 7,
    client: { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION' },
    type: { id: 1, code: 'FACT-ACH', name: 'Facture fournisseur (achat)' },
    depositor: 'Awa Koné',
    deposited_at: '2026-04-02T10:00:00+00:00',
    versions_count: 1,
    file: { extension: 'pdf', mime_type: 'application/pdf', size_bytes: 120000, original_name: 'scan.pdf', scan_status: 'non_analyse', previewable: true },
    can: { download: true, move: true, delete: true, restore: false },
};

beforeEach(() => {
    window.localStorage.removeItem('ged.explorer.view');
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(USER);
    vi.mocked(listExplorerClients).mockReset().mockResolvedValue({
        clients: [{ id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION', inbox_count: 2, exercises: [2026] }],
        cabinet: true,
    });
    vi.mocked(fetchTree).mockReset().mockResolvedValue({ folders: TREE, meta: { max_level: 4, can_upload: true, can_manage_folders: true } });
    vi.mocked(listDocumentTypes).mockReset().mockResolvedValue([
        { id: 1, code: 'FACT-ACH', name: 'Facture fournisseur (achat)', group: 'Pièces comptables', space: 'client', target: 'ex/pc/ach', cabinet_only: false, requires_validation: false },
        { id: 2, code: 'NC', name: 'Je ne sais pas (À classer)', group: 'Autre', space: 'client', target: 'inbox', cabinet_only: false, requires_validation: false },
    ]);
    vi.mocked(listDocuments).mockReset().mockResolvedValue([DOC]);
    vi.mocked(depositDocuments).mockReset();
    vi.mocked(fetchShareRecipients).mockReset().mockResolvedValue({
        data: [
            { id: 8, name: 'Yann Gomis', department: 'Comptabilité', role: 'Collaborateur' },
            { id: 9, name: 'Mariam Diallo', department: 'Social', role: 'Responsable de Département' },
        ],
        max: 20,
    });
    vi.mocked(listDocumentShares).mockReset().mockResolvedValue([]);
    vi.mocked(shareDocument).mockReset();
    vi.mocked(revokeShare).mockReset();
    vi.mocked(deleteDocument).mockReset().mockResolvedValue();
    vi.mocked(restoreDocument).mockReset();
    vi.mocked(listTrash).mockReset().mockResolvedValue([]);
    vi.mocked(listVersions).mockReset().mockResolvedValue([
        { id: 21, number: 1, name: DOC.name, original_name: 'scan.pdf', extension: 'pdf', size_bytes: 120000, note: null, uploader: 'Awa Koné', created_at: '2026-04-02T10:00:00+00:00', current: true },
    ]);
    vi.mocked(addVersion).mockReset();
    vi.mocked(updateDocumentMetadata).mockReset();
    vi.mocked(bulkAction).mockReset();
    vi.mocked(createFolder).mockReset().mockResolvedValue();
    vi.mocked(checkZip).mockReset();
    vi.mocked(restoreVersion).mockReset();
    vi.mocked(pasteItems).mockReset();
});

describe('Explorateur documentaire', () => {
    it('présente les espaces, les clients en cartes, puis le dossier du client sans arborescence latérale', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        expect(await screen.findByRole('heading', { level: 1, name: 'Explorateur documentaire' }, LAZY)).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /Espace Clients/ })).toHaveAttribute('aria-selected', 'true');
        expect(await screen.findByRole('tab', { name: 'Espace Cabinet' })).toBeInTheDocument();
        expect(screen.queryByRole('tree')).not.toBeInTheDocument();
        const clients = await screen.findByRole('list', { name: 'Clients' });
        expect(within(clients).getByRole('button', { name: 'KANGA DISTRIBUTION' })).toHaveAccessibleDescription(/CLI-0042/);
        expect(screen.getByRole('button', { name: 'Retour au dossier précédent' })).toBeDisabled();

        await openFolder(user, 'KANGA DISTRIBUTION');
        const folders = await screen.findByRole('region', { name: 'Dossiers' });
        expect(within(folders).getByRole('button', { name: 'À classer' })).toHaveAccessibleDescription('2 documents');
        expect(within(folders).getByRole('button', { name: '00_PERMANENT' })).toHaveAccessibleDescription('1 sous-dossier · 0 document');
        const crumbs = screen.getByRole('navigation', { name: 'Fil du dossier' });
        expect(within(crumbs).getByRole('button', { name: 'KANGA DISTRIBUTION' })).toHaveAttribute('aria-current', 'page');

        // Navigation progressive, fil d'Ariane et retour au dossier précédent.
        await openFolder(user, 'EX_2026', '01 Pièces comptables');
        expect(screen.getByRole('heading', { level: 2, name: '01 Pièces comptables' })).toBeInTheDocument();
        expect(within(crumbs).getAllByRole('button').map((b) => b.textContent)).toEqual(['Espace Clients', 'KANGA DISTRIBUTION', 'EX_2026', '01 Pièces comptables']);
        await user.click(screen.getByRole('button', { name: 'Retour au dossier précédent' }));
        expect(await screen.findByRole('heading', { level: 2, name: 'EX_2026' })).toBeInTheDocument();
        await user.click(within(crumbs).getByRole('button', { name: 'Espace Clients' }));
        expect(await screen.findByRole('list', { name: 'Clients' })).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Explorateur documentaire' })[0]).toHaveAttribute('href', PATH);
    }, 30000);

    it('retrouve des dossiers et des documents par la recherche', async () => {
        const user = userEvent.setup();
        vi.mocked(listDocuments).mockImplementation(async (params) => (params.q ? [DOC] : []));
        renderApp(PATH);
        await openFolder(user, 'KANGA DISTRIBUTION');

        await user.type(screen.getByRole('searchbox', { name: 'Rechercher des dossiers et des documents' }), 'achat');
        const folders = await screen.findByRole('region', { name: 'Dossiers trouvés' });
        expect(within(folders).getByRole('button', { name: '01 Achats' })).toHaveAccessibleDescription(/KANGA DISTRIBUTION › EX_2026 › 01 Pièces comptables/);
        const docs = await screen.findByRole('region', { name: 'Documents trouvés' });
        expect(await within(docs).findByRole('button', { name: DOC.name })).toBeInTheDocument();

        await user.click(within(folders).getByRole('button', { name: '01 Achats' }));
        expect(await screen.findByRole('heading', { level: 2, name: '01 Achats' })).toBeInTheDocument();
        expect(screen.getByRole('searchbox', { name: 'Rechercher des dossiers et des documents' })).toHaveValue('');
    }, 30000);

    it('ne présente que l’Espace Entreprise à une entreprise', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({
            ...USER,
            company: { id: 2, code: 'ACME', name: 'ACME Industries', type: 'entreprise', modules: ['services'], internal_space_label: 'Espace Entreprise' },
        });
        vi.mocked(listExplorerClients).mockResolvedValue({ clients: [], cabinet: true });
        renderApp(PATH);

        expect(await screen.findByRole('tab', { name: 'Espace Entreprise' }, LAZY)).toHaveAttribute('aria-selected', 'true');
        expect(screen.queryByRole('tab', { name: /Espace Clients/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('tab', { name: 'Espace Cabinet' })).not.toBeInTheDocument();
        await waitFor(() => expect(fetchTree).toHaveBeenCalledWith('cabinet', null));
    }, 20000);

    it('ouvre une rubrique, affiche ses documents et la fiche du document', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await openFolder(user, ...ACHATS);

        expect(await screen.findByRole('heading', { level: 2, name: '01 Achats' })).toBeInTheDocument();
        await user.click(await screen.findByRole('button', { name: DOC.name }));

        const sheet = screen.getByRole('complementary', { name: 'Fiche du document' });
        expect(within(sheet).getByText('Orange CI')).toBeInTheDocument();
        expect(within(sheet).getByText('45 000 FCFA')).toBeInTheDocument();
        expect(within(sheet).getByRole('link', { name: 'Télécharger' })).toHaveAttribute('href', '/api/v1/documents/11/download');

        // Carte du document : format, type, date de dépôt et actions permises.
        const card = within(screen.getByRole('list', { name: 'Documents' })).getByRole('listitem');
        expect(card).toHaveTextContent('pdf · Facture fournisseur (achat)');
        expect(card).toHaveTextContent('Déposé le 02/04/2026');
        expect(within(card).getByRole('button', { name: `Voir ${DOC.name}` })).toBeInTheDocument();
        expect(within(card).getByRole('link', { name: `Télécharger ${DOC.name}` })).toHaveAttribute('href', '/api/v1/documents/11/download');

        // Affichage en liste, mémorisé.
        await user.click(screen.getByRole('button', { name: 'Afficher en liste' }));
        expect(screen.getByRole('table')).toHaveTextContent(DOC.name);
        expect(window.localStorage.getItem('ged.explorer.view')).toBe('liste');
    }, 30000);

    it('sépare la transmission pour validation du partage avec des collaborateurs', async () => {
        const user = userEvent.setup();
        vi.mocked(listDocumentTypes).mockResolvedValue([
            {
                id: 1, code: 'FACT-ACH', name: 'Facture fournisseur (achat)', group: 'Pièces comptables', space: 'client', target: 'ex/pc/ach', cabinet_only: false,
                requires_validation: true, circuit: { name: 'Deux niveaux', steps: ['Contrôle du département', 'Visa de la Direction'] },
            },
        ]);
        vi.mocked(depositDocuments).mockResolvedValue({ documents: [DOC], folderId: 7 });
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: 'Déposer' }));
        const dialog = await screen.findByRole('dialog', { name: 'Déposer un document' });

        const validation = await within(dialog).findByRole('region', { name: 'Transmission pour validation' });
        expect(validation).toHaveTextContent('« Deux niveaux » : 1. Contrôle du département → 2. Visa de la Direction');
        expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument();

        // Valideurs choisis (09/12/2026, facultatif) : seuls les valideurs possibles du dossier sont proposés.
        expect(validation).toHaveTextContent('Sans choix, le document part aux valideurs prévus par le circuit.');
        await user.type(await within(validation).findByRole('searchbox', { name: 'Rechercher un valideur' }), 'koffi');
        await user.click(within(validation).getByRole('button', { name: /Jean-Baptiste Koffi/ }));
        expect(within(within(validation).getByRole('list', { name: 'Valideurs choisis' })).getByText('Jean-Baptiste Koffi')).toBeInTheDocument();
        expect(validation).toHaveTextContent('Seule la personne choisie recevra et validera ce document');

        const sharing = within(dialog).getByRole('region', { name: 'Partage avec des collaborateurs' });
        await user.type(await within(sharing).findByRole('searchbox', { name: 'Rechercher un collaborateur' }), 'social');
        expect(within(sharing).queryByText('Yann Gomis')).not.toBeInTheDocument();
        await user.click(within(sharing).getByRole('button', { name: /Mariam Diallo/ }));
        expect(within(within(sharing).getByRole('list', { name: 'Collaborateurs sélectionnés' })).getByText('Mariam Diallo')).toBeInTheDocument();

        await user.upload(dialog.querySelector('input[type="file"]') as HTMLInputElement, new File(['%PDF-1.4'], 'scan.pdf', { type: 'application/pdf' }));
        await user.click(within(dialog).getByRole('button', { name: 'Déposer' }));
        await waitFor(() => expect(depositDocuments).toHaveBeenCalled());
        expect(vi.mocked(depositDocuments).mock.calls[0]![0]).toMatchObject({ submit: true, share_with: [9], validators: [4] });
    }, 30000);

    it('partage un document déjà déposé depuis sa fiche, en consultation', async () => {
        const user = userEvent.setup();
        vi.mocked(listDocuments).mockResolvedValue([{ ...DOC, can: { ...DOC.can, share: true } }]);
        vi.mocked(listDocumentShares).mockResolvedValue([
            { id: 8, name: 'Yann Gomis', department: 'Comptabilité', role: 'Collaborateur', shared_by: 'Awa Koné', shared_at: '2026-12-07T10:00:00+00:00' },
        ]);
        vi.mocked(shareDocument).mockResolvedValue('Document partagé avec 1 collaborateur(s), en consultation.');
        vi.mocked(revokeShare).mockResolvedValue('Partage retiré.');
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: DOC.name }));
        await user.click(within(screen.getByRole('complementary', { name: 'Fiche du document' })).getByRole('button', { name: 'Partager' }));

        const dialog = await screen.findByRole('dialog', { name: 'Partager le document' });
        expect(dialog).toHaveTextContent('Ils ne pourront ni le modifier, ni le déplacer, ni le valider');
        const current = await within(dialog).findByRole('region', { name: 'Déjà partagé avec' });
        expect(within(current).getByText('Yann Gomis')).toBeInTheDocument();

        // Un destinataire actuel n'est pas proposé une seconde fois.
        const adding = within(dialog).getByRole('region', { name: 'Ajouter des collaborateurs' });
        await within(adding).findByRole('button', { name: /Mariam Diallo/ });
        expect(within(adding).queryByRole('button', { name: /Yann Gomis/ })).not.toBeInTheDocument();
        await user.click(within(adding).getByRole('button', { name: /Mariam Diallo/ }));
        await user.click(within(dialog).getByRole('button', { name: 'Partager' }));
        await waitFor(() => expect(shareDocument).toHaveBeenCalledWith(11, [9]));

        await user.click(within(current).getByRole('button', { name: 'Retirer le partage avec Yann Gomis' }));
        await waitFor(() => expect(revokeShare).toHaveBeenCalledWith(11, 8));
    }, 30000);

    it('n’affiche pas « Partager » sans le droit de partager', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: DOC.name }));
        expect(within(screen.getByRole('complementary', { name: 'Fiche du document' })).queryByRole('button', { name: 'Partager' })).not.toBeInTheDocument();
    }, 20000);

    it('propose le type et le nom calculé au dépôt depuis la rubrique', async () => {
        const user = userEvent.setup();
        vi.mocked(depositDocuments).mockResolvedValue({ documents: [DOC], folderId: 7 });
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: 'Déposer' }));

        const dialog = await screen.findByRole('dialog', { name: 'Déposer un document' });
        await waitFor(() => expect(within(dialog).getByText('KANGA DISTRIBUTION › EX_2026 › 01 Pièces comptables › 01 Achats', { exact: false })).toBeInTheDocument());

        await user.type(within(dialog).getByPlaceholderText('ex. DC-KNOWING'), 'Orange CI');
        await user.type(within(dialog).getByPlaceholderText('ex. Abonnement fibre mars'), 'Abonnement fibre mars');
        expect(within(dialog).getByText(/_CLI-0042_FACT-ACH_Orange-CI_Abonnement-fibre-mars\.pdf$/)).toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', { name: 'Déposer' }));
        expect(await within(dialog).findByText('Ajoutez au moins un fichier.')).toBeInTheDocument();

        const file = new File(['%PDF-1.4'], 'scan.pdf', { type: 'application/pdf' });
        await user.upload(dialog.querySelector('input[type="file"]') as HTMLInputElement, file);
        await user.click(within(dialog).getByRole('button', { name: 'Déposer' }));

        await waitFor(() => expect(depositDocuments).toHaveBeenCalled());
        const payload = vi.mocked(depositDocuments).mock.calls[0]![0];
        expect(payload).toMatchObject({ space: 'client', client_id: 1, document_type_id: 1, exercise: 2026, tiers: 'Orange CI' });
        expect(await screen.findByText('1 document(s) déposé(s)')).toBeInTheDocument();
    }, 30000);

    it('place un document dans la corbeille avec un motif, puis le restaure', async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: DOC.name }));
        await user.click(within(screen.getByRole('complementary', { name: 'Fiche du document' })).getByRole('button', { name: 'Supprimer' }));

        const confirm = await screen.findByRole('dialog', { name: 'Supprimer le document ?' });
        await user.type(within(confirm).getByRole('textbox'), 'Doublon');
        await user.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
        await waitFor(() => expect(deleteDocument).toHaveBeenCalledWith(11, 'Doublon'));
        expect(await screen.findByText('Document placé dans la corbeille')).toBeInTheDocument();

        const trashed = { ...DOC, deleted_at: '2026-11-30T09:00:00+00:00', deleted_by: 'Awa Koné', can: { download: false, move: false, delete: false, restore: true } };
        vi.mocked(listTrash).mockResolvedValue([trashed]);
        vi.mocked(restoreDocument).mockResolvedValue(DOC);
        await user.click(screen.getByRole('button', { name: 'Corbeille' }));

        const dialog = await screen.findByRole('dialog', { name: 'Corbeille' });
        const list = await within(dialog).findByRole('list', { name: 'Documents supprimés' });
        expect(within(list).getByText(/supprimé par Awa Koné/)).toBeInTheDocument();
        await user.click(within(list).getByRole('button', { name: 'Restaurer' }));
        await waitFor(() => expect(restoreDocument).toHaveBeenCalledWith(11));
        expect(await screen.findByText('Document restauré')).toBeInTheDocument();
    }, 30000);

    it('dépose une nouvelle version depuis la fiche avec une note obligatoire', async () => {
        const user = userEvent.setup();
        vi.mocked(listDocuments).mockResolvedValue([{ ...DOC, can: { ...DOC.can, add_version: true } }]);
        vi.mocked(addVersion).mockResolvedValue({ document: { ...DOC, versions_count: 2 }, message: 'Version 2 enregistrée.' });
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: DOC.name }));

        const sheet = screen.getByRole('complementary', { name: 'Fiche du document' });
        const history = await within(sheet).findByRole('region', { name: 'Historique des versions' });
        expect(await within(history).findByText(/dépôt initial/)).toBeInTheDocument();
        expect(within(history).getByRole('link', { name: 'Télécharger la version v1' })).toHaveAttribute('href', '/api/v1/documents/11/versions/21/download');

        await user.click(within(sheet).getByRole('button', { name: 'Nouvelle version' }));
        const dialog = await screen.findByRole('dialog', { name: 'Nouvelle version v2' });
        await user.click(within(dialog).getByRole('button', { name: 'Enregistrer la version v2' }));
        expect(await within(dialog).findByText('Choisissez le fichier de la nouvelle version.')).toBeInTheDocument();

        const file = new File(['date;montant'], 'releve.csv', { type: 'text/csv' });
        await user.upload(dialog.querySelector('input[type="file"]') as HTMLInputElement, file);
        expect(within(dialog).getByText(/prendra l'extension .csv/)).toBeInTheDocument();
        await user.type(within(dialog).getByRole('textbox'), 'abc');
        await user.click(within(dialog).getByRole('button', { name: 'Enregistrer la version v2' }));
        expect(await within(dialog).findByText(/5 caractères au moins/)).toBeInTheDocument();
        expect(addVersion).not.toHaveBeenCalled();

        await user.type(within(dialog).getByRole('textbox'), ' : correction du solde');
        await user.click(within(dialog).getByRole('button', { name: 'Enregistrer la version v2' }));
        await waitFor(() => expect(addVersion).toHaveBeenCalledWith(11, file, 'abc : correction du solde'));
        expect(await screen.findByText('Version 2 enregistrée.')).toBeInTheDocument();
    }, 30000);

    it('modifie les informations d\'un document et exige un motif pour supprimer un document validé', async () => {
        const user = userEvent.setup();
        const validated = { ...DOC, status: 'valide', status_label: 'Validé', can: { ...DOC.can, edit: true, delete: true, reason_required: true } };
        vi.mocked(listDocuments).mockResolvedValue([validated]);
        vi.mocked(updateDocumentMetadata).mockResolvedValue({ ...validated, tiers: 'MTN CI', name: '2026-03-15_CLI-0042_FACT-ACH_MTN-CI_Abonnement-fibre-mars.pdf' });
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: DOC.name }));
        const sheet = screen.getByRole('complementary', { name: 'Fiche du document' });

        await user.click(within(sheet).getByRole('button', { name: 'Modifier' }));
        const dialog = await screen.findByRole('dialog', { name: 'Modifier les informations' });
        const tiers = within(dialog).getByPlaceholderText('ex. DC-KNOWING');
        await user.clear(tiers);
        await user.type(tiers, 'MTN CI');
        await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
        await waitFor(() => expect(updateDocumentMetadata).toHaveBeenCalledWith(11, expect.objectContaining({ tiers: 'MTN CI', label: 'Abonnement fibre mars' })));
        expect(await screen.findByText('Informations modifiées')).toBeInTheDocument();

        await user.click(within(screen.getByRole('complementary', { name: 'Fiche du document' })).getByRole('button', { name: 'Supprimer' }));
        const confirm = await screen.findByRole('dialog', { name: 'Supprimer le document ?' });
        expect(within(confirm).getByText(/obligatoire, document validé/)).toBeInTheDocument();
        expect(within(confirm).getByRole('button', { name: 'Supprimer' })).toBeDisabled();
        await user.type(within(confirm).getByRole('textbox'), 'Doublon validé par erreur');
        expect(within(confirm).getByRole('button', { name: 'Supprimer' })).toBeEnabled();
    }, 30000);
});

describe('Explorateur : actions groupées et restauration (étape 2)', () => {
    const DOC2: ExplorerDocument = { ...DOC, id: 12, name: '2026-03-20_CLI-0042_FACT-ACH_MTN-CI_Forfait-mars.pdf', label: 'Forfait mars', tiers: 'MTN CI' };

    async function openAchats() {
        const user = userEvent.setup();
        vi.mocked(listDocuments).mockResolvedValue([DOC, DOC2]);
        renderApp(PATH);
        await openFolder(user, ...ACHATS);
        await screen.findByRole('button', { name: DOC2.name });

        return user;
    }

    it('affiche la barre de sélection et liste les documents ignorés après une corbeille groupée', async () => {
        vi.mocked(bulkAction).mockResolvedValue({
            done: [{ id: 11, name: DOC.name }],
            skipped: [{ id: 12, name: DOC2.name, reason: 'Document validé : un motif de 10 caractères au moins est obligatoire.' }],
            message: '1 document(s) placé(s) dans la corbeille, 1 ignoré(s).',
        });
        const user = await openAchats();

        await user.click(screen.getByRole('checkbox', { name: 'Sélectionner tous les documents affichés' }));
        const bar = screen.getByRole('toolbar', { name: 'Actions sur la sélection' });
        expect(within(bar).getByText('2 éléments sélectionnés')).toBeInTheDocument();
        expect(within(bar).getByRole('button', { name: 'Télécharger' })).toBeInTheDocument();
        expect(within(bar).getByRole('button', { name: 'Déplacer' })).toBeInTheDocument();
        expect(within(bar).queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument();

        await user.click(within(bar).getByRole('button', { name: 'Supprimer' }));
        const dialog = await screen.findByRole('dialog', { name: 'Supprimer 2 documents ?' });
        await user.click(within(dialog).getByRole('button', { name: 'Supprimer tout' }));

        await waitFor(() => expect(bulkAction).toHaveBeenCalledWith('trash', [11, 12], { destination_id: undefined, reason: '', confirm_share: false }));
        const result = await screen.findByRole('dialog', { name: '1 document(s) placé(s) dans la corbeille, 1 ignoré(s).' });
        expect(within(result).getByText('Document validé : un motif de 10 caractères au moins est obligatoire.')).toBeInTheDocument();
        expect(screen.queryByRole('toolbar', { name: 'Actions sur la sélection' })).not.toBeInTheDocument();
    }, 30000);

    it('prépare le ZIP et propose le téléchargement des documents retenus', async () => {
        vi.mocked(checkZip).mockResolvedValue({ count: 1, total_bytes: 120000, ids: [11], skipped: [{ id: 12, name: DOC2.name, reason: 'Fichier introuvable.' }] });
        const user = await openAchats();

        await user.click(screen.getByRole('checkbox', { name: `Sélectionner ${DOC.name}` }));
        await user.click(screen.getByRole('checkbox', { name: `Sélectionner ${DOC2.name}` }));
        await user.click(within(screen.getByRole('toolbar', { name: 'Actions sur la sélection' })).getByRole('button', { name: 'Télécharger' }));

        const dialog = await screen.findByRole('dialog', { name: 'Télécharger la sélection' });
        expect(await within(dialog).findByText('1 document')).toBeInTheDocument();
        expect(within(dialog).getByText('Fichier introuvable.')).toBeInTheDocument();
        expect(within(dialog).getByRole('link', { name: 'Télécharger le ZIP' })).toHaveAttribute('href', '/api/v1/documents/bulk/zip?ids=11');
        expect(checkZip).toHaveBeenCalledWith([11, 12]);
    }, 30000);

    it("restaure une ancienne version depuis l'historique de la fiche", async () => {
        vi.mocked(listVersions).mockResolvedValue([
            { id: 22, number: 2, name: DOC.name, original_name: 'scan.pdf', extension: 'pdf', size_bytes: 130000, note: 'Correction du montant', uploader: 'Awa Koné', created_at: '2026-04-05T10:00:00+00:00', current: true },
            { id: 21, number: 1, name: DOC.name, original_name: 'scan.pdf', extension: 'pdf', size_bytes: 120000, note: null, uploader: 'Awa Koné', created_at: '2026-04-02T10:00:00+00:00', current: false },
        ]);
        vi.mocked(restoreVersion).mockResolvedValue({ document: { ...DOC, versions_count: 3 }, message: 'Version 1 restaurée en version 3.' });
        const user = userEvent.setup();
        vi.mocked(listDocuments).mockResolvedValue([{ ...DOC, can: { ...DOC.can, add_version: true } }]);
        renderApp(PATH);
        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: DOC.name }));

        const sheet = screen.getByRole('complementary', { name: 'Fiche du document' });
        expect(within(sheet).queryByRole('button', { name: 'Restaurer la version v2' })).not.toBeInTheDocument();
        await user.click(await within(sheet).findByRole('button', { name: 'Restaurer la version v1' }));

        const dialog = await screen.findByRole('dialog', { name: 'Restaurer la version v1' });
        await user.type(within(dialog).getByRole('textbox'), 'Retour au relevé initial');
        await user.click(within(dialog).getByRole('button', { name: 'Restaurer' }));

        await waitFor(() => expect(restoreVersion).toHaveBeenCalledWith(11, 21, 'Retour au relevé initial'));
        expect(await screen.findByText('Version 1 restaurée en version 3.')).toBeInTheDocument();
    }, 30000);
});

describe('Explorateur : nouvelle rubrique de l\'Espace Cabinet (D1)', () => {
    it('crée une rubrique de premier niveau depuis la racine de l\'Espace Cabinet', async () => {
        const CABINET: ExplorerFolder[] = [
            f(30, null, 'Direction', { kind: 'space', code: '01', restricted: true }),
            f(31, null, 'Finance cabinet', { kind: 'space', code: '03' }),
        ];
        vi.mocked(fetchTree).mockImplementation(async (space) =>
            space === 'cabinet'
                ? { folders: CABINET, meta: { max_level: 3, can_upload: true, can_manage_folders: true, can_add_rubric: true } }
                : { folders: TREE, meta: { max_level: 4, can_upload: true, can_manage_folders: true } },
        );
        const user = userEvent.setup();
        renderApp(PATH);

        await user.click(await screen.findByRole('tab', { name: 'Espace Cabinet' }, LAZY));
        await user.click(await screen.findByRole('button', { name: 'Nouvelle rubrique' }));

        const dialog = await screen.findByRole('dialog', { name: 'Nouvelle rubrique' });
        await user.type(within(dialog).getByRole('textbox'), 'Juridique cabinet');
        await user.click(within(dialog).getByRole('button', { name: 'Créer' }));

        await waitFor(() => expect(createFolder).toHaveBeenCalledWith(null, 'Juridique cabinet', undefined));
        expect(await screen.findByText('Rubrique créée')).toBeInTheDocument();
    }, 30000);
});

describe('Explorateur : traitements des documents (étape 3)', () => {
    async function openSheet(doc: ExplorerDocument) {
        const user = userEvent.setup();
        vi.mocked(listDocuments).mockResolvedValue([doc]);
        renderApp(PATH);
        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: doc.name }));

        return { user, sheet: screen.getByRole('complementary', { name: 'Fiche du document' }) };
    }

    it('propose les valeurs détectées et ne les applique qu\'après acceptation', async () => {
        const doc: ExplorerDocument = {
            ...DOC,
            tiers: null,
            amount: null,
            file: { ...DOC.file!, text_status: 'indexe', scan_status: 'sain' },
            suggestions: { tiers: 'Orange CI', amount: 1250000 },
            can: { ...DOC.can, edit: true },
        };
        vi.mocked(updateDocumentMetadata).mockResolvedValue({ ...doc, tiers: 'Orange CI', amount: 1250000, suggestions: null });
        const { user, sheet } = await openSheet(doc);

        expect(within(sheet).getByText('Contenu indexé')).toBeInTheDocument();
        expect(within(sheet).getByText('Analysé, aucun virus')).toBeInTheDocument();
        const box = within(sheet).getByRole('region', { name: 'Valeurs détectées' });
        expect(within(box).getByText('Orange CI')).toBeInTheDocument();
        expect(within(box).getByText('1 250 000 FCFA')).toBeInTheDocument();
        expect(updateDocumentMetadata).not.toHaveBeenCalled();

        await user.click(within(box).getByRole('button', { name: 'Appliquer' }));

        await waitFor(() =>
            expect(updateDocumentMetadata).toHaveBeenCalledWith(11, { document_date: '2026-03-15', tiers: 'Orange CI', label: 'Abonnement fibre mars', amount: '1250000' }, true),
        );
        expect(await screen.findByText('Valeurs appliquées')).toBeInTheDocument();
    }, 30000);

    it('signale un fichier infecté et retire le téléchargement', async () => {
        const doc: ExplorerDocument = { ...DOC, file: { ...DOC.file!, scan_status: 'infecte', previewable: false } };
        const { sheet } = await openSheet(doc);

        expect(within(sheet).getByRole('alert')).toHaveTextContent('Virus détecté.');
        expect(within(sheet).getByText('Virus détecté : fichier bloqué')).toBeInTheDocument();
        expect(within(sheet).queryByRole('link', { name: 'Télécharger' })).not.toBeInTheDocument();
    }, 30000);

    it('ajoute un type de document depuis le dépôt avec le bouton « + » et le sélectionne', async () => {
        const user = userEvent.setup();
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...USER, permissions: [...USER.permissions, 'settings.documentary'] });
        vi.mocked(fetchSettings).mockResolvedValue({
            categories: [
                { id: 7, code: 'PIECES', name: 'Pièces comptables', types: 6 },
                { id: 8, code: 'AUTRE', name: 'Autre', types: 1 },
            ],
            targets: [
                { key: 'inbox', label: 'À classer', space: 'client' },
                { key: 'ex/pc/ach', label: 'EX_AAAA › 01 Pièces comptables › 01 Achats', space: 'client' },
                { key: 'cab/fin', label: 'Espace Cabinet › 03 Finances', space: 'cabinet' },
            ],
        } as unknown as SettingsOverview);
        vi.mocked(createDocumentType).mockImplementation(async () => {
            // Le serveur renvoie ensuite le nouveau type dans la liste du dépôt.
            const types = await listDocumentTypes();
            vi.mocked(listDocumentTypes).mockResolvedValue([
                ...types,
                { id: 50, code: 'AVO-01', name: 'Avoir fournisseur', group: 'Pièces comptables', space: 'client', target: 'ex/pc/ach', cabinet_only: false, requires_validation: false },
            ]);

            return {
                id: 50, code: 'AVO-01', name: 'Avoir fournisseur', requires_validation: false, is_active: true, space: 'client', target: 'ex/pc/ach', cabinet_only: false,
                category: { id: 7, code: 'PIECES', name: 'Pièces comptables' },
            };
        });
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: 'Déposer' }));
        const deposit = await screen.findByRole('dialog', { name: 'Déposer un document' });

        await user.click(within(deposit).getByRole('button', { name: 'Ajouter un type de document' }));
        const dialog = await screen.findByRole('dialog', { name: 'Nouveau type de document' });
        await user.type(await within(dialog).findByRole('textbox'), 'Avoir fournisseur');
        // Catégorie et rubrique proposées à partir du dossier ouvert et du type choisi.
        expect(within(dialog).getByRole('combobox', { name: 'Catégorie' })).toHaveValue('7');
        expect(within(dialog).getByRole('combobox', { name: 'Rangé dans' })).toHaveValue('ex/pc/ach');
        await user.click(within(dialog).getByRole('button', { name: 'Ajouter le type' }));

        await waitFor(() => expect(createDocumentType).toHaveBeenCalledWith({ document_category_id: 7, name: 'Avoir fournisseur', target: 'ex/pc/ach', requires_validation: false }));
        await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nouveau type de document' })).not.toBeInTheDocument());
        expect(within(deposit).getByRole('option', { name: 'Avoir fournisseur' })).toBeInTheDocument();
        expect(within(deposit).getByDisplayValue('Avoir fournisseur')).toBeInTheDocument();
    }, 30000);

    it("n'affiche pas le bouton « + » sans le droit de gérer les types", async () => {
        const user = userEvent.setup();
        renderApp(PATH);

        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('button', { name: 'Déposer' }));
        const deposit = await screen.findByRole('dialog', { name: 'Déposer un document' });

        expect(within(deposit).queryByRole('button', { name: 'Ajouter un type de document' })).not.toBeInTheDocument();
    }, 30000);
});

describe('Explorateur : copier, couper, coller (08/12/2026)', () => {
    const ORANGE = f(8, 7, 'Fournisseur Orange', { kind: 'free', custom: true, level: 4, code: '01', can: { ...can, move: true, copy: true } });

    beforeEach(() => {
        vi.mocked(fetchTree).mockResolvedValue({ folders: [...TREE, ORANGE], meta: { max_level: 4, can_upload: true, can_manage_folders: true } });
        vi.mocked(listDocuments).mockImplementation(async (params) => (params.folder_id === 7 ? [{ ...DOC, can: { ...DOC.can, copy: true } }] : []));
    });

    it('copie un document avec Ctrl+C et le colle avec Ctrl+V dans le dossier ouvert', async () => {
        const user = userEvent.setup();
        vi.mocked(pasteItems).mockResolvedValue({ done: [{ id: 11, name: DOC.name, type: 'document' }], skipped: [], message: '1 élément(s) copié(s).' });
        renderApp(PATH);
        await openFolder(user, ...ACHATS);

        // Rien de sélectionné : un rappel, aucun presse-papiers.
        await user.keyboard('{Control>}c{/Control}');
        expect(await screen.findByText('Aucun élément sélectionné')).toBeInTheDocument();

        await user.click(await screen.findByRole('checkbox', { name: `Sélectionner ${DOC.name}` }));
        expect(screen.getByRole('toolbar', { name: 'Actions sur la sélection' })).toHaveTextContent('Ctrl+C copier · Ctrl+X couper');
        await user.keyboard('{Control>}c{/Control}');
        expect(await screen.findByText('1 élément copié')).toBeInTheDocument();
        expect(screen.getByText(/pour les coller ici/)).toBeInTheDocument();

        await openFolder(user, '01 Fournisseur Orange');
        expect(await screen.findByRole('heading', { level: 2, name: '01 Fournisseur Orange' })).toBeInTheDocument();
        await user.keyboard('{Control>}v{/Control}');

        await waitFor(() => expect(pasteItems).toHaveBeenCalledTimes(1));
        expect(vi.mocked(pasteItems).mock.calls[0]?.[0]).toEqual({ mode: 'copy', destinationId: 8, documents: [11], folders: [] });
        expect(await screen.findByText('1 élément(s) copié(s).')).toBeInTheDocument();
        // Après une copie, le presse-papiers reste disponible pour coller ailleurs.
        expect(screen.getByText(/pour les coller ici/)).toBeInTheDocument();
        await user.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByText(/pour les coller ici/)).not.toBeInTheDocument());
    }, 30000);

    it('coupe un dossier ajouté et demande un motif quand le serveur l’exige', async () => {
        const user = userEvent.setup();
        const reasonError = Object.assign(new Error('422'), {
            isAxiosError: true,
            response: { status: 422, data: { message: 'Motif obligatoire.', errors: { reason: ['Document validé : un motif de 10 caractères au moins est obligatoire pour le déplacer.'] } } },
        });
        vi.mocked(pasteItems)
            .mockRejectedValueOnce(reasonError)
            .mockResolvedValueOnce({ done: [{ id: 8, name: 'Fournisseur Orange', type: 'folder' }], skipped: [], message: '1 élément(s) déplacé(s).' });
        renderApp(PATH);
        await openFolder(user, ...ACHATS);

        await user.click(await screen.findByRole('checkbox', { name: 'Sélectionner le dossier 01 Fournisseur Orange' }));
        await user.keyboard('{Control>}x{/Control}');
        expect(await screen.findByText('1 élément coupé')).toBeInTheDocument();

        // Un dossier qui ne reçoit pas de documents directement reste une destination : on y colle le dossier.
        const crumbs = screen.getByRole('navigation', { name: 'Fil du dossier' });
        await user.click(within(crumbs).getByRole('button', { name: 'KANGA DISTRIBUTION' }));
        await openFolder(user, '00_PERMANENT', '01 Juridique');
        await user.keyboard('{Control>}v{/Control}');

        const dialog = await screen.findByRole('dialog', { name: /Motif du déplacement/ });
        await user.type(within(dialog).getByRole('textbox'), 'Erreur de classement');
        await user.click(within(dialog).getByRole('button', { name: 'Coller' }));

        await waitFor(() => expect(pasteItems).toHaveBeenCalledTimes(2));
        expect(vi.mocked(pasteItems).mock.calls[1]?.[0]).toEqual({ mode: 'cut', destinationId: 4, documents: [], folders: [8], reason: 'Erreur de classement' });
        expect(await screen.findByText('1 élément(s) déplacé(s).')).toBeInTheDocument();
        // Après un déplacement, le presse-papiers est vidé.
        expect(screen.queryByText(/coupé\./)).not.toBeInTheDocument();
    }, 30000);

    it('ne colle pas dans un autre client', async () => {
        const user = userEvent.setup();
        vi.mocked(listExplorerClients).mockResolvedValue({
            clients: [
                { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION', inbox_count: 2, exercises: [2026] },
                { id: 2, code: 'CLI-0050', name: 'SOTRA', inbox_count: 0, exercises: [2026] },
            ],
            cabinet: true,
        });
        renderApp(PATH);
        await openFolder(user, ...ACHATS);
        await user.click(await screen.findByRole('checkbox', { name: `Sélectionner ${DOC.name}` }));
        await user.keyboard('{Control>}c{/Control}');

        await user.click(within(screen.getByRole('navigation', { name: 'Fil du dossier' })).getByRole('button', { name: 'Espace Clients' }));
        await openFolder(user, 'SOTRA', 'EX_2026', '01 Pièces comptables', '01 Achats');
        await user.keyboard('{Control>}v{/Control}');

        expect(await screen.findByText(/On colle dans le même dossier client/)).toBeInTheDocument();
        expect(pasteItems).not.toHaveBeenCalled();
    }, 30000);
});
