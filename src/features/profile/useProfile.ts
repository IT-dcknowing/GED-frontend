import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CurrentUser } from '@/api/auth';
import { type ProfileUpdate, closeSessions, fetchLogins, fetchSessions, removeProfilePhoto, updateProfile, uploadProfilePhoto } from '@/api/profile';
import { CURRENT_USER_KEY } from '@/features/auth/useAuth';

const SESSIONS_KEY = ['profile', 'sessions'] as const;
const LOGINS_KEY = ['profile', 'logins'] as const;

/** Le compte renvoyé par l'API remplace aussitôt celui du cache : en-tête et page à jour sans rechargement. */
function useAccountMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<{ data: CurrentUser; message: string }>) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: (result) => {
            queryClient.setQueryData<CurrentUser | null>(CURRENT_USER_KEY, (previous) => (previous ? { ...previous, ...result.data } : result.data));
        },
    });
}

export function useUpdateProfile() {
    return useAccountMutation((payload: ProfileUpdate) => updateProfile(payload));
}

export function useUploadPhoto() {
    return useAccountMutation((file: File) => uploadProfilePhoto(file));
}

export function useRemovePhoto() {
    return useAccountMutation(() => removeProfilePhoto());
}

export function useSessions() {
    return useQuery({ queryKey: SESSIONS_KEY, queryFn: fetchSessions, staleTime: 30_000 });
}

export function useLogins() {
    return useQuery({ queryKey: LOGINS_KEY, queryFn: fetchLogins, staleTime: 30_000 });
}

/** Fermeture optimiste : la ligne disparaît tout de suite, elle revient si le serveur refuse. */
export function useCloseSessions() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (key?: string) => closeSessions(key),
        onMutate: async (key) => {
            await queryClient.cancelQueries({ queryKey: SESSIONS_KEY });
            const previous = queryClient.getQueryData<Awaited<ReturnType<typeof fetchSessions>>>(SESSIONS_KEY);

            if (previous) {
                queryClient.setQueryData(SESSIONS_KEY, {
                    ...previous,
                    data: previous.data.filter((session) => session.current || (key ? session.key !== key : false)),
                });
            }

            return { previous };
        },
        onError: (_error, _key, context) => {
            if (context?.previous) queryClient.setQueryData(SESSIONS_KEY, context.previous);
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
    });
}
