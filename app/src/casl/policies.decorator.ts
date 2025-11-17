import { SetMetadata } from '@nestjs/common';
import { AppAbility, Action } from './casl-ability.factory';

export interface IPolicyHandler {
  handle(ability: AppAbility): boolean;
}

type PolicyHandlerCallback = (ability: AppAbility) => boolean;

export type PolicyHandler = IPolicyHandler | PolicyHandlerCallback;

export const CHECK_POLICIES_KEY = 'check_policy';
export const CheckPolicies = (...handlers: PolicyHandler[]) =>
  SetMetadata(CHECK_POLICIES_KEY, handlers);

export class ReadJobPolicyHandler implements IPolicyHandler {
  handle(ability: AppAbility): boolean {
    return ability.can('read', 'Job');
  }
}

export class CreateJobPolicyHandler implements IPolicyHandler {
  handle(ability: AppAbility): boolean {
    return ability.can('create', 'Job');
  }
}

export class UpdateJobPolicyHandler implements IPolicyHandler {
  handle(ability: AppAbility): boolean {
    return ability.can('update', 'Job');
  }
}

export class DeleteJobPolicyHandler implements IPolicyHandler {
  handle(ability: AppAbility): boolean {
    return ability.can('delete', 'Job');
  }
}

export class ManageCampaignPolicyHandler implements IPolicyHandler {
  handle(ability: AppAbility): boolean {
    return ability.can('manage', 'Campaign');
  }
}

export class ReadAuditLogPolicyHandler implements IPolicyHandler {
  handle(ability: AppAbility): boolean {
    return ability.can('read', 'AuditLog');
  }
}
