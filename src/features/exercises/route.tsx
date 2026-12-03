import { ExercisesPage } from '@/features/exercises/ExercisesPage';

/**
 * Point d'entrée chargé à la demande. Le serveur ne renvoie que les exercices
 * des clients visibles par le compte.
 */
export function Component() {
    return <ExercisesPage />;
}
