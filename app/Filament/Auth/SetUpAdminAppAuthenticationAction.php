<?php

namespace App\Filament\Auth;

use App\Domain\Auth\MfaEnrolmentCode;
use App\Models\Admin;
use Closure;
use Filament\Actions\Action;
use Filament\Actions\Contracts\HasActions;
use Filament\Auth\MultiFactor\App\AppAuthentication;
use Filament\Facades\Filament;
use Filament\Forms\Components\OneTimeCodeInput;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Flex;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Image;
use Filament\Schemas\Components\Text;
use Filament\Schemas\Components\UnorderedList;
use Filament\Schemas\Components\Wizard;
use Filament\Schemas\Components\Wizard\Step;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Schemas\Schema;
use Filament\Support\Enums\FontFamily;
use Filament\Support\Enums\FontWeight;
use Filament\Support\Enums\TextSize;
use Filament\Support\Enums\Width;
use Filament\Support\Facades\FilamentIcon;
use Filament\Support\Icons\Heroicon;
use Filament\View\PanelsIconAlias;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Js;
use Illuminate\Validation\ValidationException;
use LogicException;
use SensitiveParameter;

/**
 * P10a: Filament's SetUpAppAuthenticationAction (filament/filament v5.11.1, copied — keep in step
 * when Filament is updated) with one step in front: the one-time code e-mailed to the account's own
 * address (MfaEnrolmentCode). The QR step and the recovery codes are unchanged. The code is checked
 * (not used) when a step is validated and used up together with the secret in action(), under the
 * account's lock; Admin::saveAppAuthenticationSecret refuses any secret without it.
 */
