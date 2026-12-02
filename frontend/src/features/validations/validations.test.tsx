import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import type { ExplorerDocument } from '@/api/explorer';
import { listDecisions, listValidations, rejectDocument, submitDocument, takeDocument, validationSummary, type ValidationList } from '@/api/validations';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/validations', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/validations')>()),
    listValidations: vi.fn(),
    validationSummary: vi.fn(),
    listDecisions: vi.fn(),
    submitDocument: vi.fn(),
    takeDocument: vi.fn(),
    approveDocument: vi.fn(),
    rejectDocument: vi.fn(),
}));

const LAZY = { timeout: 10000 };

const MANAGER: CurrentUser = {
    id: 5,
    name: 'Jean-Baptiste Koffi',
    email: 'jb.koffi@exemple.test',
    role: { key: 'resp_dept', label: 'Responsable de Département' },
    permissions: ['documents.validate', 'documents.submit', 'documents.upload', 'documents.download', 'documents.edit'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    must_change_password: false,
    last_login_at: null,
};

const DOC: ExplorerDocument = {
    id: 11,
    name: '2026-10-31_CLI-0042_DECL-TVA_Divers_TVA-octobre.pdf',
    label: 'TVA octobre',
    tiers: null,
    amount: null,
    document_date: '2026-10-31',
    status: 'attente',
    status_label: 'En attente',
    validation: { validator: null, submitted_at: '2026-11-08T09:26:00+00:00', decided_at: null, reject_reason: null, own_deposit: false },
    space: 'client',
    folder_id: 7,
    client: { id: 1, code: 'CLI-0042', name: 'KANGA DISTRIBUTION', departments: ['Comptabilité'] },
    type: { id: 3, code: 'DECL-TVA', name: 'Déclaration de TVA' },
    depositor: 'Yann Gomis',
    deposited_at: '2026-11-08T09:26:00+00:00',
    versions_count: 1,
    file: { extension: 'pdf', mime_type: 'application/pdf', size_bytes: 900000, original_name: 'tva.pdf', scan_status: 'non_analyse', previewable: true },
    can: { download: true, move: true, add_version: true, delete: true, submit: false, validate: true },
};

const list = (data: ExplorerDocument[], mode: 'validator' | 'depositor', counts: ValidationList['meta']['counts']): ValidationList => ({
    data,
    meta: { current_page: 1, last_page: 1, per_page: 25, total: data.length, from: 1, to: data.length, mode, tab: mode === 'validator' ? 'attente' : 'mes', counts },
});

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(MANAGER);
    vi.mocked(listValidations).mockReset().mockResolvedValue(list([DOC], 'validator', { attente: 1, verification: 0, valide: 4, rejete: 1, brouillon: 0 }));
    vi.mocked(validationSummary).mockReset().mockResolvedValue({ count: 2, mode: 'validator' });
    vi.mocked(listDecisions).mockReset().mockResolvedValue([
        { id: 1, action: 'soumission', label: 'Soumission', user: 'Yann Gomis', reason: null, version: 1, created_at: '2026-11-08T09:26:00+00:00' },
    ]);
    vi.mocked(takeDocument).mockReset();
    vi.mocked(rejectDocument).mockReset();
    vi.mocked(submitDocument).mockReset();
});

