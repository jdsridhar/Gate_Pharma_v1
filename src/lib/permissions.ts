import type { SystemRole, PermissionKey, RoleDefinition } from './types';
export const ORDERED_ROLES: SystemRole[] = ['SUPER_ADMIN', 'EDUCATOR', 'INSTITUTION_ADMIN', 'STUDENT'];
const base: PermissionKey[] = ['practice:take', 'analytics:view'];
export const ROLE_DEFINITIONS: Record<string, RoleDefinition> = {
  SUPER_ADMIN: { name: 'SUPER_ADMIN', label: 'Super Admin', description: 'Manage institutions, accounts, content and assignments.', badgeColor: 'bg-rose-100 text-rose-800', permissions: [...base, 'questions:create', 'questions:edit', 'questions:review', 'questions:publish', 'questions:delete', 'batches:manage', 'tests:assign', 'users:read', 'users:manage', 'roles:assign', 'audit:read', 'institution:manage'] },
  EDUCATOR: { name: 'EDUCATOR', label: 'Educator', description: 'Author, review and publish questions; assign tests within your institution.', badgeColor: 'bg-indigo-100 text-indigo-800', permissions: [...base, 'questions:create', 'questions:edit', 'questions:review', 'questions:publish', 'batches:manage', 'tests:assign', 'users:read'] },
  INSTITUTION_ADMIN: { name: 'INSTITUTION_ADMIN', label: 'Institution Admin', description: 'Manage your institution’s students and batches.', badgeColor: 'bg-purple-100 text-purple-800', permissions: [...base, 'batches:manage', 'users:read', 'users:manage', 'institution:manage'] },
  STUDENT: { name: 'STUDENT', label: 'Student', description: 'Practice and review your own progress.', badgeColor: 'bg-emerald-100 text-emerald-800', permissions: base },
};
export function normalizeRole(role?: string | null): SystemRole {
  if (['CONTENT_AUTHOR', 'REVIEWER'].includes(role || '')) return 'EDUCATOR';
  return ORDERED_ROLES.includes(role as SystemRole) ? role as SystemRole : 'STUDENT';
}
export function getRoleDefinition(role?: string | null): RoleDefinition { return ROLE_DEFINITIONS[normalizeRole(role)]; }
export function hasPermission(role: SystemRole, permission: PermissionKey): boolean { return getRoleDefinition(role).permissions.includes(permission); }
