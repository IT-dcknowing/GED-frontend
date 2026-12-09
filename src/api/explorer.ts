import { api } from '@/api/client';

/*
| Explorateur documentaire (maquette du module documents, décisions X1 à X7 du 29/11/2026).
| Le serveur décide de la visibilité et des actions permises (champs « can »).
*/

export type Space = 'client' | 'cabinet';

export type ExplorerClient = { id: number; code: string; name: string; inbox_count: number; exercises: number[] };

export type FolderKind = 'client' | 'inbox' | 'permanent' | 'exercise' | 'category' | 'space' | 'free';

/** Confidentialité d'une rubrique interne (07/12/2026). */
export type AccessLevel = 'tous' | 'restreint';

export type ExplorerFolder = {
    id: number;
    parent_id: number | null;
    name: string;
    code: string | null;
    kind: FolderKind;
    model_key: string | null;
    level: number;
    restricted: boolean;
    /** Espace interne (07/12/2026) : rubrique ouverte à tous ou restreinte ; null pour un dossier client. */
    access_level?: AccessLevel | null;
    read_only: boolean;
    custom: boolean;
    documents_count: number;
    accepts_documents: boolean;
    can: { add_folder: boolean; rename: boolean; move: boolean; delete: boolean; copy?: boolean };
};

/** can_add_rubric : nouvelle rubrique de premier niveau dans l'Espace Cabinet (décision D1). */
export type TreeMeta = { max_level: number; can_upload: boolean; can_manage_folders: boolean; can_add_rubric?: boolean };

export type DocumentTypeOption = {
    id: number;
    code: string;
    name: string;
    group: string | null;
    space: Space;
    target: string | null;
    cabinet_only: boolean;
    requires_validation: boolean;
    /** Circuit de validation suivi (null : classé directement, sans validation). */
    circuit?: { name: string; steps: string[] } | null;
};

export type ExplorerDocument = {
    id: number;
    name: string;
    label: string;
    tiers: string | null;
    amount: number | null;
    document_date: string | null;
    /** depose (type sans validation), brouillon, attente, verification, valide, correction, rejete. */
    status: string;
    status_label?: string;
    /** Circuit de validation ; null pour un document « Déposé ». */
    validation?: {
        validator: string | null;
        submitted_at: string | null;
        decided_at: string | null;
        reject_reason: string | null;
        own_deposit: boolean;
        /** Circuit (07/12/2026) : étape en cours, libellés des étapes copiées à la soumission. */
        step?: number | null;
        steps?: string[];
        step_label?: string | null;
        /** L'étape n'avait pas de valideur : la Direction prend le relais. */
        step_fallback?: boolean;
    } | null;
    space: Space;
    folder_id: number;
    client: { id: number; code: string; name: string; departments?: string[] } | null;
    type: { id: number; code: string; name: string } | null;
    depositor: string | null;
    deposited_at: string | null;
    versions_count: number;
    file: {
        extension: string;
        mime_type: string;
        size_bytes: number;
        original_name: string;
        scan_status: string;
        previewable: boolean;
        /** Fichier Office affiché grâce à son aperçu PDF (étape 3, T2). */
        preview_converted?: boolean;
        /** en_attente, indexe, sans_texte, ocr_indisponible, conversion_indisponible, trop_volumineux, erreur. */
        text_status?: string;
    } | null;
    /** Valeurs détectées dans le texte (étape 3, T4), différentes de la fiche ; appliquées sur acceptation. */
    suggestions?: { document_date?: string; tiers?: string; amount?: number } | null;
    /** Corbeille (lot 3.6). */
    deleted_at?: string | null;
    deleted_by?: string | null;
    can: { download: boolean; move: boolean; copy?: boolean; edit?: boolean; reason_required?: boolean; add_version?: boolean; delete?: boolean; restore?: boolean; submit?: boolean; validate?: boolean; share?: boolean };
};

export type DepositPayload = {
    space: Space;
    client_id: number | null;
    document_type_id: number;
    exercise: number | null;
    folder_id: number | null;
    document_date: string;
    tiers: string;
    label: string;
    amount: string;
    files: File[];
    /** Type soumis à validation : false garde le dépôt en brouillon. */
    submit?: boolean;
    /** Partage nominatif (consultation seule), distinct de la transmission pour validation. */
    share_with?: number[];
    /** Valideurs choisis (09/12/2026, facultatif) : remplacent la première étape du circuit ; l'un d'eux suffit. */
    validators?: number[];
};

