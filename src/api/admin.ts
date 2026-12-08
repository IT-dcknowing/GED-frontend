import { api } from '@/api/client';

/*
| Appels aux routes d'administration des comptes déjà existantes (/api/v1/admin/...).
| Aucune règle métier ici : le serveur décide (permissions, protections G1, G2 et A1).
*/

export type Ref = { id: number; name: string };

export type AdminUser = {
    id: number;
    name: string;
    email: string;
    role: { key: string; label: string } | null;
    department: { id: number; code: string; name: string } | null;
    company?: { id: number; code: string | null; name: string } | null;
    is_active: boolean;
    /** Étape B : compte Super Administrateur principal, protégé. */
    is_primary?: boolean;
    /** Étape D : habilitations supplémentaires. */
    extra_permissions?: string[];
    must_change_password: boolean;
    locked_until: string | null;
    last_login_at: string | null;
    password_changed_at: string | null;
    /** Invitation (08/12/2026) : état de l'e-mail des identifiants ; null pour un compte plus ancien. */
    invitation?: Invitation | null;
    created_at: string | null;
    created_by: Ref | null;
};

export type InvitationStatus = 'en_attente' | 'envoyee' | 'echec' | 'expiree' | 'acceptee';

export type Invitation = {
    status: InvitationStatus;
    label: string;
    /** Dernier envoi réussi. */
    sent_at: string | null;
    /** Fin de validité du mot de passe temporaire. */
    expires_at: string | null;
    /** Cause d'un échec d'envoi, lisible (jamais le détail technique). */
    error: string | null;
};

export type Paginated<T> = {
    data: T[];
    meta: { current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null };
};

export type PermissionInfo = { key: string; label: string; module?: string; platform_only?: boolean };

export type RoleScope = 'cabinet' | 'departement' | 'nominatif';

export type RoleInfo = {
    id?: number;
    key: string;
    label: string;
    description: string;
    users_count: number;
    permissions: PermissionInfo[];
    /** Étape D : groupe système (code figé), portée, droits verrouillés. */
    is_system?: boolean;
    scope?: RoleScope;
    locked?: boolean;
    /** Droits adaptés par l'organisation du compte (02/12/2026) ; faux : catalogue commun. */
    customized?: boolean;
};

export type RolesCatalog = {
    roles: RoleInfo[];
    permissions: PermissionInfo[];
    modules?: string[];
    scopes?: { key: RoleScope; label: string }[];
    /** Le compte peut créer et modifier les groupes (Super Administrateur). */
    canManage?: boolean;
    /** Le compte adapte les droits des groupes pour son organisation (Administrateur, 02/12/2026). */
    canCustomize?: boolean;
};

export type DepartmentRef = { id: number; code: string; name: string };

export type UserFilters = { search?: string; role?: string; status?: '' | 'active' | 'inactive'; company_id?: string; page?: number };

/** company_id : choisie par le Super Administrateur à la création (étape A) ; absente sinon. */
export type UserPayload = { name: string; email: string; role: string; department_id: number | null; company_id?: number };

export async function listUsers(filters: UserFilters): Promise<Paginated<AdminUser>> {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '' && value !== undefined));
    const { data } = await api.get<Paginated<AdminUser>>('/admin/users', { params });

    return data;
}

export async function getUser(id: number): Promise<AdminUser> {
    const { data } = await api.get<{ data: AdminUser }>(`/admin/users/${id}`);

    return data.data;
}

/**
 * Identifiants (08/12/2026) : le mot de passe n'est jamais renvoyé à l'administrateur. Il est envoyé
 * par e-mail au titulaire du compte, avec son adresse de connexion ; seul le résultat de l'envoi revient.
 */
export type CredentialsOutcome = {
    /** null : envoi en cours, fait juste après la réponse (08/12/2026) ; l'état s'affiche sur le compte. */
    credentialsSent: boolean | null;
    message: string;
};

type CredentialsBody = { credentials_sent: boolean | null; message: string };

const outcome = (body: CredentialsBody): CredentialsOutcome => ({ credentialsSent: body.credentials_sent, message: body.message });

export async function createUser(payload: UserPayload): Promise<{ user: AdminUser } & CredentialsOutcome> {
    const { data } = await api.post<{ data: AdminUser } & CredentialsBody>('/admin/users', payload);

    return { user: data.data, ...outcome(data) };
}

