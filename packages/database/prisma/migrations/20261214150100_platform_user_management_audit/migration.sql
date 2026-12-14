-- Dedicated audit actions for platform-admin user management (Users screen).
--
-- Suspending, blocking, reactivating, editing or deleting a user account
-- from the platform admin plane must be findable on its own in the audit
-- trail, not folded into a generic action.
ALTER TYPE "AuditAction" ADD VALUE 'USER_SUSPENDED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_BLOCKED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_REACTIVATED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_DELETED';
