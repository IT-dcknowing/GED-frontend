import { api } from '@/api/client';

/*
| Paramètres (maquette : vSettings, décisions S1 à S4) : réglages de dépôt, d'archivage et de
| notification, types de documents et catégories, règle de nommage.
*/

export type SettingsValues = {
    'deposit.max_mb': number;
    'deposit.multiple': boolean;
    /** Extensions autorisées par l'organisation (04/12/2026), choisies dans le catalogue. */
    'deposit.formats': string[];
    'archive.delay_years': number;
    'notify.deposit': boolean;
    'notify.validation': boolean;
    'notify.rejection': boolean;
    'notify.archive': boolean;
    'notify.digest': boolean;
};

export type SettingsType = {
    id: number;
    code: string;
    name: string;
    requires_validation: boolean;
    /** Circuit suivi ; null avec une validation requise : circuit par défaut de l'organisation. */
    validation_circuit_id?: number | null;
    is_active: boolean;
    space: 'client' | 'cabinet';
    target: string | null;
    cabinet_only: boolean;
    category?: { id: number; code: string; name: string };
};

/** Format du catalogue : autorisé ou refusé par l'organisation ; « active » : HTML ou SVG, jamais affiché. */
export type DepositFormat = { ext: string; label: string; allowed: boolean; active: boolean };

export type SettingsOverview = {
    settings: SettingsValues;
    can: { manage: boolean; documentary: boolean };
    categories: { id: number; code: string; name: string; types: number }[];
    types: SettingsType[];
    targets: { key: string; label: string; space: 'client' | 'cabinet' }[];
    naming: { pattern: string; rules: string };
    deposit: { max_cap_mb: number; max_files: number; formats: DepositFormat[]; forbidden: string[]; antivirus: string };
    departments: { id: number; code: string; name: string; manager: string | null; clients: number }[];
    /** Rubriques de l'espace interne et leur confidentialité (07/12/2026) ; locked : toujours ouverte. */
    rubrics: { id: number; code: string | null; name: string; access_level: 'tous' | 'restreint' | null; permission: boolean; locked: boolean }[];
    /** Quota de stockage (étape 2, B4) : espace utilisé en clair et quota fixé par la plateforme (null : illimité). */
    storage: { used_bytes: number; quota_bytes: number | null; percent: number | null; alert_percent: number };
};

export const MAX_MB_CHOICES = [25, 50, 100, 200, 500];
export const ARCHIVE_DELAY_CHOICES = [0, 1, 5, 7, 10];

export async function fetchSettings(): Promise<SettingsOverview> {
    const { data } = await api.get<SettingsOverview>('/settings');

    return data;
}

export async function updateSettings(settings: Partial<SettingsValues>): Promise<SettingsValues> {
    const { data } = await api.patch<{ settings: SettingsValues }>('/settings', { settings });

    return data.settings;
}

export async function updateRubricAccess(id: number, accessLevel: 'tous' | 'restreint'): Promise<{ message: string }> {
    const { data } = await api.patch<{ message: string }>(`/settings/rubrics/${id}`, { access_level: accessLevel });

    return data;
}

export async function renameCategory(id: number, name: string): Promise<void> {
    await api.patch(`/document-categories/${id}`, { name: name.trim() });
}

/** Le code est généré par le serveur à partir du libellé (02/12/2026). */
export type NewTypePayload = { document_category_id: number; code?: string; name: string; target: string; requires_validation: boolean; validation_circuit_id?: number | null };

export async function createDocumentType(payload: NewTypePayload): Promise<SettingsType> {
    const { data } = await api.post<{ data: SettingsType }>('/document-types', { ...payload, ...(payload.code ? { code: payload.code.trim().toUpperCase() } : {}), name: payload.name.trim() });

    return data.data;
}

export async function updateDocumentType(id: number, changes: Partial<Pick<SettingsType, 'name' | 'requires_validation' | 'validation_circuit_id' | 'is_active'>>): Promise<SettingsType> {
    const { data } = await api.patch<{ data: SettingsType }>(`/document-types/${id}`, changes);

    return data.data;
}

export type NamingInput = { document_date: string; client_code: string; type_code: string; tiers: string; label: string; extension: string };

export async function computeName(input: NamingInput): Promise<string> {
    const { data } = await api.post<{ file_name: string }>('/document-types/compute-name', {
        document_date: input.document_date,
        client_code: input.client_code.trim() || null,
        type_code: input.type_code,
        tiers: input.tiers.trim() || null,
        label: input.label.trim(),
        extension: input.extension.trim() || 'pdf',
    });

    return data.file_name;
}

/*
| Circuits de validation réutilisables (07/12/2026, série 2, point 4) : une suite d'étapes, chacune
| avec son valideur. Les documents déjà soumis gardent le circuit tel qu'il était à leur soumission.
*/

export type ApproverType = 'perimeter' | 'department_manager' | 'role';

export type CircuitStep = { label: string; type: ApproverType; role: string | null; type_label?: string; role_label?: string | null };

export type ValidationCircuit = { id: number; name: string; is_default: boolean; types: number; steps: CircuitStep[] };

export type CircuitCatalogue = {
    data: ValidationCircuit[];
    approver_types: { value: ApproverType; label: string }[];
    roles: { name: string; label: string }[];
    max_steps: number;
};

export type CircuitPayload = { name: string; steps: { label: string; type: ApproverType; role: string | null }[] };

export async function fetchValidationCircuits(): Promise<CircuitCatalogue> {
    const { data } = await api.get<CircuitCatalogue>('/settings/validation-circuits');

    return data;
}

export async function saveValidationCircuit(id: number | null, payload: CircuitPayload): Promise<{ circuit: ValidationCircuit; message: string }> {
    const body = { name: payload.name.trim(), steps: payload.steps.map((s) => ({ label: s.label.trim(), type: s.type, role: s.type === 'role' ? s.role : null })) };
    const { data } = id === null
        ? await api.post<{ data: ValidationCircuit; message: string }>('/settings/validation-circuits', body)
        : await api.put<{ data: ValidationCircuit; message: string }>(`/settings/validation-circuits/${id}`, body);

    return { circuit: data.data, message: data.message };
}

export async function deleteValidationCircuit(id: number): Promise<string> {
    const { data } = await api.delete<{ message: string }>(`/settings/validation-circuits/${id}`);

    return data.message;
}
