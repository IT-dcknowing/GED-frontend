import { Lock, Plus, Save, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { PermissionInfo, RoleInfo, RoleScope } from "@/api/admin";
import { apiErrorMessage } from "@/api/client";
import { FormAlert } from "@/components/form/FormAlert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
    useCreateRole,
    useCustomizeRole,
    useDeleteRole,
    useResetRoleCustomization,
    useRoles,
    useUpdateRole,
} from "@/features/admin/users/useUsersAdmin";
import { serverFieldErrors } from "@/lib/serverErrors";

type Draft = {
    key: string;
    label: string;
    description: string;
    scope: RoleScope;
    permissions: string[];
};

const NEW = "nouveau";

const cardClass =
    "rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]";
const inputClass =
    "h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] text-ink placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none disabled:bg-naturel disabled:text-ink-3";
const headerClass =
    "border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase";

function toDraft(role: RoleInfo | null): Draft {
    return {
        key: role?.key ?? "",
        label: role?.label ?? "",
        description: role?.description ?? "",
        scope: role?.scope ?? "nominatif",
        permissions: role?.permissions.map((p) => p.key) ?? [],
    };
}

/**
 * Onglet « Groupes d'utilisateurs » (étape D, capture de référence adaptée à la maquette) :
 * liste des groupes ; fiche du groupe avec ses droits classés par module. Ni membres, ni
 * identifiants techniques affichés (04/12/2026) : seulement des intitulés.
 */