final class SetUpAdminAppAuthenticationAction
{
    public static function make(AppAuthentication $appAuthentication): Action
    {
        $codes = app(MfaEnrolmentCode::class);

        $rateLimitAuthenticationAttempt = static function (string $statePath): void {
            $rateLimitingKey = 'filament:auth:set_up_app_authentication:rate_limit:'.Filament::getUserScopedAuthIdentifier();

            if (RateLimiter::tooManyAttempts($rateLimitingKey, maxAttempts: 5)) {
                throw ValidationException::withMessages([
                    $statePath => __('filament-panels::auth/multi-factor/app/actions/set-up.modal.form.code.messages.rate_limited'),
                ]);
            }

            RateLimiter::hit($rateLimitingKey);
        };

        $getInput = static function (Schema $schema, string $key): Component {
            $input = $schema->getComponent($key);

            if (! $input instanceof Component) {
                throw new LogicException("The [{$key}] input could not be found in the app authentication setup schema.");
            }

            return $input;
        };

        $admin = static function (): Admin {
            $user = Filament::auth()->user();

            if (! $user instanceof Admin) {
                throw new LogicException('Only admin accounts set up an authenticator app.');
            }

            return $user;
        };

        $passwordInput = TextInput::make('password')
            ->label(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.form.password.label'))
            ->validationAttribute(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.form.password.validation_attribute'))
            ->currentPassword(guard: Filament::getAuthGuard())
            ->password()
            ->revealable(Filament::arePasswordsRevealable())
            ->required()
            ->dehydrated(false);

        $emailCodeInput = OneTimeCodeInput::make('emailCode')
            ->label(__('admin.mfa_enrolment.code_label'))
            ->validationAttribute(__('admin.mfa_enrolment.code_label'))
            ->belowContent(Action::make('resendEnrolmentCode')
                ->label(__('admin.mfa_enrolment.resend'))
                ->link()
                ->action(function () use ($codes, $admin): void {
                    self::notifyDelivery($codes->send($admin()));
                }))
            ->required()
            ->rule(function () use ($codes, $admin): Closure {
                return function (string $attribute, #[SensitiveParameter] mixed $value, Closure $fail) use ($codes, $admin): void {
                    if (is_string($value) && $codes->check($admin(), $value)) {
                        return;
                    }

                    $fail(__('admin.mfa_enrolment.invalid', ['max' => MfaEnrolmentCode::MAX_ATTEMPTS]));
                };
            });

        return Action::make('setUpAppAuthentication')
            ->label(__('filament-panels::auth/multi-factor/app/actions/set-up.label'))
            ->color('primary')
            ->icon(FilamentIcon::resolve(PanelsIconAlias::AUTH_MULTI_FACTOR_APP_ACTIONS_SET_UP) ?? Heroicon::LockClosed)
            ->link()
            ->mountUsing(function (HasActions $livewire, Schema $schema) use ($appAuthentication, $codes, $admin): void {
                $schema->fill();

                $livewire->mergeMountedActionArguments([
                    'encrypted' => encrypt([
                        'secret' => $appAuthentication->generateSecret(),
                        ...($appAuthentication->isRecoverable()
                            ? ['recoveryCodes' => $appAuthentication->generateRecoveryCodes()]
                            : []),
                        'userKey' => Filament::getUserScopedAuthIdentifier(),
                    ]),
                ]);

                $delivery = $codes->sendUnlessValid($admin());

                if ($delivery !== 'valid') {
                    self::notifyDelivery($delivery);
                }
            })
            ->modalWidth(Width::Large)
            ->closeModalByClickingAway(false)
            ->closeModalByEscaping(false)
            ->modalIcon(FilamentIcon::resolve(PanelsIconAlias::AUTH_MULTI_FACTOR_APP_ACTIONS_SET_UP_MODAL) ?? Heroicon::OutlinedLockClosed)
            ->modalIconColor('primary')
            ->modalHeading(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.heading'))
            ->modalDescription(new HtmlString(Blade::render(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.description'))))
            ->modifyWizardUsing(fn (Wizard $wizard) => $wizard->hiddenHeader())
            ->steps(fn (Action $action): array => [
                Step::make('email')
                    ->beforeValidation(fn (Step $component) => $rateLimitAuthenticationAttempt($getInput($component->getChildSchema(), 'emailCode')->getStatePath()))
                    ->schema([
                        Text::make(fn (): string => __('admin.mfa_enrolment.instruction', [
                            'email' => self::maskEmail($admin()->email),
                            'minutes' => MfaEnrolmentCode::TTL_MINUTES,
                        ]))->color('neutral'),
                        $emailCodeInput,
                    ]),
                Step::make('app')
                    ->beforeValidation(fn (Step $component) => $rateLimitAuthenticationAttempt($getInput($component->getChildSchema(), 'password')->getStatePath()))
                    ->schema([
                        Group::make([
                            Text::make(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.content.qr_code.instruction'))
                                ->color('neutral'),
                            Image::make(
                                url: fn (): string => $appAuthentication->generateQrCodeDataUri(decrypt($action->getArguments()['encrypted'])['secret']),
                                alt: __('filament-panels::auth/multi-factor/app/actions/set-up.modal.content.qr_code.alt'),
                            )
                                ->imageHeight('12rem')
                                ->alignCenter(),
                            Flex::make([
                                Text::make(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.content.text_code.instruction'))
                                    ->color('neutral')
                                    ->grow(false),
                                Text::make(fn (): string => decrypt($action->getArguments()['encrypted'])['secret'])
                                    ->fontFamily(FontFamily::Mono)
                                    ->color('neutral')
                                    ->copyable()
                                    ->copyMessage(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.content.text_code.messages.copied'))
                                    ->grow(false),
                            ])->from('sm'),
                        ])
                            ->dense(),
                        OneTimeCodeInput::make('code')
                            ->label(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.form.code.label'))
                            ->belowContent(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.form.code.below_content'))
                            ->validationAttribute(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.form.code.validation_attribute'))
                            ->required()
                            ->rule(function () use ($action, $appAuthentication): Closure {
                                return function (string $attribute, #[SensitiveParameter] $value, Closure $fail) use ($action, $appAuthentication): void {
                                    if ($appAuthentication->verifyCode($value, decrypt($action->getArguments()['encrypted'])['secret'])) {
                                        return;
                                    }

                                    $fail(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.form.code.messages.invalid'));
                                };
                            }),
                        $passwordInput,
                    ]),
                Step::make('recovery')
                    ->schema([
                        Text::make(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.content.recovery_codes.instruction'))
                            ->weight(FontWeight::Bold)
                            ->color('neutral'),
                        UnorderedList::make(fn (): array => array_map(
                            fn (string $recoveryCode): Component => Text::make($recoveryCode)
                                ->fontFamily(FontFamily::Mono)
                                ->size(TextSize::ExtraSmall)
                                ->color('neutral'),
                            decrypt($action->getArguments()['encrypted'] ?? encrypt([]))['recoveryCodes'] ?? [],
                        ))
                            ->size(TextSize::ExtraSmall),
                        Text::make(function () use ($action): Htmlable {
                            $recoveryCodes = decrypt($action->getArguments()['encrypted'])['recoveryCodes'];

                            return new HtmlString(
                                __('filament-panels::auth/multi-factor/recovery-codes-modal-content.actions.0').
                                ' '.
                                Action::make('copy')
                                    ->label(__('filament-panels::auth/multi-factor/recovery-codes-modal-content.actions.copy.label'))
                                    ->link()
                                    ->alpineClickHandler('
                                                    window.navigator.clipboard.writeText('.Js::from(implode(PHP_EOL, $recoveryCodes)).')
                                                    $tooltip('.Js::from(__('filament-panels::auth/multi-factor/recovery-codes-modal-content.messages.copied')).', {
                                                        theme: $store.theme,
                                                    })
                                                ')
                                    ->toHtml().
                                ' '.
                                __('filament-panels::auth/multi-factor/recovery-codes-modal-content.actions.1').
                                ' '.
                                Action::make('download')
                                    ->label(__('filament-panels::auth/multi-factor/recovery-codes-modal-content.actions.download.label'))
                                    ->link()
                                    ->url('data:application/octet-stream,'.urlencode(implode(PHP_EOL, $recoveryCodes)))
                                    ->extraAttributes(['download' => 'recovery-codes.txt'])
                                    ->toHtml().
                                ' '.
                                __('filament-panels::auth/multi-factor/recovery-codes-modal-content.actions.2')
                            );
                        }),
                    ])
                    ->visible($appAuthentication->isRecoverable()),
            ])
            ->beforeFormValidated(function (HasActions&HasSchemas $livewire) use ($getInput, $rateLimitAuthenticationAttempt): void {
                $mountedActionSchemaName = $livewire->getMountedActionSchemaName();
                $mountedActionSchema = $mountedActionSchemaName === null ? null : $livewire->getSchema($mountedActionSchemaName);

                if ($mountedActionSchema === null) {
                    throw new LogicException('The mounted app authentication setup schema could not be found.');
                }

                $rateLimitAuthenticationAttempt($getInput($mountedActionSchema, 'password')->getStatePath());
            })
            ->modalSubmitAction(fn (Action $action) => $action
                ->label(__('filament-panels::auth/multi-factor/app/actions/set-up.modal.actions.submit.label')))
            ->action(function (array $arguments, array $data) use ($appAuthentication, $codes, $admin): void {
                $user = $admin();

                $encrypted = decrypt($arguments['encrypted']);

                if (Filament::getUserScopedAuthIdentifier($user) !== $encrypted['userKey']) {
                    // Avoid encrypted arguments being passed between users by verifying that the authenticated
                    // user is the same as the user that the encrypted arguments were issued for.
                    return;
                }

                $emailCode = is_string($data['emailCode'] ?? null) ? $data['emailCode'] : '';

                DB::transaction(function () use ($appAuthentication, $codes, $emailCode, $encrypted, $user): void {
                    // used up here, together with the secret: the same code never binds a second app
                    if (! $codes->consume($user, $emailCode)) {
                        throw ValidationException::withMessages([
                            'emailCode' => __('admin.mfa_enrolment.invalid', ['max' => MfaEnrolmentCode::MAX_ATTEMPTS]),
                        ]);
                    }

                    $appAuthentication->saveSecret($user, $encrypted['secret']);

                    if ($appAuthentication->isRecoverable()) {
                        $appAuthentication->saveRecoveryCodes($user, $encrypted['recoveryCodes']);
                    }
                });

                Notification::make()
                    ->title(__('filament-panels::auth/multi-factor/app/actions/set-up.notifications.enabled.title'))
                    ->success()
                    ->icon(FilamentIcon::resolve(PanelsIconAlias::AUTH_MULTI_FACTOR_APP_ACTIONS_SET_UP_NOTIFICATION) ?? Heroicon::OutlinedLockClosed)
                    ->send();
            })
            ->rateLimit(5);
    }

    /**
     * @param  'sent'|'throttled'|'failed'  $delivery
     */
    private static function notifyDelivery(string $delivery): void
    {
        $notification = Notification::make()->title(__('admin.mfa_enrolment.delivery.'.$delivery, ['seconds' => MfaEnrolmentCode::RESEND_AFTER_SECONDS]));

        ($delivery === 'sent' ? $notification->success() : $notification->danger())->send();
    }

    /** n•••@example.com — enough to recognise the address on a shared screen. */
    private static function maskEmail(string $email): string
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');

        return mb_substr($local, 0, 1).'•••@'.$domain;
    }
}
