import { api } from '@/api/client';

/*
| Droits par périmètre (lot 2.4, décisions P1 à P5) : accès nominatifs d'un compte.
*/

export type GrantType = 'client' | 'department' | 'folder';
export type GrantMode = 'consultation' | 'depot';

export type AccessGrant = {
    id: number;
    user_id: number;
    type: GrantType;
    target_id: number;
    target: string;
    mode: GrantMode;
    mode_label: string;
    ends_on: string | null;
    expired: boolean;
    created_by: string | null;
    created_at: string | null;
};

export type GrantTargets = {
    clients: { id: number; code: string; name: string }[];
    departments: { id: number; code: string; name: string }[];
    folders: { id: number; path: string; level: number }[];
    /** Rubriques restreintes de l'espace interne et leurs sous-dossiers (07/12/2026). */
    internal_folders?: { id: number; path: string; level: number }[];
};

export type GrantPayload = { user_id: number; type: GrantType; target_id: number; mode: GrantMode; ends_on: string | null };

export async function listGrants(userId: number): Promise<AccessGrant[]> {
    const { data } = await api.get<{ data: AccessGrant[] }>('/admin/access-grants', { params: { user_id: userId } });

    return data.data;
}

export async function grantTargets(clientId: number | null): Promise<GrantTargets> {
    const { data } = await api.get<GrantTargets>('/admin/access-grants/targets', { params: { client_id: clientId ?? undefined } });

    return data;
}

export async function createGrant(payload: GrantPayload): Promise<AccessGrant> {
    const { data } = await api.post<{ data: AccessGrant }>('/admin/access-grants', { ...payload, ends_on: payload.ends_on || null });

    return data.data;
}

export async function revokeGrant(id: number): Promise<void> {
    await api.delete(`/admin/access-grants/${id}`);
}
