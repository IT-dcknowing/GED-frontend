import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Mail, User as UserIcon, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { AdminUser } from '@/api/admin';
import type { Company } from '@/api/companies';
import { FormAlert } from '@/components/form/FormAlert';
import { IconInput } from '@/components/form/IconInput';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useCreateCompanyAdministrator } from '@/features/admin/companies/useCompaniesModule';
import { applyServerErrors } from '@/lib/serverErrors';

/** Même politique que le serveur (StrongPassword) : 10 à 64 caractères, majuscule, minuscule et chiffre. */
const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,64}$/;

const schema = z
    .object({
        name: z.string().trim().min(2, 'Saisissez le nom complet (2 caractères minimum).').max(255, 'Nom trop long.'),
        email: z.string().trim().min(1, 'Saisissez l’adresse e-mail.').pipe(z.email('Cette adresse e-mail n’est pas valide.')),
        mode: z.enum(['generate', 'define']),
        password: z.string(),
        password_confirmation: z.string(),
        must_change_password: z.boolean(),
    })
    .superRefine((values, ctx) => {
        if (values.mode !== 'define') return;
        if (!PASSWORD_RULE.test(values.password)) {
            ctx.addIssue({
                code: 'custom',
                path: ['password'],
                message: 'Au moins 10 caractères, avec une majuscule, une minuscule et un chiffre.',
            });
        } else if (values.password !== values.password_confirmation) {
            ctx.addIssue({ code: 'custom', path: ['password_confirmation'], message: 'Les deux mots de passe ne sont pas identiques.' });
        }
    });

type FormValues = z.infer<typeof schema>;

const FIELDS = ['name', 'email', 'password', 'password_confirmation', 'must_change_password'] as const;

type CompanyAdministratorDialogProps = {
    /** null : fenêtre fermée. */
    company: Company | null;
    onClose: () => void;
    /** Mot de passe généré à afficher une seule fois ; null s'il a été défini par le Super Administrateur. */
    onCreated: (user: AdminUser, temporaryPassword: string | null, mustChange: boolean) => void;
};

/**
 * Création de l'administrateur d'une compagnie par le Super Administrateur (décision M1), ouverte
 * aussitôt l'organisation créée. Identifiants initiaux (02/12/2026) : mot de passe généré ou défini,
 * changement à la première connexion exigé ou non (non exigé par défaut).
 */
export function CompanyAdministratorDialog({ company, onClose, onCreated }: CompanyAdministratorDialogProps) {
    const mutation = useCreateCompanyAdministrator();
    const [serverError, setServerError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        watch,
        formState: { errors },
    } = useForm<FormValues>({ resolver: zodResolver(schema) });

    useEffect(() => {
        if (!company) return;
        setServerError(null);
        reset({ name: '', email: '', mode: 'generate', password: '', password_confirmation: '', must_change_password: false });
    }, [company, reset]);

    const mode = watch('mode');

    const onSubmit = handleSubmit((values) => {
        if (!company) return;
        setServerError(null);
        mutation.mutate(
            {
                companyId: company.id,
                payload: {
                    name: values.name,
                    email: values.email,
                    must_change_password: values.must_change_password,
                    ...(values.mode === 'define' ? { password: values.password, password_confirmation: values.password_confirmation } : {}),
                },
            },
            {
                onSuccess: ({ user, temporaryPassword }) => onCreated(user, temporaryPassword, values.must_change_password),
                onError: (error) => setServerError(applyServerErrors(error, setError, FIELDS)),
            },
        );
    });

    return (
        <Modal
            open={company !== null}
            onClose={onClose}
            icon={UserPlus}
            tone="gold"
            title="Ajouter un administrateur"
            subtitle={company ? `${company.code} · ${company.name}` : undefined}
            note="Action journalisée, sans le mot de passe."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Annuler
                    </Button>
                    <Button type="submit" form="company-admin-form" loading={mutation.isPending} icon={<UserPlus aria-hidden="true" className="size-4" />}>
                        Créer l’administrateur
                    </Button>
                </>
            }
        >
            <form id="company-admin-form" onSubmit={onSubmit} noValidate>
                {serverError && <FormAlert tone="error">{serverError}</FormAlert>}
                <FormAlert tone="info">
                    L’administrateur gère les comptes, les services ou départements, les référentiels et la fiche d’identité de son
                    organisation. En cas d’oubli, il réinitialise son mot de passe par « Mot de passe oublié ».
                </FormAlert>
                <div className="grid gap-x-3 sm:grid-cols-2">
                    <IconInput label="Nom complet *" icon={UserIcon} autoComplete="off" data-autofocus error={errors.name?.message} {...register('name')} />
                    <IconInput label="Adresse e-mail professionnelle *" icon={Mail} type="email" autoComplete="off" error={errors.email?.message} {...register('email')} />
                </div>

                <fieldset className="mb-3">
                    <legend className="mb-[5px] text-xs font-semibold text-ink-2">Mot de passe initial</legend>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                        {(
                            [
                                ['generate', 'Générer un mot de passe', 'Affiché une seule fois après la création, à transmettre par un moyen sûr.'],
                                ['define', 'Définir le mot de passe', 'Vous le saisissez ici ; il n’est ni affiché ni enregistré en clair.'],
                            ] as const
                        ).map(([value, label, description]) => (
                            <label
                                key={value}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-[13px] hover:border-contour ${mode === value ? 'border-or bg-sable' : 'border-line-soft bg-white'}`}
                            >
                                <input type="radio" value={value} className="mt-0.5 size-4 accent-or" {...register('mode')} />
                                <span>
                                    <span className="block font-semibold text-ink">{label}</span>
                                    <span className="block text-[12px] leading-snug text-ink-3">{description}</span>
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                {mode === 'define' && (
                    <div className="grid gap-x-3 sm:grid-cols-2">
                        <IconInput label="Mot de passe *" icon={KeyRound} type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
                        <IconInput
                            label="Confirmation *"
                            icon={KeyRound}
                            type="password"
                            autoComplete="new-password"
                            error={errors.password_confirmation?.message}
                            {...register('password_confirmation')}
                        />
                    </div>
                )}

                <label className="flex items-start gap-2.5 text-[13px] text-ink-2">
                    <input type="checkbox" className="mt-0.5 size-4 accent-or" {...register('must_change_password')} />
                    <span>
                        Exiger un changement de mot de passe à la première connexion
                        <span className="block text-[12px] text-ink-3">Recommandé si le mot de passe est transmis à un tiers.</span>
                    </span>
                </label>
            </form>
        </Modal>
    );
}
