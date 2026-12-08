import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
    addVersion,
    bulkAction,
    createFolder,
    deleteFolder,
    deleteDocument,
    depositDocuments,
    fetchTree,
    listDocuments,
    listDocumentTypes,
    fetchDepositRules,
    listExplorerClients,
    listTrash,
    listVersions,
    moveDocument,
    moveFolder,
    pasteItems,
    renameFolder,
    restoreDocument,
    restoreVersion,
    updateDocumentMetadata,
    type BulkAction,
    type DepositPayload,
    type ExplorerDocument,
    type MetadataPayload,
    type PastePayload,
    type Space,
    type AccessLevel,
} from '@/api/explorer';
import { useShareConfirm, withShareConfirmation } from '@/components/ui/ShareConfirm';

/** Données de l'explorateur réutilisées sans rechargement pendant 30 s (navigation instantanée, 08/12/2026). */
const FRESH_MS = 30_000;

const KEYS = {
    all: ['explorer'] as const,
    clients: ['explorer', 'clients'] as const,
    tree: (space: Space, clientId: number | null) => ['explorer', 'tree', space, clientId] as const,
    types: ['explorer', 'types'] as const,
    documents: (params: object) => ['explorer', 'documents', params] as const,
    versions: (id: number) => ['explorer', 'versions', id] as const,
};

export function useExplorerClients(enabled = true) {
    return useQuery({ queryKey: KEYS.clients, queryFn: listExplorerClients, enabled, staleTime: FRESH_MS });
}

export function useTree(space: Space, clientId: number | null) {
    return useQuery({
        queryKey: KEYS.tree(space, clientId),
        queryFn: () => fetchTree(space, clientId),
        enabled: space === 'cabinet' || clientId !== null,
        staleTime: FRESH_MS,
    });
}

export function useDocumentTypes() {
    return useQuery({ queryKey: KEYS.types, queryFn: listDocumentTypes, staleTime: 10 * 60 * 1000 });
}

export function useDepositRules(enabled: boolean) {
    return useQuery({ queryKey: [...KEYS.types, 'rules'], queryFn: fetchDepositRules, enabled, staleTime: 60 * 1000 });
}

export function useFolderDocuments(folderId: number | null) {
    return useQuery({
        queryKey: KEYS.documents({ folderId }),
        queryFn: () => listDocuments({ folder_id: folderId! }),
        enabled: folderId !== null,
        staleTime: FRESH_MS,
    });
}

/** Préchargement des documents d'un dossier au survol de sa carte (08/12/2026). */
export function usePrefetchFolder() {
    const client = useQueryClient();

    return (folderId: number) =>
        void client.prefetchQuery({ queryKey: KEYS.documents({ folderId }), queryFn: () => listDocuments({ folder_id: folderId }), staleTime: FRESH_MS });
}

export function useSearchDocuments(space: Space, clientId: number | null, q: string) {
    return useQuery({
        queryKey: KEYS.documents({ space, clientId, q }),
        queryFn: () => listDocuments({ space, client_id: clientId, q }),
        enabled: q.trim().length >= 2,
        // Les résultats précédents restent affichés pendant le chargement des suivants.
        placeholderData: keepPreviousData,
    });
}

/** Toute modification rafraîchit l'arborescence, les compteurs et les listes. */
function useInvalidate() {
    const client = useQueryClient();

    return () => client.invalidateQueries({ queryKey: KEYS.all });
}

/**
 * Dépôt (08/12/2026) : progression de l'envoi en pourcentage (null hors envoi) ; les documents
 * déposés apparaissent aussitôt dans leur dossier, la liste exacte se recharge en arrière-plan.
 */
export function useDeposit() {
    const client = useQueryClient();
    const [progress, setProgress] = useState<number | null>(null);

    const mutation = useMutation({
        mutationFn: (payload: DepositPayload) => {
            setProgress(0);

            return depositDocuments(payload, (fraction) => {
                const percent = Math.round(fraction * 100);
                setProgress((current) => (current === percent ? current : percent));
            });
        },
        onSuccess: ({ documents, folderId }) => {
            client.setQueryData<ExplorerDocument[]>(KEYS.documents({ folderId }), (list) =>
                list ? [...documents, ...list.filter((existing) => !documents.some((added) => added.id === existing.id))] : list,
            );
            void client.invalidateQueries({ queryKey: KEYS.all });
        },
        onSettled: () => setProgress(null),
    });

    return { ...mutation, progress };
}