/** Comptes qui peuvent valider un document déposé dans ce dossier (déposant exclu). */
export async function fetchValidators(folderId: number): Promise<{ data: { id: number; name: string; department: string | null; role: string | null }[]; max: number }> {
    const { data } = await api.get<{ data: { id: number; name: string; department: string | null; role: string | null }[]; max: number }>('/documents/validators', {
        params: { folder_id: folderId },
    });

    return data;
}

export async function listExplorerClients(): Promise<{ clients: ExplorerClient[]; cabinet: boolean }> {
    const { data } = await api.get<{ data: ExplorerClient[]; meta: { cabinet: boolean } }>('/explorer/clients');

    return { clients: data.data, cabinet: data.meta.cabinet };
}

export async function fetchTree(space: Space, clientId: number | null): Promise<{ folders: ExplorerFolder[]; meta: TreeMeta }> {
    const { data } = await api.get<{ data: ExplorerFolder[]; meta: TreeMeta }>('/explorer/tree', {
        params: { space, client_id: space === 'client' ? clientId : undefined },
    });

    return { folders: data.data, meta: data.meta };
}

export async function listDocumentTypes(): Promise<DocumentTypeOption[]> {
    const { data } = await api.get<{ data: DocumentTypeOption[] }>('/explorer/types');

    return data.data;
}

/** Formats acceptés par l'organisation et taille maximale (Paramètres), rappelés dans le dépôt. */
export async function fetchDepositRules(): Promise<{ formats: string[]; max_mb: number }> {
    const { data } = await api.get<{ formats: string[]; max_mb: number }>('/explorer/types');

    return { formats: data.formats ?? [], max_mb: data.max_mb ?? 500 };
}

export async function listDocuments(params: { folder_id?: number; space?: Space; client_id?: number | null; q?: string }): Promise<ExplorerDocument[]> {
    const { data } = await api.get<{ data: ExplorerDocument[] }>('/explorer/documents', { params });

    return data.data;
}

/**
 * Fichiers par envoi : le serveur en accepte 20 au plus par requête (règle du dépôt et limite
 * max_file_uploads de PHP). Au-delà, le dépôt part automatiquement en plusieurs lots (02/12/2026).
 */
export const DEPOSIT_BATCH_SIZE = 20;

/** Dépôt interrompu après au moins un lot réussi : `deposited` fichiers sont déjà enregistrés. */
export class PartialDepositError extends Error {
    constructor(
        public readonly deposited: number,
        public readonly reason: unknown,
    ) {
        super('Dépôt interrompu');
        this.name = 'PartialDepositError';
    }
}

/**
 * onProgress (08/12/2026) : part envoyée de l'ensemble des fichiers, de 0 à 1, tous lots confondus ;
 * à 1, les fichiers sont transmis et le serveur les enregistre.
 */
export async function depositDocuments(payload: DepositPayload, onProgress?: (fraction: number) => void): Promise<{ documents: ExplorerDocument[]; folderId: number }> {
    const documents: ExplorerDocument[] = [];
    let folderId = 0;
    const totalBytes = Math.max(1, payload.files.reduce((sum, file) => sum + file.size, 0));
    let sentBytes = 0;

    for (let start = 0; start < payload.files.length; start += DEPOSIT_BATCH_SIZE) {
        const files = payload.files.slice(start, start + DEPOSIT_BATCH_SIZE);
        const batchBytes = files.reduce((sum, file) => sum + file.size, 0);
        try {
            const batch = await depositBatch({ ...payload, files }, (ratio) => onProgress?.(Math.min(1, (sentBytes + batchBytes * ratio) / totalBytes)));
            sentBytes += batchBytes;
            documents.push(...batch.documents);
            folderId = batch.folderId;
        } catch (error) {
            if (start === 0) throw error;
            throw new PartialDepositError(start, error);
        }
    }

    return { documents, folderId };
}

