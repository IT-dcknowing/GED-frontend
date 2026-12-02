import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { closeExercise, createExercise, listClientExercises, listExercises, reopenExercise, type ExerciseFilters } from '@/api/exercises';

const KEYS = {
    all: ['exercises'] as const,
    list: (filters: ExerciseFilters) => ['exercises', 'list', filters] as const,
    client: (clientId: number) => ['exercises', 'client', clientId] as const,
};

export function useExercises(filters: ExerciseFilters) {
    return useQuery({ queryKey: KEYS.list(filters), queryFn: () => listExercises(filters) });
}

/** Exercices d'un client, pour sa fiche. */
export function useClientExercises(clientId: number | null) {
    return useQuery({
        queryKey: KEYS.client(clientId ?? 0),
        queryFn: () => listClientExercises(clientId as number),
        enabled: clientId !== null,
    });
}

function useInvalidate() {
    const queryClient = useQueryClient();

    return () => queryClient.invalidateQueries({ queryKey: KEYS.all });
}

export function useCreateExercise() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ clientId, annee }: { clientId: number; annee: number }) => createExercise(clientId, annee),
        onSuccess: invalidate,
    });
}

export function useCloseExercise() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: (id: number) => closeExercise(id), onSuccess: invalidate });
}

export function useReopenExercise() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, reason }: { id: number; reason: string }) => reopenExercise(id, reason),
        onSuccess: invalidate,
    });
}