export function useMoveDocument() {
    const invalidate = useInvalidate();
    const ask = useShareConfirm();

    return useMutation({
        mutationFn: ({ id, destinationId, reason }: { id: number; destinationId: number; reason?: string }) =>
            withShareConfirmation(ask, (confirm) => moveDocument(id, destinationId, reason, confirm)),
        onSuccess: invalidate,
    });
}

export function useUpdateMetadata() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, payload, fromSuggestions }: { id: number; payload: MetadataPayload; fromSuggestions?: boolean }) =>
            fromSuggestions ? updateDocumentMetadata(id, payload, true) : updateDocumentMetadata(id, payload),
        onSuccess: invalidate,
    });
}

const TREES = ['explorer', 'tree'] as const;
type TreeData = Awaited<ReturnType<typeof fetchTree>>;

export function useFolderMutations() {
    const client = useQueryClient();
    const invalidate = useInvalidate();
    const ask = useShareConfirm();

    return {
        create: useMutation({
            mutationFn: ({ parentId, name, accessLevel }: { parentId: number | null; name: string; accessLevel?: AccessLevel }) => createFolder(parentId, name, accessLevel),
            onSuccess: invalidate,
        }),
        // Renommage optimiste (08/12/2026) : le nouveau nom s'affiche tout de suite, l'ancien revient si le serveur refuse.
        rename: useMutation({
            mutationFn: ({ id, name }: { id: number; name: string }) => renameFolder(id, name),
            onMutate: async ({ id, name }) => {
                await client.cancelQueries({ queryKey: TREES });
                const previous = client.getQueriesData<TreeData>({ queryKey: TREES });
                client.setQueriesData<TreeData>({ queryKey: TREES }, (data) =>
                    data ? { ...data, folders: data.folders.map((folder) => (folder.id === id ? { ...folder, name } : folder)) } : data,
                );

                return { previous };
            },
            onError: (_error, _variables, context) => context?.previous.forEach(([key, data]) => client.setQueryData(key, data)),
            onSettled: invalidate,
        }),
        move: useMutation({
            mutationFn: ({ id, destinationId }: { id: number; destinationId: number }) => withShareConfirmation(ask, (confirm) => moveFolder(id, destinationId, confirm)),
            onSuccess: invalidate,
        }),
        remove: useMutation({ mutationFn: (id: number) => deleteFolder(id), onSuccess: invalidate }),
    };
}

export function useTrash(space: Space, clientId: number | null, enabled: boolean) {
    return useQuery({
        queryKey: ['explorer', 'trash', space, clientId],
        queryFn: () => listTrash(space, clientId),
        enabled: enabled && (space === 'cabinet' || clientId !== null),
    });
}

export function useTrashMutations() {
    const invalidate = useInvalidate();

    return {
        remove: useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => deleteDocument(id, reason), onSuccess: invalidate }),
        restore: useMutation({ mutationFn: (id: number) => restoreDocument(id), onSuccess: invalidate }),
    };
}

/** Historique des versions d'un document (lot 3.3). */
export function useDocumentVersions(documentId: number) {
    return useQuery({ queryKey: KEYS.versions(documentId), queryFn: () => listVersions(documentId) });
}

export function useAddVersion() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: ({ id, file, note }: { id: number; file: File; note: string }) => addVersion(id, file, note), onSuccess: invalidate });
}

/** Restauration d'une ancienne version (étape 2, B3). */
export function useRestoreVersion() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, versionId, comment }: { id: number; versionId: number; comment: string }) => restoreVersion(id, versionId, comment),
        onSuccess: invalidate,
    });
}

/** Actions groupées de la barre de sélection (étape 2, B1). */
export function useBulkAction() {
    const invalidate = useInvalidate();
    const ask = useShareConfirm();

    return useMutation({
        mutationFn: ({ action, ids, destinationId, reason }: { action: BulkAction; ids: number[]; destinationId?: number; reason?: string }) =>
            withShareConfirmation(ask, (confirm) => bulkAction(action, ids, { destination_id: destinationId, reason, confirm_share: confirm })),
        onSuccess: invalidate,
    });
}

/** Coller (Ctrl+V, 08/12/2026) : copie ou déplacement des éléments du presse-papiers. */
export function usePaste() {
    const invalidate = useInvalidate();
    const ask = useShareConfirm();

    return useMutation({
        mutationFn: (payload: PastePayload) => withShareConfirmation(ask, (confirm) => pasteItems(payload, confirm)),
        onSuccess: invalidate,
    });
}
