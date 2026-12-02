import { useEffect, useState } from 'react';

/**
 * Valeur transmise après une pause de saisie (optimisation du 01/12/2026) : une recherche ne part
 * plus à chaque frappe, mais une fois la saisie arrêtée.
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);

        return () => clearTimeout(timer);
    }, [value, delay]);

    return debounced;
}
