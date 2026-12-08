import { api } from '@/api/client';
import type { CurrentUser } from '@/api/auth';

/** Mon profil (08/12/2026) : informations, photo, sessions ouvertes et dernières connexions. */

export type ProfileUpdate = {
    phone: string | null;
    job_title: string | null;
};

export type OpenSession = {
    /** Empreinte de la session (jamais l'identifiant réel, qui vaut le cookie). */
    key: string;
    current: boolean;
    device: string;
    ip: string | null;
    last_activity: string;
};

export type LoginEntry = {
    id: number;
    success: boolean;
    ip: string | null;
    device: string;
    at: string | null;
};

type WithMessage<T> = { data: T; message: string };

export async function updateProfile(payload: ProfileUpdate): Promise<WithMessage<CurrentUser>> {
    const { data } = await api.patch<WithMessage<CurrentUser>>('/profile', payload);

    return data;
}

export async function uploadProfilePhoto(file: File): Promise<WithMessage<CurrentUser>> {
    const form = new FormData();
    form.append('photo', file);
    const { data } = await api.post<WithMessage<CurrentUser>>('/profile/photo', form);

    return data;
}

export async function removeProfilePhoto(): Promise<WithMessage<CurrentUser>> {
    const { data } = await api.delete<WithMessage<CurrentUser>>('/profile/photo');

    return data;
}

export async function fetchSessions(): Promise<{ data: OpenSession[]; available: boolean }> {
    const { data } = await api.get<{ data: OpenSession[]; available: boolean }>('/profile/sessions');

    return data;
}

/** Ferme une autre session (key) ou toutes les autres (sans key) ; la session en cours reste ouverte. */
export async function closeSessions(key?: string): Promise<{ closed: number; message: string }> {
    const { data } = await api.post<{ closed: number; message: string }>('/profile/sessions/close', key ? { key } : {});

    return data;
}

export async function fetchLogins(): Promise<LoginEntry[]> {
    const { data } = await api.get<{ data: LoginEntry[] }>('/profile/logins');

    return data.data;
}