async function depositBatch(payload: DepositPayload, onProgress?: (ratio: number) => void): Promise<{ documents: ExplorerDocument[]; folderId: number }> {
    const form = new FormData();
    form.append('space', payload.space);
    if (payload.client_id) form.append('client_id', String(payload.client_id));
    form.append('document_type_id', String(payload.document_type_id));
    if (payload.exercise) form.append('exercise', String(payload.exercise));
    if (payload.folder_id) form.append('folder_id', String(payload.folder_id));
    form.append('document_date', payload.document_date);
    if (payload.tiers.trim()) form.append('tiers', payload.tiers.trim());
    if (payload.label.trim()) form.append('label', payload.label.trim());
    const amount = payload.amount.replace(/\D/g, '');
    if (amount) form.append('amount', amount);
    payload.files.forEach((file) => form.append('files[]', file));
    if (payload.submit === false) form.append('submit', '0');
    (payload.share_with ?? []).forEach((id) => form.append('share_with[]', String(id)));
    (payload.validators ?? []).forEach((id) => form.append('validators[]', String(id)));

    const { data } = await api.post<{ data: ExplorerDocument[]; folder_id: number }>('/documents', form, {
        onUploadProgress: (event) => onProgress?.(event.total ? event.loaded / event.total : 0),
    });

    return { documents: data.data, folderId: data.folder_id };
}

export async function moveDocument(id: number, destinationId: number, reason?: string, confirmShare = false): Promise<ExplorerDocument> {
    const { data } = await api.post<{ data: ExplorerDocument }>(`/documents/${id}/move`, {
        destination_id: destinationId,
        reason: reason?.trim() || undefined,
        confirm_share: confirmShare || undefined,
    });

    return data.data;
}

/** Ligne de l'historique des versions (lot 3.3). */
export type DocumentVersionItem = {
    id: number;
    number: number;
    name: string;
    original_name: string;
    extension: string;
    size_bytes: number;
    note: string | null;
    uploader: string | null;
    created_at: string | null;
    current: boolean;
};

export async function listVersions(id: number): Promise<DocumentVersionItem[]> {
    const { data } = await api.get<{ data: DocumentVersionItem[] }>(`/documents/${id}/versions`);

    return data.data;
}

export async function addVersion(id: number, file: File, note: string): Promise<{ document: ExplorerDocument; message: string }> {
    const form = new FormData();
    form.append('file', file);
    form.append('note', note.trim());
    const { data } = await api.post<{ data: ExplorerDocument; message: string }>(`/documents/${id}/versions`, form);

    return { document: data.data, message: data.message };
}

/** Métadonnées modifiables (INC-07) : le nom est recalculé par le serveur. */
export type MetadataPayload = { document_date: string; tiers: string; label: string; amount: string };

/** fromSuggestions : valeurs détectées acceptées par l'utilisateur (journalisé à part, T4). */
export async function updateDocumentMetadata(id: number, payload: MetadataPayload, fromSuggestions = false): Promise<ExplorerDocument> {
    const amount = payload.amount.replace(/\D/g, '');
    const { data } = await api.patch<{ data: ExplorerDocument }>(`/documents/${id}`, {
        document_date: payload.document_date,
        tiers: payload.tiers.trim() || null,
        label: payload.label.trim(),
        amount: amount ? Number(amount) : null,
        from_suggestions: fromSuggestions || undefined,
    });

    return data.data;
}

/** Restauration d'une ancienne version en nouvelle version (étape 2, B3). */
export async function restoreVersion(id: number, versionId: number, comment: string): Promise<{ document: ExplorerDocument; message: string }> {
    const { data } = await api.post<{ data: ExplorerDocument; message: string }>(`/documents/${id}/versions/${versionId}/restore`, {
        comment: comment.trim() || null,
    });

    return { document: data.data, message: data.message };
}

/** Résultat d'une action groupée (étape 2, B1) : documents traités et documents ignorés avec leur motif. */
export type BulkResult = {
    done: { id: number; name: string; type?: 'document' | 'folder' }[];
    skipped: { id: number; name: string | null; reason: string; type?: 'document' | 'folder' }[];
    message: string;
};

export type BulkAction = 'trash' | 'move' | 'submit';

