import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { archiveAction, archivesSummary, fetchArchives, type ArchiveAction } from '@/api/archives';

export function useArchives() {
    return useQuery({ queryKey: ['archives', 'overview'], queryFn: fetchArchives });
}

/** Pastille du menu : propositions à confirmer. */
export function useArchivesSummary(enabled: boolean) {
    return useQuery({ queryKey: ['archives', 'summary'], queryFn: archivesSummary, enabled, staleTime: 60 * 1000, refetchInterval: 60 * 1000, meta: { silent: true } });
}

/** Toute action rafraîchit les archives, les exercices, l'explorateur et le tableau de bord. */
export function useArchiveAction() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: ({ id, action, reason }: { id: number; action: ArchiveAction; reason?: string }) => archiveAction(id, action, reason),
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: ['archives'] });
            void client.invalidateQueries({ queryKey: ['exercises'] });
            void client.invalidateQueries({ queryKey: ['explorer'] });
            void client.invalidateQueries({ queryKey: ['dashboard'] });
        },
    });
}