export function GroupsPanel() {
    const toast = useToast();
    const catalog = useRoles();
    const createRole = useCreateRole();
    const updateRole = useUpdateRole();
    const deleteRole = useDeleteRole();
    const customizeRole = useCustomizeRole();
    const resetCustomization = useResetRoleCustomization();
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [replacement, setReplacement] = useState("");
    const [replacementError, setReplacementError] = useState(false);
    const feedbackRef = useRef<HTMLDivElement>(null);

    const roles = catalog.data?.roles ?? [];
    const canManage = catalog.data?.canManage ?? false;
    // Administrateur d'une organisation (02/12/2026) : il adapte les droits des groupes pour elle seule.
    const canCustomize = !canManage && (catalog.data?.canCustomize ?? false);
    const [selected, setSelected] = useState<string | null>(null);
    const [draft, setDraft] = useState<Draft>(toDraft(null));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [serverError, setServerError] = useState<string | null>(null);

    const current =
        selected === NEW
            ? null
            : (roles.find((r) => r.key === selected) ?? null);
    const creating = selected === NEW;

    // Premier groupe sélectionné à l'ouverture.
    useEffect(() => {
        if (selected === null && roles.length > 0) setSelected(roles[0]!.key);
    }, [roles, selected]);

    // Fiche rechargée quand le groupe ou ses droits changent (y compris un retour aux droits par défaut).
    const rightsSignature = current?.permissions.map((p) => p.key).join(",");
    useEffect(() => {
        setDraft(toDraft(current));
        setErrors({});
        setServerError(null);
    }, [selected, current?.id, rightsSignature, current?.customized]);


    // Permissions proposées : celles de la plateforme ne s'affichent que pour le groupe de la plateforme.
    const grouped = useMemo(() => {
        const visible = (catalog.data?.permissions ?? []).filter(
            (p) => !p.platform_only || current?.key === "super_admin",
        );
        const modules = catalog.data?.modules ?? [
            ...new Set(visible.map((p) => p.module ?? "Autres")),
        ];

        return modules
            .map((module) => ({
                module,
                permissions: visible.filter(
                    (p) => (p.module ?? "Autres") === module,
                ),
            }))
            .filter((group) => group.permissions.length > 0);
    }, [catalog.data, current?.key]);

    const locked = current?.locked ?? false;
    const editable = (canManage || canCustomize) && !locked;
    const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(current));
    const memberCount = current?.users_count ?? 0;
    const deletable = canManage && current !== null && !current.is_system;

    // Refus du serveur : affiché à côté du bouton (le haut de la fiche est souvent hors de l'écran).
    const feedback = [
        ...(serverError ? [serverError] : []),
        ...Object.values(errors),
    ];
    useEffect(() => {
        if (feedback.length > 0)
            feedbackRef.current?.scrollIntoView?.({ block: "nearest" });
    }, [feedback.length]);

    // Groupes pouvant accueillir les membres d'un groupe supprimé : jamais celui de la plateforme.
    const replacements = roles.filter(
        (r) => r.key !== current?.key && r.key !== "super_admin",
    );

    const remove = () => {
        if (!current?.id) return;
        if (memberCount > 0 && !replacement) {
            setReplacementError(true);
            return;
        }
        deleteRole.mutate({ id: current.id, replacement: memberCount > 0 ? replacement : undefined }, {
            onSuccess: (message) => {
                setConfirmDelete(false);
                setSelected(
                    roles.find((r) => r.key !== current.key)?.key ?? null,
                );
                toast({
                    tone: "success",
                    title: message,
                    message: `${current.key} (${current.label})`,
                });
            },
            onError: (error) => {
                setConfirmDelete(false);
                const fields = serverFieldErrors(error);
                setServerError(
                    fields
                        ? Object.values(fields)[0]!
                        : apiErrorMessage(error),
                );
            },
        });
    };

    const toggle = (permission: PermissionInfo) =>
        setDraft((d) => ({
            ...d,
            permissions: d.permissions.includes(permission.key)
                ? d.permissions.filter((k) => k !== permission.key)
                : [...d.permissions, permission.key],
        }));

    const save = () => {
        setErrors({});
        setServerError(null);
        const onError = (error: unknown) => {
            const fields = serverFieldErrors(error);
            if (fields) setErrors(fields);
            else setServerError(apiErrorMessage(error));
        };

        if (canCustomize && current?.id) {
            customizeRole.mutate(
                { id: current.id, permissions: draft.permissions },
                {
                    onSuccess: () =>
                        toast({
                            tone: "success",
                            title: "Droits enregistrés pour votre organisation",
                            message: current.label,
                        }),
                    onError,
                },
            );
        } else if (creating) {
            createRole.mutate(
                {
                    // 02/12/2026 : le code est généré par le serveur à partir de la description (ex. ASS-01).
                    label: draft.label.trim(),
                    description: draft.description.trim() || null,
                    scope: draft.scope,
                    permissions: draft.permissions,
                },
                {
                    onSuccess: (role) => {
                        setSelected(role.key);
                        toast({
                            tone: "success",
                            title: "Groupe créé",
                            message: role.label,
                        });
                    },
                    onError,
                },
            );
        } else if (current?.id) {
            updateRole.mutate(
                {
                    id: current.id,
                    payload: {
                        label: draft.label.trim(),
                        description: draft.description.trim() || null,
                        ...(current.is_system ? {} : { scope: draft.scope }),
                        ...(locked ? {} : { permissions: draft.permissions }),
                    },
                },
                {
                    onSuccess: () =>
                        toast({
                            tone: "success",
                            title: "Groupe enregistré",
                            message: draft.label,
                        }),
                    onError,
                },
            );
        }
    };

    if (catalog.isError)
        return (
            <FormAlert tone="error">{apiErrorMessage(catalog.error)}</FormAlert>
        );
    if (catalog.isPending) {
        return (
            <p className="py-10 text-center text-sm text-ink-3" role="status">
                Chargement des groupes
            </p>
        );
    }

    return (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
            <section aria-label="Groupes d'accès" className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
                    <h2 className="flex items-center gap-2 text-[12px] font-extrabold tracking-[1px] text-ebene uppercase">
                        Groupes d'accès{" "}
                        <Badge tone="sable">{String(roles.length)}</Badge>
                    </h2>
                    {canManage && (
                        <Button
                            size="sm"
                            onClick={() => setSelected(NEW)}
                            icon={
                                <Plus aria-hidden="true" className="size-3.5" />
                            }
                        >
                            Nouveau groupe
                        </Button>
                    )}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[13px]">
                        <thead>
                            <tr>
                                <th scope="col" className={headerClass}>
                                    Groupe
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {roles.map((role) => (
                                <tr
                                    key={role.key}
                                    aria-selected={selected === role.key}
                                    className={`cursor-pointer border-b border-line-soft last:border-b-0 ${selected === role.key ? "bg-sable shadow-[inset_3px_0_0_var(--color-or)]" : "hover:bg-sable/45"}`}
                                    onClick={() => setSelected(role.key)}
                                >
                                    <td className="px-3 py-2.5">
                                        <button
                                            type="button"
                                            className="text-left font-semibold text-ebene"
                                            onClick={() =>
                                                setSelected(role.key)
                                            }
                                        >
                                            {role.label}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <section aria-label="Fiche du groupe" className={cardClass}>
                <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-3.5">
                    <h2 className="text-[15px] font-bold">
                        {creating
                            ? "Nouveau groupe"
                            : current
                              ? `Groupe ${current.label}`
                              : "Groupe"}
                    </h2>
                    {current?.is_system && (
                        <Badge tone="gold">Rôle système</Badge>
                    )}
                    {current?.customized && (
                        <Badge tone="green">Adapté à votre organisation</Badge>
                    )}
                    {locked && (
                        <Badge
                            tone="ebene"
                            icon={
                                <Lock aria-hidden="true" className="size-3" />
                            }
                        >
                            Droits verrouillés
                        </Badge>
                    )}
                </div>

                <div className="space-y-4 p-4">
                    {canCustomize && (
                        <FormAlert tone="info">
                            Cochez ou décochez les droits de ce groupe : ils
                            s’appliquent à votre organisation uniquement. La
                            description et la portée restent communes à toutes
                            les organisations.
                        </FormAlert>
                    )}
                    {!canManage && !canCustomize && (
                        <FormAlert tone="info">
                            Le catalogue des groupes est géré par le Super
                            Administrateur de la plateforme. Vous le consultez
                            ici.
                        </FormAlert>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                            <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                                Nom du groupe
                            </span>
                            <input
                                className={inputClass}
                                value={draft.label}
                                disabled={!canManage}
                                onChange={(event) =>
                                    setDraft((d) => ({
                                        ...d,
                                        label: event.target.value,
                                    }))
                                }
                                aria-invalid={errors.label ? true : undefined}
                            />
                            {errors.label && (
                                <span className="mt-1 block text-xs text-danger">
                                    {errors.label}
                                </span>
                            )}
                        </label>
                    </div>

                    <label className="block">
                        <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                            Responsabilités
                        </span>
                        <textarea
                            className={`${inputClass} h-auto min-h-[64px] py-2`}
                            value={draft.description}
                            disabled={!canManage}
                            onChange={(event) =>
                                setDraft((d) => ({
                                    ...d,
                                    description: event.target.value,
                                }))
                            }
                        />
                    </label>

                    <fieldset>
                        <legend className="mb-1.5 text-xs font-semibold text-ink-2">
                            Portée
                        </legend>
                        <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                            {(catalog.data?.scopes ?? []).map((scope) => (
                                <label
                                    key={scope.key}
                                    className="flex items-center gap-2 text-[13px] text-ink-2"
                                >
                                    <input
                                        type="radio"
                                        name="scope"
                                        className="size-4 accent-or"
                                        checked={draft.scope === scope.key}
                                        disabled={
                                            !canManage ||
                                            Boolean(current?.is_system)
                                        }
                                        onChange={() =>
                                            setDraft((d) => ({
                                                ...d,
                                                scope: scope.key,
                                            }))
                                        }
                                    />
                                    {scope.label}
                                </label>
                            ))}
                        </div>
                        {current?.is_system && (
                            <p className="mt-1 text-[11.5px] text-ink-3">
                                La portée d’un rôle système ne se modifie pas.
                            </p>
                        )}
                    </fieldset>

                    <div>
                        <h3 className="mb-2 text-[13px] font-bold text-ebene">
                            Droits d'accès
                        </h3>
                        {errors.permissions && (
                            <FormAlert tone="error">
                                {errors.permissions}
                            </FormAlert>
                        )}
                        <div className="space-y-3">
                            {grouped.map((group) => (
                                <fieldset
                                    key={group.module}
                                    className="rounded-[11px] border border-line-soft px-3.5 pt-2 pb-3"
                                >
                                    <legend className="px-1 text-[12.5px] font-bold text-ebene">
                                        {group.module}
                                    </legend>
                                    <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
                                        {group.permissions.map((permission) => (
                                            <label
                                                key={permission.key}
                                                className="flex items-start gap-2.5"
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="mt-0.5 size-4 accent-or"
                                                    checked={draft.permissions.includes(
                                                        permission.key,
                                                    )}
                                                    disabled={!editable}
                                                    onChange={() =>
                                                        toggle(permission)
                                                    }
                                                />
                                                <span className="min-w-0">
                                                    <span className="block text-[13px] text-ink">
                                                        {permission.label}
                                                    </span>
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>
                            ))}
                        </div>
                    </div>

                    {(canManage || canCustomize) && feedback.length > 0 && (
                        <div ref={feedbackRef}>
                            <FormAlert tone="error">
                                {feedback.length === 1 ? (
                                    feedback[0]
                                ) : (
                                    <ul className="list-disc pl-4">
                                        {feedback.map((message) => (
                                            <li key={message}>{message}</li>
                                        ))}
                                    </ul>
                                )}
                            </FormAlert>
                        </div>
                    )}

                    {canCustomize && current && (
                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft pt-3.5">
                            {locked ? (
                                <span className="mr-auto flex items-center gap-1.5 text-[12px] text-ink-3">
                                    <ShieldCheck
                                        aria-hidden="true"
                                        className="size-3.5"
                                    />{" "}
                                    Les droits de ce groupe sont verrouillés.
                                </span>
                            ) : (
                                <>
                                    {current.customized && (
                                        <Button
                                            variant="secondary"
                                            className="mr-auto"
                                            loading={resetCustomization.isPending}
                                            onClick={() =>
                                                current.id &&
                                                resetCustomization.mutate(
                                                    current.id,
                                                    {
                                                        onSuccess: () =>
                                                            toast({
                                                                tone: "success",
                                                                title: "Droits par défaut rétablis",
                                                                message:
                                                                    current.label,
                                                            }),
                                                        onError: (error) =>
                                                            setServerError(
                                                                apiErrorMessage(
                                                                    error,
                                                                ),
                                                            ),
                                                    },
                                                )
                                            }
                                        >
                                            Revenir aux droits par défaut
                                        </Button>
                                    )}
                                    {!dirty && (
                                        <span className="text-[12px] text-ink-3">
                                            Aucune modification en cours.
                                        </span>
                                    )}
                                    <Button
                                        onClick={save}
                                        disabled={!dirty}
                                        loading={customizeRole.isPending}
                                        icon={
                                            <Save
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        }
                                    >
                                        Enregistrer pour mon organisation
                                    </Button>
                                </>
                            )}
                        </div>
                    )}

                    {canManage && (
                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft pt-3.5">
                            {deletable && (
                                <Button
                                    variant="secondary"
                                    className="mr-auto"
                                    onClick={() => {
                                        setReplacement("");
                                        setReplacementError(false);
                                        setConfirmDelete(true);
                                    }}
                                    icon={
                                        <Trash2
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    }
                                >
                                    Supprimer le groupe
                                </Button>
                            )}
                            {!creating && !locked && !dirty && (
                                <span className="text-[12px] text-ink-3">
                                    Aucune modification en cours.
                                </span>
                            )}
                            {locked && (
                                <span className="mr-auto flex items-center gap-1.5 text-[12px] text-ink-3">
                                    <ShieldCheck
                                        aria-hidden="true"
                                        className="size-3.5"
                                    />{" "}
                                    Seules la description et les responsabilités
                                    se modifient.
                                </span>
                            )}
                            {creating && (
                                <Button
                                    variant="secondary"
                                    onClick={() =>
                                        setSelected(roles[0]?.key ?? null)
                                    }
                                >
                                    Annuler
                                </Button>
                            )}
                            <Button
                                onClick={save}
                                disabled={!dirty}
                                loading={
                                    createRole.isPending || updateRole.isPending
                                }
                                icon={
                                    <Save
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                }
                            >
                                {creating ? "Créer le groupe" : "Enregistrer"}
                            </Button>
                        </div>
                    )}
                </div>
            </section>

            <ConfirmDialog
                open={confirmDelete && current !== null}
                danger
                title="Supprimer ce groupe ?"
                subtitle={
                    current ? current.label : undefined
                }
                confirmLabel="Supprimer"
                loading={deleteRole.isPending}
                onConfirm={remove}
                onCancel={() => setConfirmDelete(false)}
            >
                <p>
                    Le groupe et ses droits sont supprimés définitivement.
                    L'opération est enregistrée dans le journal.
                </p>
                {memberCount > 0 && (
                    <label className="mt-3 block">
                        <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                            Groupe qui accueille ses {memberCount} membre(s) *
                        </span>
                        <select
                            className="h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] text-ink focus:border-or focus:outline-none"
                            value={replacement}
                            aria-invalid={replacementError || undefined}
                            onChange={(event) => {
                                setReplacement(event.target.value);
                                setReplacementError(false);
                            }}
                        >
                            <option value="">Choisir un groupe</option>
                            {replacements.map((r) => (
                                <option key={r.key} value={r.key}>
                                    {r.label}
                                </option>
                            ))}
                        </select>
                        {replacementError && (
                            <span role="alert" className="mt-1 block text-xs text-danger">
                                Choisissez le groupe qui accueillera les membres.
                            </span>
                        )}
                    </label>
                )}
            </ConfirmDialog>
        </div>
    );
}
