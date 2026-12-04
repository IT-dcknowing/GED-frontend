import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import {
    closeExercise,
    createExercise,
    listExercises,
    reopenExercise,
    type Exercise,
    type ExerciseListResponse,
} from '@/api/exercises';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

// Les appels réseau sont simulés ; canCreateExercises reste réel.
vi.mock('@/api/exercises', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/exercises')>()),
    listExercises: vi.fn(),
    createExercise: vi.fn(),
    closeExercise: vi.fn(),
    reopenExercise: vi.fn(),
}));

const PATH = '/exercices';
const LAZY = { timeout: 10000 };

const GED_MANAGER: CurrentUser = {
    id: 3,
    name: 'Responsable GED',
    email: 'ged@exemple.test',
    role: { key: 'resp_ged', label: 'Responsable GED' },
    permissions: ['clients.manage', 'exercises.create', 'exercises.close'],
    department: null,
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING', type: 'cabinet' },
    must_change_password: false,
    last_login_at: null,
};

const COLLABORATOR: CurrentUser = {
    ...GED_MANAGER,
    id: 5,
    name: 'Collaborateur Test',
    role: { key: 'collaborateur', label: 'Collaborateur' },
    permissions: ['documents.upload'],
    department: { id: 1, code: 'DEP-01', name: 'Comptabilité' },
};

const INTERN: CurrentUser = { ...COLLABORATOR, id: 8, role: { key: 'stagiaire', label: 'Stagiaire' }, permissions: [] };

const IVOIRE = { id: 1, code: 'CLI-0001', name: 'IVOIRE DISTRIBUTION' };
const BATIR = { id: 2, code: 'CLI-0002', name: 'BÂTIR PLUS IMMOBILIER' };

const CURRENT: Exercise = {
    id: 1,
    client_id: 1,
    client: IVOIRE,
    annee: 2026,
    statut: 'actif',
    statut_label: 'Actif',
    opened_on: '2026-01-15',
    date_cloture: null,
    cloture_par: null,
    reopened_at: null,
    reopened_by: null,
    reopen_reason: null,
    folder: { id: 20, path: '01_CLIENTS/CLI-0001_IVOIRE-DISTRIBUTION/B_EXERCICES/2026', is_read_only: false },
    created_by: null,
    created_at: '2026-01-15T09:00:00+00:00',
    documents_count: null,
    archive: null,
    can: { close: false, reopen: false },
};

const PREVIOUS: Exercise = { ...CURRENT, id: 2, annee: 2025, opened_on: '2025-01-02', can: { close: true, reopen: false } };

const CLOSED: Exercise = {
    ...CURRENT,
    id: 3,
    client_id: 2,
    client: BATIR,
    annee: 2025,
    statut: 'cloture',
    statut_label: 'Clôturé',
    date_cloture: '2026-04-02',
    cloture_par: { id: 3, name: 'Responsable GED' },
    can: { close: false, reopen: true },
};

function listResponse(data: Exercise[], creatable = [IVOIRE, BATIR]): ExerciseListResponse {
    return {
        data,
        meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: data.length,
            from: data.length > 0 ? 1 : null,
            to: data.length > 0 ? data.length : null,
        },
        years: [2026, 2025],
        creatable_clients: creatable,
    };
}

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(GED_MANAGER);
    vi.mocked(listExercises).mockReset().mockResolvedValue(listResponse([CURRENT, PREVIOUS, CLOSED]));
    vi.mocked(createExercise).mockReset();
    vi.mocked(closeExercise).mockReset();
    vi.mocked(reopenExercise).mockReset();
});

describe('consultation des exercices', () => {
    it('affiche le tableau de la maquette et masque les actions au collaborateur', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue(COLLABORATOR);
        vi.mocked(listExercises).mockResolvedValue(
            listResponse([{ ...CURRENT }, { ...PREVIOUS, can: { close: false, reopen: false } }], []),
        );
        renderApp(PATH);

        expect(await screen.findByRole('heading', { level: 1, name: 'Exercices annuels' }, LAZY)).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Exercices annuels' })[0]).toHaveAttribute('href', PATH);

        const table = await screen.findByRole('table');
        for (const header of ['Code', 'Client', 'Exercice', 'Statut', 'Documents', 'Clôture', 'Archivage', 'Actions']) {
            expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument();
        }
        expect(within(table).getAllByText('Actif')).toHaveLength(2);
        expect(within(table).getByText('Ouvert le 15/01/2026')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Créer un exercice' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^Clôturer/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^Rouvrir/ })).not.toBeInTheDocument();
    }, 15000);

    it('explique à un profil sans périmètre que l’accès viendra plus tard', async () => {
        vi.mocked(fetchCurrentUser).mockResolvedValue(INTERN);
        vi.mocked(listExercises).mockResolvedValue(listResponse([], []));
        renderApp(PATH);

        expect(
            await screen.findByText(
                'Votre profil ne donne pas encore accès aux dossiers clients. Les autorisations seront gérées dans un prochain lot.',
                undefined,
                LAZY,
            ),
        ).toBeInTheDocument();
    }, 15000);

    it('transmet les filtres de statut et d’année au serveur', async () => {
        renderApp(PATH);

        await userEvent.selectOptions(await screen.findByLabelText('Filtrer par statut', undefined, LAZY), 'cloture');
        await waitFor(() => expect(listExercises).toHaveBeenLastCalledWith(expect.objectContaining({ statut: 'cloture', page: 1 })));

        await userEvent.selectOptions(screen.getByLabelText('Filtrer par année'), '2025');
        await waitFor(() => expect(listExercises).toHaveBeenLastCalledWith(expect.objectContaining({ statut: 'cloture', annee: '2025' })));
    }, 15000);
});

