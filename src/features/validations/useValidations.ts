import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
    approveDocument,
    listDecisions,
    listValidations,
    rejectDocument,
    requestCorrection,
    submitDocument,
    takeDocument,
    validationSummary,
    type ValidationTab,
} from '@/api/validations';

export function useValidationList(tab: ValidationTab | null, page: number) {
    return useQuery({ queryKey: ['validations', 'list', tab, page], queryFn: () => listValidations(tab, page), placeholderData: keepPreviousData });
}

/** Pastille du menu : rafraîchie toutes les minutes et après chaque action. */
export function useValidationSummary(enabled: boolean) {
    return useQuery({ queryKey: ['validations', 'summary'], queryFn: validationSummary, enabled, staleTime: 60 * 1000, refetchInterval: 60 * 1000, meta: { silent: true } });
}

export function useDecisions(documentId: number) {
    return useQuery({ queryKey: ['validations', 'decisions', documentId], queryFn: () => listDecisions(documentId) });
}

/** Toute décision rafraîchit les files, la pastille, l'explorateur et le tableau de bord. */
export function useValidationActions() {
    const client = useQueryClient();
    const onSuccess = () => {
        void client.invalidateQueries({ queryKey: ['validations'] });
        void client.invalidateQueries({ queryKey: ['explorer'] });
        void client.invalidateQueries({ queryKey: ['dashboard'] });
    };

    return {
        submit: useMutation({ mutationFn: (id: number) => submitDocument(id), onSuccess }),
        take: useMutation({ mutationFn: (id: number) => takeDocument(id), onSuccess }),
        approve: useMutation({ mutationFn: (id: number) => approveDocument(id), onSuccess }),
        reject: useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => rejectDocument(id, reason), onSuccess }),
        correction: useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => requestCorrection(id, reason), onSuccess }),
    };
}