export async function updateUser(id: number, payload: Partial<UserPayload>): Promise<AdminUser> {
    const { data } = await api.patch<{ data: AdminUser }>(`/admin/users/${id}`, payload);

    return data.data;
}

export async function setUserActive(id: number, active: boolean): Promise<AdminUser> {
    const { data } = await api.post<{ data: AdminUser }>(`/admin/users/${id}/${active ? 'activate' : 'deactivate'}`);

    return data.data;
}

/** Nouveau mot de passe temporaire généré et envoyé par e-mail au titulaire (« Renvoyer l’invitation »). */
export async function resetUserPassword(id: number): Promise<CredentialsOutcome> {
    const { data } = await api.post<CredentialsBody>(`/admin/users/${id}/reset-password`);

    return outcome(data);
}

export async function unlockUser(id: number): Promise<string> {
    const { data } = await api.post<{ message: string }>(`/admin/users/${id}/unlock`);

    return data.message;
}

export async function listRoles(): Promise<RolesCatalog> {
    const { data } = await api.get<{
        data: RoleInfo[];
        meta: { permissions: PermissionInfo[]; modules?: string[]; scopes?: { key: RoleScope; label: string }[]; can_manage?: boolean; can_customize?: boolean };
    }>('/admin/roles');

    return {
        roles: data.data,
        permissions: data.meta.permissions,
        modules: data.meta.modules,
        scopes: data.meta.scopes,
        canManage: data.meta.can_manage ?? false,
        canCustomize: data.meta.can_customize ?? false,
    };
}

export async function listDepartments(): Promise<DepartmentRef[]> {
    const { data } = await api.get<{ data: DepartmentRef[] }>('/admin/departments');

    return data.data;
}

/** Étape B : le compte principal transmet son statut, après confirmation de son mot de passe. */
export async function transferPrimary(id: number, currentPassword: string): Promise<AdminUser> {
    const { data } = await api.post<{ data: AdminUser }>(`/admin/users/${id}/transfer-primary`, { current_password: currentPassword });

    return data.data;
}

/* Étape D : groupes d'utilisateurs, habilitations supplémentaires et règles de connexion. */

export type RolePayload = { key?: string; label: string; description: string | null; scope: RoleScope; permissions: string[] };

export type RoleMember = { id: number; name: string; email: string; is_active: boolean; department: string | null; company: string | null };

export type LoginRule = { key: string; label: string; value: string };

export async function createRole(payload: RolePayload): Promise<RoleInfo> {
    const { data } = await api.post<{ data: RoleInfo }>('/admin/roles', payload);

    return data.data;
}

export async function updateRole(id: number, payload: Partial<RolePayload>): Promise<RoleInfo> {
    const { data } = await api.patch<{ data: RoleInfo }>(`/admin/roles/${id}`, payload);

    return data.data;
}

/** Suppression d'un groupe créé sur la plateforme (jamais un rôle système) ; ses membres rejoignent `replacement`. */
export async function deleteRole(id: number, replacement?: string): Promise<string> {
    const { data } = await api.delete<{ message: string }>(`/admin/roles/${id}`, { data: replacement ? { replacement } : {} });

    return data.message;
}

/** Droits d'un groupe adaptés pour l'organisation du compte (02/12/2026). */
export async function customizeRole(id: number, permissions: string[]): Promise<RoleInfo> {
    const { data } = await api.put<{ data: RoleInfo }>(`/admin/roles/${id}/organisation`, { permissions });

    return data.data;
}

/** Le groupe reprend, dans l'organisation du compte, les droits du catalogue commun. */
export async function resetRoleCustomization(id: number): Promise<RoleInfo> {
    const { data } = await api.delete<{ data: RoleInfo }>(`/admin/roles/${id}/organisation`);

    return data.data;
}

export async function listRoleMembers(id: number): Promise<RoleMember[]> {
    const { data } = await api.get<{ data: RoleMember[] }>(`/admin/roles/${id}/members`);

    return data.data;
}

export async function updateUserPermissions(id: number, permissions: string[]): Promise<string[]> {
    const { data } = await api.put<{ data: { extra_permissions: string[] } }>(`/admin/users/${id}/permissions`, { permissions });

    return data.data.extra_permissions;
}

export async function listLoginRules(): Promise<LoginRule[]> {
    const { data } = await api.get<{ data: LoginRule[] }>('/admin/login-rules');

    return data.data;
}
