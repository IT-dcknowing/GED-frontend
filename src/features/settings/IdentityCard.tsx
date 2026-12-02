import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Building, FileText, IdCard, Landmark, Mail, MapPin, Phone, Save, Scale, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { apiErrorMessage } from '@/api/client';
import { fetchOwnIdentity, removeOwnStamp, updateOwnIdentity, uploadOwnStamp, type CompanyIdentity } from '@/api/companies';
import { FormAlert } from '@/components/form/FormAlert';
import { IconInput } from '@/components/form/IconInput';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { LogoUploader } from '@/features/admin/companies/LogoUploader';
import { CURRENT_USER_KEY } from '@/features/auth/useAuth';
import { applyServerErrors } from '@/lib/serverErrors';

const IDENTITY_KEY = ['company', 'identity'] as const;

const schema = z.object({
    name: z.string().trim().min(2, 'Saisissez la raison sociale (2 caractères minimum).').max(160, 'Raison sociale trop longue (160 caractères maximum).'),
    short_name: z.string().trim().max(30, 'Sigle trop long (30 caractères maximum).'),
    legal_form: z.string().trim().max(60, 'Forme juridique trop longue (60 caractères maximum).'),
    rccm: z.string().trim().max(60, 'RCCM trop long (60 caractères maximum).'),
    dfe: z.string().trim().max(60, 'Numéro DFÉ trop long (60 caractères maximum).'),
    address: z.string().trim().max(255, 'Adresse trop longue (255 caractères maximum).'),
    phone: z.string().trim().max(40, 'Téléphone trop long (40 caractères maximum).'),
    email: z.union([z.literal(''), z.string().trim().pipe(z.email('Cette adresse e-mail n’est pas valide.'))]),
    signatory_name: z.string().trim().max(120, 'Nom du signataire trop long (120 caractères maximum).'),
    signatory_title: z.string().trim().max(120, 'Fonction du signataire trop longue (120 caractères maximum).'),
});

type FormValues = z.infer<typeof schema>;

const FIELDS = ['name', 'short_name', 'legal_form', 'rccm', 'dfe', 'address', 'phone', 'email', 'signatory_name', 'signatory_title'] as const;

function toValues(identity: CompanyIdentity): FormValues {
    return Object.fromEntries(FIELDS.map((field) => [field, identity[field] ?? ''])) as FormValues;
}

function blankToNull(value: string): string | null {
    return value.trim() === '' ? null : value.trim();
}

/**
 * Fiche d'identité de l'organisation (02/12/2026), tenue par son Administrateur : raison sociale,
 * sigle, forme juridique, immatriculation, coordonnées, signataire et cachet. Reprise dans l'en-tête,
 * les e-mails et l'export du journal. Le code, le type et le quota restent au Super Administrateur.
 */
