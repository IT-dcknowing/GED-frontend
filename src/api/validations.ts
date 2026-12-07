import { api } from '@/api/client';
import type { ExplorerDocument } from '@/api/explorer';
import { BACKGROUND } from '@/lib/idle';

/*
| Validations (maquette : vValidations) : brouillon, en attente, en cours de vérification,
| validé, à corriger ou rejeté (motif obligatoire), étape par étape du circuit du type. Le serveur décide des actions permises (champs « can »).
*/

export type ValidationTab = 'mes' | 'attente' | 'verification' | 'valide' | 'correction' | 'rejete' | 'brouillon';

export type ValidationList = {
    data: ExplorerDocument[];
    meta: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number | null;
        to: number | null;
        mode: 'validator' | 'depositor';
        tab: ValidationTab;
        counts: Partial<Record<ValidationTab, number>>;
        /** Documents en attente que personne ne peut valider (administrateurs seulement, null sinon). */
        blocked?: BlockedDocuments | null;
    };
};

export type BlockedDocuments = {
    count: number;
    /** Documents que l'administrateur peut consulter (10 au plus) ; les autres sont seulement comptés. */
    documents: { id: number; label: string; name: string; depositor: string | null; submitted_at: string | null }[];
};

export type Decision = {
    id: number;
    action: 'soumission' | 'prise_en_charge' | 'etape_validee' | 'etape_passee' | 'validation' | 'correction' | 'rejet';
    label: string;
    /** Étape du circuit où la décision a été prise (null pour une soumission). */
    step?: number | null;
    step_label?: string | null;
    user: string | null;
    reason: string | null;
    version: number;
    created_at: string | null;
};

export const REJECT_REASON_MIN = 10;

export async function listValidations(tab: ValidationTab | null, page: number): Promise<ValidationList> {
    const { data } = await api.get<ValidationList>('/validations', { params: { tab: tab ?? undefined, page: page > 1 ? page : undefined } });

    return data;
}

export async function validationSummary(): Promise<{ count: number; mode: 'validator' | 'depositor' | null }> {
    const { data } = await api.get<{ count: number; mode: 'validator' | 'depositor' | null }>('/validations/summary', BACKGROUND);

    return data;
}

export async function listDecisions(id: number): Promise<Decision[]> {
    const { data } = await api.get<{ data: Decision[] }>(`/documents/${id}/decisions`);

    return data.data;
}

type ActionResult = { document: ExplorerDocument; message: string };

async function post(id: number, action: string, body?: object): Promise<ActionResult> {
    const { data } = await api.post<{ data: ExplorerDocument; message: string }>(`/documents/${id}/${action}`, body);

    return { document: data.data, message: data.message };
}

export const submitDocument = (id: number) => post(id, 'submit');
export const takeDocument = (id: number) => post(id, 'take');
export const approveDocument = (id: number) => post(id, 'approve');
export const rejectDocument = (id: number, reason: string) => post(id, 'reject', { reason: reason.trim() });
/** Demande de correction (série 2, point 4) : retour au déposant, reprise à l'étape 1. */
export const requestCorrection = (id: number, reason: string) => post(id, 'correction', { reason: reason.trim() });