describe('Validations', () => {
    it('présente la file du valideur, prend en charge puis rejette avec un motif', async () => {
        const user = userEvent.setup();
        vi.mocked(takeDocument).mockResolvedValue({ document: { ...DOC, status: 'verification', status_label: 'En cours de vérification' }, message: 'Document pris en charge : en cours de vérification.' });
        vi.mocked(rejectDocument).mockResolvedValue({ document: { ...DOC, status: 'rejete', status_label: 'Rejeté', can: { ...DOC.can, validate: false } }, message: 'Document rejeté : le déposant pourra le corriger.' });
        renderApp('/validations');

        expect(await screen.findByRole('heading', { level: 1, name: 'Validations' }, LAZY)).toBeInTheDocument();
        expect(await screen.findByRole('tab', { name: /En attente\s*1/ })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('tab', { name: /Validés\s*4/ })).toBeInTheDocument();
        expect(await screen.findByRole('link', { name: /Validations, 2 à traiter/ })).toHaveAttribute('href', '/validations');
        expect(screen.getByText('Comptabilité')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Examiner/ }));
        const dialog = await screen.findByRole('dialog', { name: 'Examen du document' });
        expect(await within(dialog).findByText('Soumission')).toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', { name: 'Prendre en charge' }));
        await waitFor(() => expect(takeDocument).toHaveBeenCalledWith(11));
        expect(await within(dialog).findByText('En cours de vérification')).toBeInTheDocument();
        expect(within(dialog).queryByRole('button', { name: 'Prendre en charge' })).not.toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', { name: 'Rejeter' }));
        const reject = await screen.findByRole('dialog', { name: 'Rejeter le document' });
        const confirm = within(reject).getByRole('button', { name: 'Confirmer le rejet' });
        await user.type(within(reject).getByRole('textbox'), 'Annexes');
        expect(confirm).toBeDisabled();
        await user.type(within(reject).getByRole('textbox'), ' manquantes');
        await user.click(confirm);
        await waitFor(() => expect(rejectDocument).toHaveBeenCalledWith(11, 'Annexes manquantes'));
        expect(await screen.findByText('Document rejeté : le déposant pourra le corriger.')).toBeInTheDocument();
    }, 30000);

    it('suit les dépôts, soumet un brouillon et propose la correction d\'un rejet', async () => {
        const user = userEvent.setup();
        vi.mocked(fetchCurrentUser).mockResolvedValue({ ...MANAGER, role: { key: 'collaborateur', label: 'Collaborateur' }, permissions: ['documents.submit', 'documents.upload', 'documents.edit', 'documents.download'] });
        vi.mocked(validationSummary).mockResolvedValue({ count: 1, mode: 'depositor' });
        const draft = { ...DOC, id: 12, status: 'brouillon', status_label: 'Brouillon', validation: { ...DOC.validation!, own_deposit: true }, can: { ...DOC.can, validate: false, submit: true } };
        const rejected = { ...DOC, id: 13, status: 'rejete', status_label: 'Rejeté', validation: { ...DOC.validation!, own_deposit: true, reject_reason: 'Annexes manquantes', validator: 'Jean-Baptiste Koffi' }, can: { ...DOC.can, validate: false } };
        vi.mocked(listValidations).mockResolvedValue(list([draft, rejected], 'depositor', { mes: 0, attente: 0, verification: 0, valide: 0, rejete: 1, brouillon: 1 }));
        vi.mocked(submitDocument).mockResolvedValue({ document: { ...draft, status: 'attente', status_label: 'En attente', can: { ...draft.can, submit: false } }, message: 'Document soumis à validation.' });
        renderApp('/validations');

        expect(await screen.findByRole('heading', { level: 1, name: 'Mes dépôts et validations' }, LAZY)).toBeInTheDocument();
        const [first, second] = await screen.findAllByRole('button', { name: /Détails/ });

        await user.click(first!);
        let dialog = await screen.findByRole('dialog', { name: 'Examen du document' });
        await user.click(within(dialog).getByRole('button', { name: 'Soumettre à validation' }));
        await waitFor(() => expect(submitDocument).toHaveBeenCalledWith(12));
        expect(await screen.findByText('Document soumis à validation.')).toBeInTheDocument();
        await user.click(within(dialog).getByRole('button', { name: 'Fermer' }));

        await user.click(second!);
        dialog = await screen.findByRole('dialog', { name: 'Examen du document' });
        expect(within(dialog).getByText('Annexes manquantes')).toBeInTheDocument();
        expect(within(dialog).queryByRole('button', { name: 'Approuver' })).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole('button', { name: 'Corriger et soumettre' }));
        expect(await screen.findByRole('dialog', { name: 'Nouvelle version v2' })).toBeInTheDocument();
    }, 30000);
});
