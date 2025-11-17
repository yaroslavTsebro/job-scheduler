import { AbilityBuilder, createMongoAbility, MongoAbility } from '@casl/ability';
import { Injectable } from '@nestjs/common';

type Subjects = 'User' | 'Job' | 'Campaign' | 'AuditLog' | 'all';

export type Action = 'manage' | 'create' | 'read' | 'update' | 'delete';

export type AppAbility = MongoAbility<[Action, Subjects]>;

type Role = 'ADMIN' | 'MANAGER' | 'USER';

interface UserContext {
  id: string;
  role: Role;
}

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: UserContext): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

    switch (user.role) {
      case 'ADMIN':
        can('manage', 'all');
        break;

      case 'MANAGER':
        can('read', 'User');
        can('create', 'Job');
        can('read', 'Job');
        can('update', 'Job');
        can('delete', 'Job');
        can('manage', 'Campaign');
        can('read', 'AuditLog');
        break;

      case 'USER':
        can('read', 'User');
        can('update', 'User');
        can('create', 'Job');
        can('read', 'Job');
        can('update', 'Job');
        can('delete', 'Job');
        can('create', 'Campaign');
        can('read', 'Campaign');
        can('update', 'Campaign');
        can('delete', 'Campaign');
        break;
    }

    return build();
  }
}
