---
title: Admin
description: Admin console screens, role-based permissions, user search and detail with moderation history.
order: 26
depends_on: ['heart-flint/moderation']
---

# Admin

Lives in `apps/web` under `/admin`, same Nuxt app as the member web. Phase: 🟢 MVP.
The metrics dashboard (DAU, matches, messages, revenue) is ⏳ Later.

## Sign-in and sessions

Admin accounts are specified in [Accounts](/specs/heart-flint/accounts#admin-accounts)
(ACC-80 to ACC-85): separate table and token type, no self sign-up, email +
password (≥ 12 characters), mandatory TOTP with recovery codes, lock after 5
failures, access token 15 min, refresh 12 h absolute. Roles are `moderator` and
`admin`. Added here:

| Rule | Value |
|---|---|
| ADM-1 | A member token cannot call `admin_*` operations and an admin token cannot call member operations (ACC-84). |
| ADM-2 | `/admin` is `noindex`. Every `admin_*` operation is guarded on the server regardless of what the UI hides. |
| ADM-3 | Creating, changing the role of, or removing an admin requires `admin:write` and is audited (ACC-85). |

## Roles and permissions (RBAC)

Permissions are `resource:action`. An admin has exactly one role.

| Permission | `moderator` | `admin` |
|---|:-:|:-:|
| `user:read` (search, detail, status) | ✅ | ✅ |
| `user:read_private` (email, identities, devices, IP, birthday) | – | ✅ |
| `report:read` / `report:resolve` | ✅ | ✅ |
| `photo:review` | ✅ | ✅ |
| `flag:review` | ✅ | ✅ |
| `evidence:read` (chat snapshots) | ✅ | ✅ |
| `user:warn` / `user:suspend` / `content:clear` | ✅ | ✅ |
| `user:ban` / `user:restore` | – | ✅ |
| `ban_list:read` | ✅ | ✅ |
| `ban_list:write` | – | ✅ |
| `support:read` / `support:reply` | ✅ | ✅ |
| `subscription:read` | ✅ | ✅ |
| `audit:read` | – | ✅ |
| `app_config:write` (versions, maintenance, legal) | – | ✅ |
| `admin:write` (manage admins, change a birthday per P1.3) | – | ✅ |

| Rule | Value |
|---|---|
| ADM-4 | A moderator can **suspend** but not **ban**: proposing a ban marks the case `escalated`, and it appears in the Admin queue. |
| ADM-5 | An admin cannot change their own role or be the target of a moderation action. |
| ADM-6 | A denied attempt returns `FORBIDDEN` and is written to the audit log as `permission_denied`. |
| ADM-7 | The UI hides what a role can't do; the server check is authoritative. |

## Screens

| Route | Screen | Permission |
|---|---|---|
| `/admin` | Home: counts of open items per queue, oldest item age, my claimed items | any admin |
| `/admin/reports` | Report queue: filter by reason, priority, status; claim, open | `report:read` |
| `/admin/reports/:id` | Report case: reporter, target, reasons, notes, evidence, target profile and history, actions | `report:read` |
| `/admin/photos` | Photo review queue as a grid with labels and confidence; approve/reject in one key press | `photo:review` |
| `/admin/flags` | Flags (bots, repeated rejections) | `flag:review` |
| `/admin/users` | Search | `user:read` |
| `/admin/users/:id` | User detail | `user:read` |
| `/admin/ban-list` | List, add, remove entries | `ban_list:read` |
| `/admin/audit` | Audit log with filters (actor, action, target, date) | `audit:read` |
| `/admin/support` | Support tickets, reply by email | `support:read` |
| `/admin/config` | Min versions, maintenance, legal document versions | `app_config:write` |
| `/admin/admins` | Admin accounts and roles | `admin:write` |

## User search

| Rule | Value |
|---|---|
| ADM-8 | Search by exact: member id, email, first name (prefix), Google/Apple subject, report id. Email and subject search need `user:read_private`. |
| ADM-9 | Filters: status (`onboarding`, `active`, `paused`, `hidden`, `suspended`, `banned`, `deleted`), tier (`free`, `plus`, `gold`), has open report, flagged. |
| ADM-10 | Results are paged (25), sorted by newest. Deleted accounts appear with a "deleted" mark and no content, only their moderation history. |

## User detail

Sections:

1. **Profile**: photos (with status), bio, age (birthday needs `user:read_private`), gender, city, language, joined date, last active.
2. **Status**: current state and when it ends; active sanctions.
3. **Account** (`user:read_private`): email, linked Google/Apple identities, devices and sessions, sign-up IP.
4. **Subscription**: tier, store, renewal, status ([Subscriptions](/specs/heart-flint/subscriptions)).
5. **Activity counters**: swipes, like ratio, matches, messages sent, reports made/received, blocks made/received.
6. **Moderation history**: a chronological list of reports received (reason, outcome), reports made, photo rejections, warnings, suspensions, bans, restores, and who did it. Built from the [audit log](/specs/heart-flint/moderation#audit-log) and reports.
7. **Actions** (by permission): warn, suspend N days, ban, restore, clear bio, reject photo, add to ban list.

| Rule | Value |
|---|---|
| ADM-11 | Opening the evidence of a report or a chat snapshot is an explicit click and is logged (`evidence_viewed`, [Moderation](/specs/heart-flint/moderation) MOD-27). |
| ADM-12 | Admins have no way to read a conversation that has no report attached; there is no "browse all chats" screen. |
| ADM-13 | Action forms require the reason and note from [Moderation](/specs/heart-flint/moderation#actions) MOD-16 and show a confirm step stating the effect ("This ends sessions and hides the profile"). |
| ADM-14 | Optimistic locking: if the case changed since it was opened (another moderator acted), the action fails with `CONFLICT` and reloads. |

## Acceptance

1. A moderator cannot see the ban button; calling `ban` as a moderator returns `FORBIDDEN` and writes a `permission_denied` audit entry.
2. A Moderator suspending for 7 days works; banning is rejected and can only be escalated.
3. Sign-in to `/admin` requires TOTP; a member JWT cannot call any `admin_*` operation.
4. User detail shows every report, sanction and the acting admin for the member.
5. A moderator searching by email returns `FORBIDDEN`.
