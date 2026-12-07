import { api } from '@/api/client';
import type { AdminUser, CredentialsOutcome } from '@/api/admin';
import type { CurrentUser, OrganizationType } from '@/api/auth';
import type { ClientMeta } from '@/api/clients';

/*
| Compagnies (étape A), routes /api/v1/companies, réservées au Super Administrateur de la plateforme.
*/

export type CompanyAdministrator = { id: number; name: string; email: string; is_active: boolean };

/** Types d'organisation (02/12/2026) : choisi à la création, définitif. */
export const ORGANIZATION_TYPES: { value: OrganizationType; label: string; description: string }[] = [
    {
        value: 'cabinet',
        label: 'Cabinet',
        description: 'Cabinet comptable ou d\'expertise : clients, dossiers permanents, exercices annuels et archives.',
    },
    {
        value: 'entreprise',
        label: 'Entreprise',
        description: 'Entreprise : documents internes classés par service (finances, RH, juridique, achats, contrats).',
    },
];

export type Company = {
    id: number;
    code: string;
    name: string;
    type?: OrganizationType;
    type_label?: string;
    /** Fiche d'identité (02/12/2026). */
    short_name?: string | null;
    legal_form?: string | null;
    signatory_name?: string | null;
    signatory_title?: string | null;
    stamp_url?: string | null;
    rccm: string | null;
    dfe: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    is_active: boolean;
    logo_url?: string | null;
    users_count?: number;
    /** Quota de stockage en Go (étape 2, B4) ; null : illimité. */
    storage_quota_gb?: number | null;
    /** Espace utilisé : taille réelle des fichiers, toutes versions comprises. */
    storage_used_bytes?: number;
    administrators?: CompanyAdministrator[];
    created_at: string | null;
    created_by?: { id: number; name: string } | null;
};

export type CompanyListResponse = { data: Company[]; meta: ClientMeta };

export type CompanyFilters = { search?: string; status?: '' | 'active' | 'inactive'; page?: number };

export type CompanyPayload = {
    code?: string;
    /** Obligatoire à la création, refusé ensuite. */
    type?: OrganizationType;
    name: string;
    short_name: string | null;
    legal_form: string | null;
    rccm: string | null;
    dfe: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    signatory_name: string | null;
    signatory_title: string | null;
    storage_quota_gb?: number | null;
};

/** Fiche d'identité de « mon organisation » (02/12/2026), tenue par son Administrateur. */
export type CompanyIdentity = {
    code: string;
    type: OrganizationType;
    type_label: string;
    name: string;
    short_name: string | null;
    legal_form: string | null;
    rccm: string | null;
    dfe: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    signatory_name: string | null;
    signatory_title: string | null;
    logo_url: string | null;
    stamp_url: string | null;
};

export type CompanyIdentityPayload = Omit<CompanyPayload, 'code' | 'type' | 'storage_quota_gb'>;

export async function fetchOwnIdentity(): Promise<CompanyIdentity> {
    const { data } = await api.get<{ data: CompanyIdentity }>('/company/identity');

    return data.data;
}

export async function updateOwnIdentity(payload: CompanyIdentityPayload): Promise<CompanyIdentity> {
    const { data } = await api.patch<{ data: CompanyIdentity }>('/company/identity', payload);

    return data.data;
}

/* Cachet (fiche d'identité) : PNG, JPG ou WebP, 2 Mo au plus ; servi aux seuls administrateurs. */

function stampForm(file: File): FormData {
    const form = new FormData();
    form.append('stamp', file);

    return form;
}

export async function uploadOwnStamp(file: File): Promise<string | null> {
    const { data } = await api.post<{ data: { stamp_url: string | null } }>('/company/stamp', stampForm(file));

    return data.data.stamp_url;
}

export async function removeOwnStamp(): Promise<void> {
    await api.delete('/company/stamp');
}

export async function uploadCompanyStamp(companyId: number, file: File): Promise<string | null> {
    const { data } = await api.post<{ data: { stamp_url: string | null } }>(`/companies/${companyId}/stamp`, stampForm(file));

    return data.data.stamp_url;
}

export async function removeCompanyStamp(companyId: number): Promise<void> {
    await api.delete(`/companies/${companyId}/stamp`);
}

/** Règle d'affichage : le serveur applique la même permission (companies.manage). */
export function canManageCompanies(user: CurrentUser | null | undefined): boolean {
    return user?.permissions.includes('companies.manage') ?? false;
}

/** Compte de la plateforme : sans compagnie (Super Administrateur). */
export function isPlatformAccount(user: CurrentUser | null | undefined): boolean {
    return user !== null && user !== undefined && (user.company ?? null) === null;
}

export async function listCompanies(filters: CompanyFilters): Promise<CompanyListResponse> {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '' && value !== undefined));
    const { data } = await api.get<CompanyListResponse>('/companies', { params });

    return data;
}

export async function createCompany(payload: CompanyPayload): Promise<Company> {
    const { data } = await api.post<{ data: Company }>('/companies', payload);

    return data.data;
}

export async function updateCompany(id: number, payload: Omit<CompanyPayload, 'code'>): Promise<Company> {
    const { data } = await api.patch<{ data: Company }>(`/companies/${id}`, payload);

    return data.data;
}

export async function setCompanyActive(id: number, active: boolean): Promise<Company> {
    const { data } = await api.post<{ data: Company }>(`/companies/${id}/${active ? 'activate' : 'deactivate'}`);

    return data.data;
}

/**
 * Identifiants initiaux (02/12/2026) : sans mot de passe, il est généré et renvoyé une seule fois ;
 * défini par le Super Administrateur, rien n'est renvoyé.
 */
export type CompanyAdministratorPayload = {
    name: string;
    email: string;
    password?: string;
    password_confirmation?: string;
    must_change_password?: boolean;
};

/** Identifiants envoyés par e-mail à l'administrateur créé (08/12/2026) : le mot de passe n'est jamais renvoyé. */
export async function createCompanyAdministrator(
    companyId: number,
    payload: CompanyAdministratorPayload,
): Promise<{ user: AdminUser } & CredentialsOutcome> {
    const { data } = await api.post<{ data: AdminUser; credentials_sent: boolean; message: string }>(`/companies/${companyId}/administrators`, payload);

    return { user: data.data, credentialsSent: data.credentials_sent, message: data.message };
}

/* Logo (étape C) : PNG, JPG ou WebP, 2 Mo au plus. */

function logoForm(file: File): FormData {
    const form = new FormData();
    form.append('logo', file);

    return form;
}

/** Logo de la compagnie du compte connecté (Administrateur de compagnie). */
export async function uploadOwnLogo(file: File): Promise<string | null> {
    const { data } = await api.post<{ data: { own_logo_url: string | null } }>('/company/logo', logoForm(file));

    return data.data.own_logo_url;
}

export async function removeOwnLogo(): Promise<void> {
    await api.delete('/company/logo');
}

/** Logo d'une compagnie, par le Super Administrateur. */
export async function uploadCompanyLogo(companyId: number, file: File): Promise<string | null> {
    const { data } = await api.post<{ data: { logo_url: string | null } }>(`/companies/${companyId}/logo`, logoForm(file));

    return data.data.logo_url;
}

export async function removeCompanyLogo(companyId: number): Promise<void> {
    await api.delete(`/companies/${companyId}/logo`);
}