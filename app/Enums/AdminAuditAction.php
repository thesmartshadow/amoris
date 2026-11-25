<?php

namespace App\Enums;

use Filament\Support\Contracts\HasLabel;

/** What happened to an admin account (P09, admin_audits). */
enum AdminAuditAction: string implements HasLabel
{
    case Created = 'created';
    case Updated = 'updated';
    case RoleChanged = 'role_changed';
    case PermissionsChanged = 'permissions_changed';
    case StaffRolePermissionsChanged = 'staff_role_permissions_changed';
    case Deleted = 'deleted';
    case MfaRequirementChanged = 'mfa_requirement_changed';
    case MfaEnabled = 'mfa_enabled';
    case MfaDisabled = 'mfa_disabled';
    case MfaRecoveryCodesRegenerated = 'mfa_recovery_codes_regenerated';
    case MfaRecoveryCodeUsed = 'mfa_recovery_code_used';
    case MfaReset = 'mfa_reset';
    case MfaChallengeFailed = 'mfa_challenge_failed';
    case SignInFailuresCapped = 'sign_in_failures_capped';
    case ProfileUpdated = 'profile_updated';
    case SignedIn = 'signed_in';
    case SignInFailed = 'sign_in_failed';
    case MfaEnrolmentCodeSent = 'mfa_enrolment_code_sent';
    case MfaEnrolmentCodeFailed = 'mfa_enrolment_code_failed';
    case DeviceRemembered = 'device_remembered';
    case SignedOutEverywhere = 'signed_out_everywhere';

    public function getLabel(): string
    {
        return __('admin.admin_audits.actions.'.$this->value);
    }
}