export function IdentityCard() {
    const toast = useToast();
    const queryClient = useQueryClient();
    const identity = useQuery({ queryKey: IDENTITY_KEY, queryFn: fetchOwnIdentity });
    const [serverError, setServerError] = useState<string | null>(null);
    const save = useMutation({ mutationFn: updateOwnIdentity });

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { errors, isDirty },
    } = useForm<FormValues>({ resolver: zodResolver(schema) });

    useEffect(() => {
        if (identity.data) reset(toValues(identity.data));
    }, [identity.data, reset]);

    const onSubmit = handleSubmit((values) => {
        setServerError(null);
        save.mutate(
            {
                name: values.name,
                short_name: blankToNull(values.short_name),
                legal_form: blankToNull(values.legal_form),
                rccm: blankToNull(values.rccm),
                dfe: blankToNull(values.dfe),
                address: blankToNull(values.address),
                phone: blankToNull(values.phone),
                email: blankToNull(values.email),
                signatory_name: blankToNull(values.signatory_name),
                signatory_title: blankToNull(values.signatory_title),
            },
            {
                onSuccess: (saved) => {
                    queryClient.setQueryData(IDENTITY_KEY, saved);
                    void queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY });
                    toast({ tone: 'success', title: 'Fiche d’identité enregistrée', message: saved.name });
                },
                onError: (error) => setServerError(applyServerErrors(error, setError, FIELDS)),
            },
        );
    });

    return (
        <section
            aria-label="Fiche d'identité de l'organisation"
            className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)] lg:col-span-2"
        >
            <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-3.5">
                <IdCard aria-hidden="true" className="size-4 text-or-brun" />
                <h2 className="text-[14.5px] font-bold">Fiche d’identité de l’organisation</h2>
                {identity.data && (
                    <span className="ml-auto text-[12px] text-ink-3">
                        Code {identity.data.code} · {identity.data.type_label}
                    </span>
                )}
            </div>
            <div className="p-4">
                {identity.isError && <FormAlert tone="error">{apiErrorMessage(identity.error)}</FormAlert>}
                {identity.isPending && (
                    <p className="py-4 text-center text-sm text-ink-3" role="status">
                        Chargement de la fiche d’identité
                    </p>
                )}
                {identity.data && (
                    <>
                        <p className="mb-3 text-[12.5px] text-ink-2">
                            Ces informations signent les e-mails envoyés par la GED et figurent en tête de l’export du journal. Le sigle
                            s’affiche dans la barre latérale. Le code, le type et le quota de stockage sont fixés par le Super Administrateur.
                        </p>
                        <form onSubmit={onSubmit} noValidate>
                            {serverError && <FormAlert tone="error">{serverError}</FormAlert>}
                            <div className="grid gap-x-3 sm:grid-cols-[1fr_180px]">
                                <IconInput label="Raison sociale *" icon={Building} error={errors.name?.message} {...register('name')} />
                                <IconInput label="Sigle" icon={BadgeCheck} placeholder="Ex. ACME" error={errors.short_name?.message} {...register('short_name')} />
                            </div>
                            <div className="grid gap-x-3 sm:grid-cols-3">
                                <IconInput label="Forme juridique" icon={Scale} placeholder="Ex. SARL" error={errors.legal_form?.message} {...register('legal_form')} />
                                <IconInput label="RCCM" icon={FileText} error={errors.rccm?.message} {...register('rccm')} />
                                <IconInput label="Numéro DFÉ" icon={Landmark} error={errors.dfe?.message} {...register('dfe')} />
                            </div>
                            <IconInput label="Adresse" icon={MapPin} placeholder="Commune, quartier, ville" error={errors.address?.message} {...register('address')} />
                            <div className="grid gap-x-3 sm:grid-cols-2">
                                <IconInput label="Téléphone" icon={Phone} error={errors.phone?.message} {...register('phone')} />
                                <IconInput label="E-mail" icon={Mail} type="email" error={errors.email?.message} {...register('email')} />
                            </div>
                            <div className="grid gap-x-3 sm:grid-cols-2">
                                <IconInput label="Signataire" icon={UserRound} placeholder="Nom et prénom" error={errors.signatory_name?.message} {...register('signatory_name')} />
                                <IconInput label="Fonction du signataire" icon={BadgeCheck} placeholder="Ex. Directeur général" error={errors.signatory_title?.message} {...register('signatory_title')} />
                            </div>
                            <div className="flex flex-wrap items-center justify-end gap-2">
                                {!isDirty && <span className="text-[12px] text-ink-3">Aucune modification en cours.</span>}
                                <Button type="submit" disabled={!isDirty} loading={save.isPending} icon={<Save aria-hidden="true" className="size-4" />}>
                                    Enregistrer la fiche
                                </Button>
                            </div>
                        </form>

                        <section aria-label="Cachet de l'organisation" className="mt-4 border-t border-line-soft pt-3.5">
                            <h3 className="mb-1 text-[13px] font-bold text-ebene">Cachet</h3>
                            <p className="mb-2.5 text-[12px] text-ink-3">
                                Conservé pour les documents générés par la GED. Il n’est visible que par les administrateurs.
                            </p>
                            <LogoUploader
                                noun="cachet"
                                currentUrl={identity.data.stamp_url}
                                onUpload={(file) => uploadOwnStamp(file)}
                                onRemove={() => removeOwnStamp()}
                                onChanged={(message) => {
                                    void queryClient.invalidateQueries({ queryKey: IDENTITY_KEY });
                                    toast({ tone: 'success', title: message });
                                }}
                            />
                        </section>
                    </>
                )}
            </div>
        </section>
    );
}