describe('création, clôture et réouverture', () => {
    it('crée un exercice passé pour un client du périmètre', async () => {
        vi.mocked(createExercise).mockResolvedValue({ ...PREVIOUS, id: 9, client: BATIR, client_id: 2, annee: 2024 });
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Créer un exercice' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Créer un exercice annuel' });
        expect(within(dialog).getByText(/1_Pieces · 2_Comptabilite/)).toBeInTheDocument();

        await userEvent.selectOptions(within(dialog).getByLabelText('Client *'), 'CLI-0002 · BÂTIR PLUS IMMOBILIER');
        const year = within(dialog).getByLabelText('Année d’exercice *');
        await userEvent.clear(year);
        await userEvent.type(year, '2024');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Créer l’exercice' }));

        await waitFor(() => expect(createExercise).toHaveBeenCalledWith(2, 2024));
        expect(await screen.findByText('Exercice créé')).toBeInTheDocument();
    }, 15000);

    it('refuse une année future sans appeler le serveur', async () => {
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Créer un exercice' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Créer un exercice annuel' });
        await userEvent.selectOptions(within(dialog).getByLabelText('Client *'), 'CLI-0001 · IVOIRE DISTRIBUTION');
        const year = within(dialog).getByLabelText('Année d’exercice *');
        await userEvent.clear(year);
        await userEvent.type(year, String(new Date().getFullYear() + 1));
        await userEvent.click(within(dialog).getByRole('button', { name: 'Créer l’exercice' }));

        expect(
            await within(dialog).findByText('Un exercice futur ne se crée pas à la main : il s’ouvre automatiquement le 1er janvier.'),
        ).toBeInTheDocument();
        expect(createExercise).not.toHaveBeenCalled();
    }, 15000);

    it('clôture un exercice après confirmation', async () => {
        vi.mocked(closeExercise).mockResolvedValue({ ...PREVIOUS, statut: 'cloture', statut_label: 'Clôturé', date_cloture: '2026-11-27' });
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Clôturer l’exercice 2025 de IVOIRE DISTRIBUTION' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Clôturer l’exercice' });
        expect(within(dialog).getByText(/passeront en lecture seule/)).toBeInTheDocument();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Clôturer' }));

        await waitFor(() => expect(closeExercise).toHaveBeenCalledWith(2));
        expect(await screen.findByText('Exercice clôturé')).toBeInTheDocument();
    }, 15000);

    it('exige un motif pour rouvrir un exercice clôturé', async () => {
        vi.mocked(reopenExercise).mockResolvedValue({ ...CLOSED, statut: 'actif', statut_label: 'Actif' });
        renderApp(PATH);

        await userEvent.click(await screen.findByRole('button', { name: 'Rouvrir l’exercice 2025 de BÂTIR PLUS IMMOBILIER' }, LAZY));
        const dialog = await screen.findByRole('dialog', { name: 'Rouvrir l’exercice' });

        await userEvent.click(within(dialog).getByRole('button', { name: 'Rouvrir l’exercice' }));
        expect(await within(dialog).findByText('Le motif doit contenir au moins 10 caractères.')).toBeInTheDocument();
        expect(reopenExercise).not.toHaveBeenCalled();

        await userEvent.type(within(dialog).getByLabelText('Motif de la réouverture *'), 'Écriture de régularisation demandée par le CGA');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Rouvrir l’exercice' }));

        await waitFor(() => expect(reopenExercise).toHaveBeenCalledWith(3, 'Écriture de régularisation demandée par le CGA'));
        expect(await screen.findByText('Exercice rouvert')).toBeInTheDocument();
    }, 15000);
});
