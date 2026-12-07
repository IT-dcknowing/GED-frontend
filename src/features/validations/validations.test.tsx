import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import type { ExplorerDocument } from '@/api/explorer';
import {
    approveDocument,
    listDecisions,
    listValidations,
    rejectDocument,
    requestCorrection,
    submitDocument,
    takeDocument,
    validationSummary,
    type ValidationList,
} from '@/api/validations';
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
    requestCorrection: vi.fn(),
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
    vi.mocked(approveDocument).mockReset();
    vi.mocked(requestCorrection).mockReset();
});

describe('Validations', () => {
    it('affiche l’étape du circuit, approuve une étape et demande une correction motivée', async () => {
        const user = userEvent.setup();
        const staged: ExplorerDocument = {
            ...DOC,
            validation: { ...DOC.validation!, step: 1, steps: ['Contrôle du département', 'Visa de la Direction'], step_label: 'Contrôle du département', step_fallback: false },
        };
        vi.mocked(listValidations).mockResolvedValue(list([staged], 'validator', { attente: 1, verification: 0, valide: 0, correction: 0, rejete: 0, brouillon: 0 }));
        vi.mocked(listDecisions).mockResolvedValue([
            { id: 2, action: 'etape_validee', label: 'Étape validée', step: 1, step_label: 'Contrôle du département', user: 'Jean-Baptiste Koffi', reason: null, version: 1, created_at: '2026-11-08T10:00:00+00:00' },
            { id: 1, action: 'soumission', label: 'Soumission', step: null, step_label: null, user: 'Yann Gomis', reason: null, version: 1, created_at: '2026-11-08T09:26:00+00:00' },
        ]);
        const second = { ...staged, validation: { ...staged.validation!, step: 2, step_label: 'Visa de la Direction' } };
        vi.mocked(approveDocument).mockResolvedValue({ document: second, message: 'Document validé.' });
        vi.mocked(requestCorrection).mockResolvedValue({
            document: { ...second, status: 'correction', status_label: 'À corriger', validation: { ...second.validation!, reject_reason: 'Montant de TVA à reprendre.' }, can: { ...DOC.can, validate: false } },
            message: 'Correction demandée : le document revient au déposant.',
        });
        renderApp('/validations');

        expect(await screen.findByText('Étape 1/2 · Contrôle du département', {}, LAZY)).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /À corriger\s*0/ })).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Examiner/ }));
        const dialog = await screen.findByRole('dialog', { name: 'Examen du document' });
        const circuit = within(dialog).getByRole('list', { name: 'Étapes du circuit' });
        expect(within(circuit).getByText('Contrôle du département').closest('li')).toHaveAttribute('aria-current', 'step');
        expect(await within(dialog).findByText('Étape 1 · Contrôle du département')).toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', { name: 'Approuver cette étape' }));
        await waitFor(() => expect(approveDocument).toHaveBeenCalledWith(11));
        expect(await within(dialog).findByRole('button', { name: 'Approuver' })).toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', { name: 'Demander une correction' }));
        const ask = await screen.findByRole('dialog', { name: 'Demander une correction' });
        await user.type(within(ask).getByRole('textbox'), 'Montant de TVA à reprendre.');
        await user.click(within(ask).getByRole('button', { name: 'Demander la correction' }));
        await waitFor(() => expect(requestCorrection).toHaveBeenCalledWith(11, 'Montant de TVA à reprendre.'));
        expect(await screen.findByText('Correction demandée : le document revient au déposant.')).toBeInTheDocument();
    }, 30000);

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

    it("signale à l'administrateur les documents que personne ne peut valider", async () => {
        const blocked = list([], 'validator', { attente: 0, verification: 0, valide: 0, rejete: 0, brouillon: 0 });
        blocked.meta.blocked = {
            count: 2,
            documents: [{ id: 49, label: 'gestion_eglise', name: 'gestion_eglise.pdf', depositor: 'Constant Keyman', submitted_at: '2026-12-07T09:00:00+00:00' }],
        };
        vi.mocked(listValidations).mockResolvedValue(blocked);
        renderApp('/validations');

        const notice = await screen.findByRole('region', { name: 'Documents sans valideur' }, LAZY);
        expect(notice).toHaveTextContent('2 documents en attente que personne ne peut valider.');
        expect(notice).toHaveTextContent('gestion_eglise · déposé par Constant Keyman le 07/12/2026');
        expect(notice).toHaveTextContent('Et 1 autre dans un espace qui ne vous est pas ouvert.');
        expect(within(notice).getByRole('link', { name: 'Gérer les utilisateurs' })).toHaveAttribute('href', '/administration/utilisateurs');
    }, 30000);
});
