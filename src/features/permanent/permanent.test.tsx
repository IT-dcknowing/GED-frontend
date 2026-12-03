import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { fetchTree, listDocuments, listDocumentTypes, listExplorerClients, type ExplorerFolder } from '@/api/explorer';
import { listPermanentFolders } from '@/api/permanent';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/permanent', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/permanent')>()),
    listPermanentFolders: vi.fn(),
}));

vi.mock('@/api/explorer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/explorer')>()),
    listExplorerClients: vi.fn(),
    fetchTree: vi.fn(),
    listDocumentTypes: vi.fn(),
    listDocuments: vi.fn(),
}));

const LAZY = { timeout: 10000 };

const GED: CurrentUser = {
    id: 4,
    name: 'Awa Koné',
    email: 'a.kone@exemple.test',
    role: { key: 'resp_ged', label: 'Responsable GED', scope: 'cabinet' },
    permissions: ['documents.upload', 'documents.download'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const can = { add_folder: true, rename: false, move: false, delete: false };
const f = (id: number, parent: number | null, name: string, extra: Partial<ExplorerFolder> = {}): ExplorerFolder => ({
    id, parent_id: parent, name, code: null, kind: 'category', model_key: null, level: 1, restricted: false, read_only: false,
    custom: false, documents_count: 0, accepts_documents: true, can, ...extra,
});

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(GED);
    vi.mocked(listPermanentFolders).mockReset().mockResolvedValue({
        data: [
            {
                client: { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION', is_active: true },
                folder_id: 3,
                rubrics: [
                    { id: 4, code: '01', name: 'Juridique', documents: 2 },
                    { id: 5, code: '02', name: 'Fiscal', documents: 0 },
                ],
                documents: 2,
                last_update: '2026-11-20T10:00:00+00:00',
            },
        ],
        meta: { current_page: 1, last_page: 1, per_page: 25, total: 1, from: 1, to: 1 },
    });
    vi.mocked(listExplorerClients).mockReset().mockResolvedValue({
        clients: [
            { id: 9, code: 'CLI-0001', name: 'AUTRE CLIENT', inbox_count: 0, exercises: [2026] },
            { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION', inbox_count: 0, exercises: [2026] },
        ],
        cabinet: true,
    });
    vi.mocked(fetchTree).mockReset().mockResolvedValue({
        folders: [
            f(1, null, 'CLI-0042 KANGA DISTRIBUTION', { kind: 'client', level: 0, accepts_documents: false }),
            f(3, 1, '00_PERMANENT', { kind: 'permanent', model_key: 'perm', accepts_documents: false }),
            f(4, 3, 'Juridique', { code: '01', model_key: 'perm/jur', level: 2, documents_count: 2 }),
        ],
        meta: { max_level: 4, can_upload: true, can_manage_folders: true },
    });
    vi.mocked(listDocumentTypes).mockReset().mockResolvedValue([]);
    vi.mocked(listDocuments).mockReset().mockResolvedValue([]);
});

describe('Dossiers permanents', () => {
    it('liste les clients avec leurs rubriques et ouvre le dossier dans l\'explorateur', async () => {
        const user = userEvent.setup();
        renderApp('/dossiers-permanents');

        expect(await screen.findByRole('heading', { level: 1, name: 'Dossiers permanents' }, LAZY)).toBeInTheDocument();
        const table = await screen.findByRole('table');
        expect(within(table).getByText('KANGA DISTRIBUTION')).toBeInTheDocument();
        expect(within(table).getByText('01 Juridique')).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Dossiers permanents' })[0]).toHaveAttribute('href', '/dossiers-permanents');

        await user.click(screen.getByLabelText('Inclure les clients inactifs'));
        await waitFor(() => expect(listPermanentFolders).toHaveBeenLastCalledWith({ search: '', inactive: true, page: 1 }));

        await user.click(within(table).getByRole('link', { name: /Ouvrir/ }));
        // L'explorateur s'ouvre sur le client demandé (et non le premier de la liste) et sur 00_PERMANENT.
        expect(await screen.findByRole('heading', { level: 1, name: 'Explorateur documentaire' }, LAZY)).toBeInTheDocument();
        await waitFor(() => expect(fetchTree).toHaveBeenCalledWith('client', 1));
        expect(await screen.findByRole('heading', { level: 2, name: '00_PERMANENT' })).toBeInTheDocument();
    }, 30000);

    it('est refusé aux profils nominatifs', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...GED, role: { key: 'stagiaire', label: 'Stagiaire', scope: 'nominatif' } });
        renderApp('/dossiers-permanents');

        expect(await screen.findByRole('heading', { level: 1, name: 'Accès refusé' }, LAZY)).toBeInTheDocument();
        expect(listPermanentFolders).not.toHaveBeenCalled();
    }, 20000);
});