export async function bulkAction(action: BulkAction, ids: number[], extra: { destination_id?: number; reason?: string; confirm_share?: boolean } = {}): Promise<BulkResult> {
    const { data } = await api.post<BulkResult>(`/documents/bulk/${action}`, {
        ids,
        destination_id: extra.destination_id,
        reason: extra.reason?.trim() || undefined,
        confirm_share: extra.confirm_share || undefined,
    });

    return data;
}

/** Copier (Ctrl+C) ou couper (Ctrl+X) puis coller (Ctrl+V) dans l'Explorateur (08/12/2026). */
export type PasteMode = 'copy' | 'cut';

export type PastePayload = { mode: PasteMode; destinationId: number; documents: number[]; folders: number[]; reason?: string };

export async function pasteItems(payload: PastePayload, confirmShare = false): Promise<BulkResult> {
    const { data } = await api.post<BulkResult>('/clipboard/paste', {
        mode: payload.mode,
        destination_id: payload.destinationId,
        documents: payload.documents,
        folders: payload.folders,
        reason: payload.reason?.trim() || undefined,
        confirm_share: confirmShare || undefined,
    });

    return data;
}

/** Préparation du ZIP (B2) : documents retenus, taille totale, documents écartés. */
export type ZipPlan = { count: number; total_bytes: number; skipped: BulkResult['skipped']; ids: number[] };

export async function checkZip(ids: number[]): Promise<ZipPlan> {
    const { data } = await api.post<ZipPlan>('/documents/bulk/zip-check', { ids });

    return data;
}

/** Téléchargement natif du ZIP par le navigateur (flux, sans chargement en mémoire). */
export const zipUrl = (ids: number[]) => `/api/v1/documents/bulk/zip?ids=${ids.join(',')}`;

export async function deleteDocument(id: number, reason: string): Promise<void> {
    await api.delete(`/documents/${id}`, { data: { reason: reason.trim() || null } });
}

export async function restoreDocument(id: number): Promise<ExplorerDocument> {
    const { data } = await api.post<{ data: ExplorerDocument }>(`/documents/${id}/restore`);

    return data.data;
}

export async function listTrash(space: Space, clientId: number | null): Promise<ExplorerDocument[]> {
    const { data } = await api.get<{ data: ExplorerDocument[] }>('/explorer/trash', {
        params: { space, client_id: space === 'client' ? clientId : undefined },
    });

    return data.data;
}

/** parentId null : rubrique de premier niveau de l'Espace Cabinet (décision D1), ouverte ou restreinte. */
export async function createFolder(parentId: number | null, name: string, accessLevel?: AccessLevel): Promise<void> {
    await api.post('/folders', parentId === null ? { space: 'cabinet', name, access_level: accessLevel } : { parent_id: parentId, name });
}

export async function renameFolder(id: number, name: string): Promise<void> {
    await api.patch(`/folders/${id}`, { name });
}

export async function moveFolder(id: number, destinationId: number, confirmShare = false): Promise<void> {
    await api.post(`/folders/${id}/move`, { destination_id: destinationId, confirm_share: confirmShare || undefined });
}

export async function deleteFolder(id: number): Promise<void> {
    await api.delete(`/folders/${id}`);
}

/** Adresses servies par l'API (cookie de session) : visionneuse et téléchargement. */
export const previewUrl = (id: number) => `/api/v1/documents/${id}/preview`;
export const downloadUrl = (id: number) => `/api/v1/documents/${id}/download`;
export const versionDownloadUrl = (id: number, versionId: number) => `/api/v1/documents/${id}/versions/${versionId}/download`;

export function formatSize(bytes: number): string {
    if (bytes <= 0) return '0 Ko';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;

    return `${(bytes / 1024 / 1024 / 1024).toFixed(1).replace('.', ',')} Go`;
}

export function formatAmount(amount: number | null): string {
    if (amount === null) return '';

    return `${new Intl.NumberFormat('fr-FR').format(amount).replace(/ | /g, ' ')} FCFA`;
}

/** Libellé affiché d'un dossier : code et nom (« 01 Juridique »), comme dans la maquette. */
export function folderLabel(folder: Pick<ExplorerFolder, 'code' | 'name'>): string {
    return folder.code ? `${folder.code} ${folder.name}` : folder.name;
}
