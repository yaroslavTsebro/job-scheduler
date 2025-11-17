import {
  AbilityBuilder,
  createMongoAbility,
  MongoAbility,
  ExtractSubjectType,
  InferSubjects,
} from '@casl/ability';
import { Injectable } from '@nestjs/common';
import { User, Job, Campaign, AuditLog, Role } from '@prisma/client';

type Subjects =
  | InferSubjects<typeof User | typeof Job | typeof Campaign | typeof AuditLog>
  | 'all';

export type Action = 'manage' | 'create' | 'read' | 'update' | 'delete';

export type AppAbility = MongoAbility<[Action, Subjects]>;

interface UserContext {
  id: string;
  role: Role;
}

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: UserContext): AppAbility {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

    switch (user.role) {
      case 'ADMIN':
        can('manage', 'all');
        break;

      case 'MANAGER':
        can('read', 'User');
        can('create', 'Job');
        can('read', 'Job');
        can('update', 'Job', { userId: user.id });
        can('delete', 'Job', { userId: user.id });
        can('manage', 'Campaign', { userId: user.id });
        can('read', 'AuditLog', { userId: user.id });
        break;

      case 'USER':
        can('read', 'User', { id: user.id });
        can('update', 'User', { id: user.id });
        can('create', 'Job');
        can('read', 'Job', { userId: user.id });
        can('update', 'Job', { userId: user.id, status: 'PENDING' });
        can('delete', 'Job', { userId: user.id, status: 'PENDING' });
        can('create', 'Campaign');
        can('read', 'Campaign', { userId: user.id });
        can('update', 'Campaign', { userId: user.id });
        can('delete', 'Campaign', { userId: user.id });
        cannot('read', 'AuditLog');
        break;
    }

    return build({
      detectSubjectType: (item) =>
        item.constructor as ExtractSubjectType<Subjects>,
    });
  }
}
