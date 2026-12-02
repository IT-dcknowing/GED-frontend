import { KeyRound } from "lucide-react";

import { apiErrorMessage } from "@/api/client";
import { FormAlert } from "@/components/form/FormAlert";
import { useLoginRules } from "@/features/admin/users/useUsersAdmin";

/** Onglet « Règles de connexion » : règles en vigueur, en consultation seule (décision M5). */
export function LoginRulesPanel() {
    const rules = useLoginRules();

    if (rules.isError)
        return (
            <FormAlert tone="error">{apiErrorMessage(rules.error)}</FormAlert>
        );

    return (
        <section
            aria-label="Règles de connexion"
            className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]"
        >
            <div className="flex items-center gap-2 border-b border-line-soft px-4 py-3">
                <KeyRound aria-hidden="true" className="size-4 text-or-brun" />
                <h2 className="text-[12px] font-extrabold tracking-[1px] text-ebene uppercase">
                    Règles de connexion en vigueur
                </h2>
            </div>
            {rules.isPending ? (
                <p
                    className="py-10 text-center text-sm text-ink-3"
                    role="status"
                >
                    Chargement des règles
                </p>
            ) : (
                <dl className="divide-y divide-line-soft">
                    {(rules.data ?? []).map((rule) => (
                        <div
                            key={rule.key}
                            className="grid gap-1 px-4 py-3 sm:grid-cols-[220px_minmax(0,1fr)]"
                        >
                            <dt className="text-[12.5px] font-semibold text-ink-2">
                                {rule.label}
                            </dt>
                            <dd className="text-[13px] text-ink">
                                {rule.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            )}
            <p className="border-t border-line-soft px-4 py-2.5 text-[11.5px] text-ink-3">
                Ces règles s'appliquent à tous les comptes. Elles sont fixées
                par la plateforme.
            </p>
        </section>
    );
}
