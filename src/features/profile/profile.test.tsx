import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentUser, type CurrentUser } from '@/api/auth';
import { closeSessions, fetchLogins, fetchSessions, updateProfile, uploadProfilePhoto } from '@/api/profile';
import { renderApp } from '@/test/renderWithRouter';

vi.mock('@/api/auth', () => ({
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
}));

vi.mock('@/api/profile', () => ({
    updateProfile: vi.fn(),
    uploadProfilePhoto: vi.fn(),
    removeProfilePhoto: vi.fn(),
    fetchSessions: vi.fn(),
    closeSessions: vi.fn(),
    fetchLogins: vi.fn(),
}));

const LAZY = { timeout: 10000 };

const USER: CurrentUser = {
    id: 9,
    name: 'Evelyne Assem',
    email: 'e.assem@exemple.test',
    role: { key: 'stagiaire', label: 'Stagiaire', scope: 'nominatif' },
    permissions: [],
    department: { id: 2, code: 'CPT', name: 'Comptabilité' },
    company: { id: 1, code: 'DCK', name: 'DC-KNOWING' },
    photo_url: null,
    phone: null,
    job_title: null,
    created_at: '2026-11-02T09:00:00+00:00',
    must_change_password: false,
    last_login_at: '2026-12-08T08:30:00+00:00',
};

beforeEach(() => {
    vi.mocked(fetchCurrentUser).mockReset().mockResolvedValue(USER);
    vi.mocked(fetchSessions).mockReset().mockResolvedValue({
        available: true,
        data: [
            { key: 'a'.repeat(64), current: true, device: 'Chrome sur Windows', ip: '10.0.0.5', last_activity: '2026-12-08T10:00:00+00:00' },
            { key: 'b'.repeat(64), current: false, device: 'Safari sur iPhone', ip: '10.0.0.9', last_activity: '2026-12-07T18:00:00+00:00' },
        ],
    });
    vi.mocked(fetchLogins).mockReset().mockResolvedValue([
        { id: 2, success: true, ip: '10.0.0.5', device: 'Chrome sur Windows', at: '2026-12-08T08:30:00+00:00' },
        { id: 1, success: false, ip: '10.0.0.7', device: 'Firefox sur Linux', at: '2026-12-08T08:29:00+00:00' },
    ]);
    vi.mocked(closeSessions).mockReset().mockResolvedValue({ closed: 1, message: 'Session fermée.' });
    vi.mocked(updateProfile).mockReset();
    vi.mocked(uploadProfilePhoto).mockReset();
});

describe('Mon profil (08/12/2026)', () => {
    it('remplace « Modifier mon mot de passe » dans le menu et réunit identité, informations et sécurité', async () => {
        const user = userEvent.setup();
        renderApp('/');

        await user.click(await screen.findByRole('button', { name: `Menu du profil de ${USER.name}` }, LAZY));
        expect(screen.queryByRole('menuitem', { name: /Modifier mon mot de passe/ })).not.toBeInTheDocument();
        await user.click(screen.getByRole('menuitem', { name: 'Mon profil' }));

        expect(await screen.findByRole('heading', { level: 1, name: 'Mon profil' }, LAZY)).toBeInTheDocument();
        expect(screen.getByText('Comptabilité')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Mes informations' })).toBeInTheDocument();
        expect(screen.getByLabelText('Mot de passe actuel')).toBeInTheDocument();
        expect(await screen.findByText('Safari sur iPhone')).toBeInTheDocument();
        expect(screen.getByLabelText('Échouée')).toBeInTheDocument();
    }, 30000);

    it('enregistre le téléphone et la fonction, puis met l\'en-tête à jour', async () => {
        const user = userEvent.setup();
        vi.mocked(updateProfile).mockResolvedValue({ data: { ...USER, phone: '+225 07 08 09 10 11', job_title: 'Assistante comptable' }, message: 'Profil enregistré.' });
        renderApp('/profil');

        const save = await screen.findByRole('button', { name: 'Enregistrer' }, LAZY);
        expect(save).toBeDisabled();
        await user.type(screen.getByLabelText('Téléphone'), '+225 07 08 09 10 11');
        await user.type(screen.getByLabelText('Fonction'), 'Assistante comptable');
        await user.click(save);

        await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ phone: '+225 07 08 09 10 11', job_title: 'Assistante comptable' }));
        expect(await screen.findByText('Profil enregistré.')).toBeInTheDocument();
    }, 30000);

    it('refuse une photo trop lourde sans appel au serveur, et ferme une autre session', async () => {
        const user = userEvent.setup({ applyAccept: false });
        renderApp('/profil');

        const input = await screen.findByLabelText('Choisir une photo de profil', undefined, LAZY);
        const heavy = new File([new Uint8Array(3 * 1024 * 1024)], 'grande.jpg', { type: 'image/jpeg' });
        await user.upload(input, heavy);
        expect(await screen.findByText('La photo dépasse 2 Mo.')).toBeInTheDocument();
        expect(uploadProfilePhoto).not.toHaveBeenCalled();

        const row = (await screen.findByText('Safari sur iPhone')).closest('li') as HTMLElement;
        await user.click(within(row).getByRole('button', { name: 'Fermer la session Safari sur iPhone' }));
        await waitFor(() => expect(closeSessions).toHaveBeenCalledWith('b'.repeat(64)));
    }, 30000);
});
