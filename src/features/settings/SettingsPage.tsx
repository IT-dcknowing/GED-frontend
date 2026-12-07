import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageUp, Landmark } from "lucide-react";
import type { ReactNode } from "react";

import { apiErrorMessage } from "@/api/client";
import { removeOwnLogo, uploadOwnLogo } from "@/api/companies";
import { fetchSettings } from "@/api/settings";
import { FormAlert } from "@/components/form/FormAlert";
import { useToast } from "@/components/ui/Toast";
import { LogoUploader } from "@/features/admin/companies/LogoUploader";
import {
    CURRENT_USER_KEY,
    hasPermission,
    useCurrentUser,
} from "@/features/auth/useAuth";
import {
    ArchiveCard,
    CategoriesCard,
    DepartmentsCard,
    DepositCard,
    StorageCard,
    NamingCard,
    NotificationsCard,
} from "@/features/settings/SettingsSections";
import { IdentityCard } from "@/features/settings/IdentityCard";
import { TypesCard } from "@/features/settings/TypesCard";
import { FormatsCard } from "@/features/settings/FormatsCard";
import { RubricsCard } from "@/features/settings/RubricsCard";

function Card({
    icon: Icon,
    title,
    children,
}: {
    icon: typeof Landmark;
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]">
            <div className="flex items-center gap-2 border-b border-line-soft px-4 py-3.5">
                <Icon aria-hidden="true" className="size-4 text-or-brun" />
                <h2 className="text-[14.5px] font-bold">{title}</h2>
            </div>
            <div className="p-4">{children}</div>
        </section>
    );
}

/**
 * Paramètres de la compagnie (maquette : vSettings, décisions S1 à S4) : informations et logo,
 * départements, catégories et types de documents, nommage, dépôt, notifications, archivage.
 * Administrateur de compagnie : tout ; Responsable GED : sections documentaires.
 */
export function SettingsPage() {
    const { data: me } = useCurrentUser();
    const queryClient = useQueryClient();
    const toast = useToast();
    const company = me?.company ?? null;
    const canManage = hasPermission(me, "settings.manage");
    const overview = useQuery({
        queryKey: ["settings", "overview"],
        queryFn: fetchSettings,
        enabled: Boolean(company),
    });
    const data = overview.data;

    return (
        <div>
            <div className="mb-[18px]">
                <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">
                    Paramètres
                </h1>
                <p className="mt-[3px] max-w-[680px] text-[13px] text-ink-2">
                    Référentiels et réglages de votre compagnie :{" "}
                    {canManage
                        ? "accès complet (Administrateur de compagnie)"
                        : "sections documentaires (Responsable GED)"}
                    .
                </p>
            </div>

            {!company ? (
                <FormAlert tone="info">
                    Les paramètres concernent une compagnie : votre compte
                    appartient à la plateforme.
                </FormAlert>
            ) : (
                <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                    {canManage && <IdentityCard />}

                    {!canManage && (
                    <Card icon={Landmark} title="Informations de la compagnie">
                        <dl className="grid gap-x-[18px] sm:grid-cols-2">
                            <div className="border-b border-line-soft py-2">
                                <dt className="text-[10.5px] font-bold tracking-[1px] text-ink-3 uppercase">
                                    Nom
                                </dt>
                                <dd className="mt-0.5 text-[13px] font-semibold text-ebene">
                                    {company.name}
                                </dd>
                            </div>
                            <div className="border-b border-line-soft py-2">
                                <dt className="text-[10.5px] font-bold tracking-[1px] text-ink-3 uppercase">
                                    Code
                                </dt>
                                <dd className="mt-0.5 text-[13px] font-semibold text-ebene">
                                    {company.code ?? "Non renseigné"}
                                </dd>
                            </div>
                        </dl>
                        <p className="mt-3 text-[11.5px] text-ink-3">
                            La fiche d’identité de l’organisation est tenue par
                            son Administrateur.
                        </p>
                    </Card>
                    )}

                    {canManage && (
                        <Card icon={ImageUp} title="Logo de la compagnie">
                            <p className="mb-3 text-[12.5px] text-ink-2">
                                Le logo s’affiche dans la barre latérale pour
                                tous les comptes de la compagnie.
                            </p>
                            <LogoUploader
                                currentUrl={company.logo_url ?? null}
                                onUpload={(file) => uploadOwnLogo(file)}
                                onRemove={() => removeOwnLogo()}
                                onChanged={(message) => {
                                    void queryClient.invalidateQueries({
                                        queryKey: CURRENT_USER_KEY,
                                    });
                                    toast({ tone: "success", title: message });
                                }}
                            />
                        </Card>
                    )}

                    {overview.isError && (
                        <div className="lg:col-span-2">
                            <FormAlert tone="error">
                                {apiErrorMessage(overview.error)}
                            </FormAlert>
                        </div>
                    )}
                    {overview.isPending && (
                        <p
                            className="py-6 text-center text-sm text-ink-3 lg:col-span-2"
                            role="status"
                        >
                            Chargement des paramètres
                        </p>
                    )}
                    {data && (
                        <>
                            <DepartmentsCard data={data} />
                            <CategoriesCard data={data} />
                            <TypesCard data={data} />
                            <NamingCard data={data} />
                            <DepositCard data={data} />
                            <FormatsCard data={data} />
                            <RubricsCard data={data} />
                            <StorageCard data={data} />
                            <NotificationsCard data={data} />
                            <ArchiveCard data={data} />
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
