import { useLocation } from 'react-router';

import { ExplorerPage } from '@/features/explorer/ExplorerPage';

/**
 * Point d'entrée chargé à la demande. Le serveur ne renvoie que les dossiers et documents
 * visibles par le compte. La page repart de l'adresse quand elle change (recherche globale,
 * « Ouvrir » depuis les Dossiers permanents) : client, dossier, document demandés.
 */
export function Component() {
    const { search } = useLocation();

    return <ExplorerPage key={search} />;
}
