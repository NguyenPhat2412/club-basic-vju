# VJU Club Management System — Swagger / OpenAPI Inventory (322 Endpoints)

The backend assigned to this system is `backend/springboot` (Spring Boot 4.1.1 / Java 21 / PostgreSQL 16).

## Live Swagger & OpenAPI URLs

| Environment | Swagger UI | OpenAPI 3.1 JSON | Static OpenAPI YAML | Runtime API Catalog |
|---|---|---|---|---|
| **Production (HTTPS)** | `https://api.vju-club.all1.vn/swagger-ui.html` | `https://api.vju-club.all1.vn/v3/api-docs` | `https://api.vju-club.all1.vn/api-docs/phase1.yaml` | `https://api.vju-club.all1.vn/api/v1/api-catalog` |
| **Staging (HTTPS)** | `https://staging.vju-club.all1.vn/swagger-ui.html` | `https://staging.vju-club.all1.vn/v3/api-docs` | `https://staging.vju-club.all1.vn/api-docs/phase1.yaml` | `https://staging.vju-club.all1.vn/api/v1/api-catalog` |
| **Local Development** | `http://localhost:8080/swagger-ui.html` | `http://localhost:8080/v3/api-docs` | `http://localhost:8080/api-docs/phase1.yaml` | `http://localhost:8080/api/v1/api-catalog` |

- **Source catalog:** [`docs/api/catalog.yml`](catalog.yml) (synced with `backend/springboot/src/main/resources/api/catalog.yml`)
- **Source OpenAPI contract:** [`docs/api/openapi.yaml`](openapi.yaml) (synced with `backend/springboot/src/main/resources/api/phase1-openapi.yaml`)
- **All 322 endpoints** across **30 modules** are marked `IMPLEMENTED` and verified by automated PostgreSQL integration tests and static OpenAPI 3.1 contract checks (`16/16 Pass`).

## Authentication, Realtime WebSocket & Conventions

- **Authentication:** Send the `CLUB_SESSION` HttpOnly session cookie (plus `X-XSRF-TOKEN` header matching the `XSRF-TOKEN` cookie on unsafe methods `POST/PUT/PATCH/DELETE`) for all protected routes (`PUBLIC` routes do not require a session; `AUTHENTICATED` routes require an active logged-in session). See [ADR-001](../decisions/ADR-001-postgresql-stateful-sessions-and-csrf.md).
- **STOMP over WebSocket (Realtime Chat):** Connect to `/ws/chat` with an active `CLUB_SESSION` cookie, subscribe to `/topic/channels/{channelId}` for live messages, media attachments, read receipts, and pin/unpin events, and publish messages to `/app/channels/{channelId}/send`. Media streams support `HTTP Range` (`206 Partial Content`) via `GET /api/v1/chat-attachments/{attachmentId}/stream`. See [ADR-005](../decisions/ADR-005-realtime-stomp-chat-and-three-tier-document-vault.md).
- **Pagination:** List endpoints use `offset` (default `0`) and `limit` (default `20`, max `100`) and return `{ items, total, offset, limit }` (chat message history additionally supports cursor pagination via `before`).
- **Error Format:** RFC 7807 Problem Details (`application/problem+json`) with a stable `code` property.
- **Contract verification:**
  ```bash
  python3 -m unittest discover -s docs/api/tests -v
  ```

---

## Complete Swagger API Endpoint List (322 Endpoints)

| # | Module | Operation ID | Method | Path | Permission / Auth | Summary | Status |
|---:|---|---|---|---|---|---|---|
| 1 | `system` | `system.apiCatalog` | **GET** | `/api/v1/api-catalog` | `PUBLIC` | List API catalog | `IMPLEMENTED` |
| 2 | `authentication` | `auth.login` | **POST** | `/api/v1/auth/login` | `PUBLIC` | Login | `IMPLEMENTED` |
| 3 | `authentication` | `auth.register` | **POST** | `/api/v1/auth/register` | `PUBLIC` | Self-register a student or member account | `IMPLEMENTED` |
| 4 | `authentication` | `auth.google` | **POST** | `/api/v1/auth/google` | `PUBLIC` | Sign in with a school Google account | `IMPLEMENTED` |
| 5 | `authentication` | `auth.google_config` | **GET** | `/api/v1/auth/google/config` | `PUBLIC` | Google sign-in settings for the login page | `IMPLEMENTED` |
| 6 | `authentication` | `auth.forgotPassword` | **POST** | `/api/v1/auth/forgot-password` | `PUBLIC` | Request a 6-digit OTP password reset code via email | `IMPLEMENTED` |
| 7 | `authentication` | `auth.resetPassword` | **POST** | `/api/v1/auth/reset-password` | `PUBLIC` | Verify 6-digit OTP and set a new password | `IMPLEMENTED` |
| 8 | `authentication` | `auth.logout` | **POST** | `/api/v1/auth/logout` | `AUTHENTICATED` | Logout | `IMPLEMENTED` |
| 9 | `authentication` | `auth.csrf` | **GET** | `/api/v1/auth/csrf` | `PUBLIC` | Get CSRF cookie | `IMPLEMENTED` |
| 10 | `authentication` | `auth.me` | **GET** | `/api/v1/auth/me` | `AUTHENTICATED` | Get current account | `IMPLEMENTED` |
| 11 | `user-management` | `user.create` | **POST** | `/api/v1/users` | `user.create` | Create account (admin) | `IMPLEMENTED` |
| 12 | `user-profile` | `user.me` | **GET** | `/api/v1/users/me` | `AUTHENTICATED` | Get current profile | `IMPLEMENTED` |
| 13 | `user-profile` | `user.updateMe` | **PATCH** | `/api/v1/users/me` | `AUTHENTICATED` | Update current profile | `IMPLEMENTED` |
| 14 | `user-profile` | `user.list` | **GET** | `/api/v1/users` | `user.view` | List users | `IMPLEMENTED` |
| 15 | `user-profile` | `user.get` | **GET** | `/api/v1/users/{userId}` | `user.view` | Get user | `IMPLEMENTED` |
| 16 | `user-management` | `user.reset_password` | **PATCH** | `/api/v1/users/{userId}/password` | `user.reset_password` | Reset a user password (admin) | `IMPLEMENTED` |
| 17 | `user-profile` | `user.status` | **PATCH** | `/api/v1/users/{userId}/status` | `user.active \| user.inactive` | Update user status | `IMPLEMENTED` |
| 18 | `user-profile` | `user.uploadMyAvatar` | **POST** | `/api/v1/users/me/avatar` | `AUTHENTICATED` | Upload my avatar | `IMPLEMENTED` |
| 19 | `user-profile` | `user.uploadAvatar` | **POST** | `/api/v1/users/{userId}/avatar` | `user.update` | Upload avatar for a user | `IMPLEMENTED` |
| 20 | `club` | `club.listPublic` | **GET** | `/api/v1/public/clubs` | `PUBLIC` | List active clubs publicly | `IMPLEMENTED` |
| 21 | `club` | `club.listPublicCategories` | **GET** | `/api/v1/public/clubs/categories` | `PUBLIC` | List distinct active club categories publicly | `IMPLEMENTED` |
| 22 | `club` | `club.getPublic` | **GET** | `/api/v1/public/clubs/{clubId}` | `PUBLIC` | Get active club publicly | `IMPLEMENTED` |
| 23 | `club` | `club.publicLogo` | **GET** | `/api/v1/public/clubs/{clubId}/logo` | `PUBLIC` | Download public club logo | `IMPLEMENTED` |
| 24 | `user-profile` | `user.publicAvatar` | **GET** | `/api/v1/public/avatars/{fileName}` | `PUBLIC` | Download a user avatar | `IMPLEMENTED` |
| 25 | `club` | `club.publicCover` | **GET** | `/api/v1/public/clubs/{clubId}/cover` | `PUBLIC` | Download public club cover image | `IMPLEMENTED` |
| 26 | `club` | `club.list` | **GET** | `/api/v1/clubs` | `club.view` | List clubs | `IMPLEMENTED` |
| 27 | `club` | `club.get` | **GET** | `/api/v1/clubs/{clubId}` | `club.view` | Get club | `IMPLEMENTED` |
| 28 | `club` | `club.create` | **POST** | `/api/v1/clubs` | `club.create` | Create club | `IMPLEMENTED` |
| 29 | `club` | `club.update` | **PATCH** | `/api/v1/clubs/{clubId}` | `club.update` | Update club | `IMPLEMENTED` |
| 30 | `club` | `club.delete` | **DELETE** | `/api/v1/clubs/{clubId}` | `club.create` | Permanently delete a club (System Admin only) | `IMPLEMENTED` |
| 31 | `club` | `club.status` | **PATCH** | `/api/v1/clubs/{clubId}/status` | `club.active \| club.inactive` | Update club status | `IMPLEMENTED` |
| 32 | `club` | `club.uploadLogo` | **POST** | `/api/v1/clubs/{clubId}/logo` | `club.update` | Upload club logo | `IMPLEMENTED` |
| 33 | `club` | `club.uploadCover` | **POST** | `/api/v1/clubs/{clubId}/cover` | `club.update` | Upload club cover image | `IMPLEMENTED` |
| 34 | `department` | `department.list` | **GET** | `/api/v1/clubs/{clubId}/departments` | `department.view` | List departments | `IMPLEMENTED` |
| 35 | `department` | `department.get` | **GET** | `/api/v1/departments/{departmentId}` | `department.view` | Get department | `IMPLEMENTED` |
| 36 | `department` | `department.create` | **POST** | `/api/v1/clubs/{clubId}/departments` | `department.create` | Create department | `IMPLEMENTED` |
| 37 | `department` | `department.update` | **PATCH** | `/api/v1/departments/{departmentId}` | `department.update` | Update department | `IMPLEMENTED` |
| 38 | `department` | `department.status` | **PATCH** | `/api/v1/departments/{departmentId}/status` | `department.activate \| department.inactive` | Update department status | `IMPLEMENTED` |
| 39 | `membership` | `membership.list` | **GET** | `/api/v1/clubs/{clubId}/memberships` | `member.view` | List club memberships | `IMPLEMENTED` |
| 40 | `membership` | `membership.get` | **GET** | `/api/v1/memberships/{membershipId}` | `member.view_detail` | Get membership | `IMPLEMENTED` |
| 41 | `membership` | `membership.add` | **POST** | `/api/v1/clubs/{clubId}/memberships` | `member.add` | Add member | `IMPLEMENTED` |
| 42 | `membership` | `membership.importMembers` | **POST** | `/api/v1/clubs/{clubId}/memberships/import` | `member.add` | Bulk import existing club members from CSV/Excel rows (by email or studentCode) with optional department assignment | `IMPLEMENTED` |
| 43 | `membership` | `membership.update` | **PATCH** | `/api/v1/memberships/{membershipId}` | `member.update` | Update membership | `IMPLEMENTED` |
| 44 | `membership` | `membership.remove` | **DELETE** | `/api/v1/memberships/{membershipId}` | `member.remove` | Remove member | `IMPLEMENTED` |
| 45 | `department-member` | `departmentMember.list` | **GET** | `/api/v1/departments/{departmentId}/members` | `department.member.view` | List department members | `IMPLEMENTED` |
| 46 | `department-member` | `departmentMember.add` | **POST** | `/api/v1/departments/{departmentId}/members` | `department.member.add` | Assign department member | `IMPLEMENTED` |
| 47 | `department-member` | `departmentMember.remove` | **DELETE** | `/api/v1/departments/{departmentId}/members/{membershipId}` | `department.member.remove` | Remove department member | `IMPLEMENTED` |
| 48 | `permission-management` | `permission.list` | **GET** | `/api/v1/permissions` | `permission.view` | List permission catalog | `IMPLEMENTED` |
| 49 | `permission-management` | `permission.grant` | **POST** | `/api/v1/users/{userId}/permissions` | `permission.assign` | Grant permission | `IMPLEMENTED` |
| 50 | `permission-management` | `permission.revoke` | **DELETE** | `/api/v1/users/{userId}/permissions/{permissionId}` | `permission.revoke` | Revoke permission | `IMPLEMENTED` |
| 51 | `user-management` | `user.update` | **PATCH** | `/api/v1/users/{userId}` | `user.update` | Update a user profile (admin) | `IMPLEMENTED` |
| 52 | `permission-management` | `permission.revoke_by_key` | **DELETE** | `/api/v1/users/{userId}/permissions/by-key/{permissionKey}` | `permission.revoke` | Revoke permission by key | `IMPLEMENTED` |
| 53 | `authentication` | `auth.changePassword` | **POST** | `/api/v1/auth/change-password` | `AUTHENTICATED` | Change password | `IMPLEMENTED` |
| 54 | `permission-management` | `user.permissions` | **GET** | `/api/v1/users/me/permissions` | `AUTHENTICATED` | List current permissions | `IMPLEMENTED` |
| 55 | `permission-management` | `permission.userList` | **GET** | `/api/v1/users/{userId}/permissions` | `permission.view` | List user permission grants | `IMPLEMENTED` |
| 56 | `department-member` | `departmentMember.move` | **PATCH** | `/api/v1/departments/{departmentId}/members/{membershipId}` | `department.member.remove & department.member.add` | Move department member | `IMPLEMENTED` |
| 57 | `role-management` | `role.list` | **GET** | `/api/v1/roles` | `role.view` | List roles | `IMPLEMENTED` |
| 58 | `role-management` | `role.create` | **POST** | `/api/v1/roles` | `role.manage` | Create custom role | `IMPLEMENTED` |
| 59 | `role-management` | `role.get` | **GET** | `/api/v1/roles/{roleId}` | `role.view` | Get role | `IMPLEMENTED` |
| 60 | `role-management` | `role.update` | **PATCH** | `/api/v1/roles/{roleId}` | `role.manage` | Update custom role | `IMPLEMENTED` |
| 61 | `role-management` | `role.ownAssignments` | **GET** | `/api/v1/users/me/roles` | `AUTHENTICATED` | List own role assignments | `IMPLEMENTED` |
| 62 | `role-management` | `role.userAssignments` | **GET** | `/api/v1/users/{userId}/roles` | `permission.view` | List user role assignments | `IMPLEMENTED` |
| 63 | `role-management` | `role.assign` | **POST** | `/api/v1/users/{userId}/roles` | `permission.assign` | Assign role | `IMPLEMENTED` |
| 64 | `role-management` | `role.revoke` | **DELETE** | `/api/v1/users/{userId}/roles/{assignmentId}` | `permission.revoke` | Revoke role assignment | `IMPLEMENTED` |
| 65 | `permission-management` | `permission.ownEffective` | **GET** | `/api/v1/users/me/effective-permissions` | `AUTHENTICATED` | List own effective permissions | `IMPLEMENTED` |
| 66 | `permission-management` | `permission.userEffective` | **GET** | `/api/v1/users/{userId}/effective-permissions` | `permission.view` | List user effective permissions | `IMPLEMENTED` |
| 67 | `permission-management` | `permission.groups` | **GET** | `/api/v1/permissions/groups` | `permission.view` | List permissions grouped by module | `IMPLEMENTED` |
| 68 | `permission-management` | `permission.replace` | **PUT** | `/api/v1/users/{userId}/permissions` | `permission.assign` | Replace user permissions at one scope | `IMPLEMENTED` |
| 69 | `setting` | `systemSettings.get` | **GET** | `/api/v1/system-settings` | `setting.view` | Read system-wide limits | `IMPLEMENTED` |
| 70 | `setting` | `systemSettings.update` | **PUT** | `/api/v1/system-settings` | `setting.update` | Change system-wide limits | `IMPLEMENTED` |
| 71 | `setting` | `systemSettings.testSmtp` | **PUT** | `/api/v1/system-settings/smtp-test` | `setting.update` | Send a branded 3-tone test OTP email using configured SMTP settings | `IMPLEMENTED` |
| 72 | `setting` | `systemSettings.testTelegram` | **PUT** | `/api/v1/system-settings/telegram-test` | `setting.update` | Send a test security alert message to configured Telegram bot and chat | `IMPLEMENTED` |
| 73 | `setting` | `telegram.webhook` | **POST** | `/api/v1/public/telegram/webhook` | `PUBLIC` | Receive Telegram Bot Webhook updates (commands, inline buttons, replies) | `IMPLEMENTED` |
| 74 | `setting` | `systemSettings.inspectTelegramWebhook` | **GET** | `/api/v1/system-settings/telegram/webhook` | `setting.view` | Inspect current Telegram Bot webhook registration status | `IMPLEMENTED` |
| 75 | `setting` | `systemSettings.registerTelegramWebhook` | **PUT** | `/api/v1/system-settings/telegram/webhook` | `setting.update` | Register or rotate Telegram Bot webhook for interactive Admin ChatOps | `IMPLEMENTED` |
| 76 | `setting` | `systemSettings.deleteTelegramWebhook` | **DELETE** | `/api/v1/system-settings/telegram/webhook` | `setting.update` | Unregister Telegram Bot webhook and disable interactive bot mode | `IMPLEMENTED` |
| 77 | `setting` | `systemSettings.securityOverview` | **GET** | `/api/v1/system-settings/security-overview` | `setting.view` | Read live online users, suspicious IPs, and recent login/security activity | `IMPLEMENTED` |
| 78 | `setting` | `systemSettings.disconnectOnlineUser` | **DELETE** | `/api/v1/system-settings/online-users/{userId}/sessions` | `setting.update` | Terminate all active HTTP and WebSocket sessions of a user | `IMPLEMENTED` |
| 79 | `setting` | `systemSettings.publicStatus` | **GET** | `/api/v1/public/system-status` | `PUBLIC` | Read public maintenance mode and active announcement banner | `IMPLEMENTED` |
| 80 | `setting` | `systemSettings.infraHealth` | **GET** | `/api/v1/system-settings/infra-health` | `setting.view` | Inspect live health of PostgreSQL, Redis, Storage, SMTP, AI, and Telegram plus storage usage | `IMPLEMENTED` |
| 81 | `setting` | `systemSettings.listBlockedIps` | **GET** | `/api/v1/system-settings/blocked-ips` | `setting.view` | List currently active blocked IP addresses | `IMPLEMENTED` |
| 82 | `setting` | `systemSettings.blockIp` | **POST** | `/api/v1/system-settings/blocked-ips` | `setting.update` | Block an IP address temporarily or permanently | `IMPLEMENTED` |
| 83 | `setting` | `systemSettings.unblockIp` | **DELETE** | `/api/v1/system-settings/blocked-ips/{ipId}` | `setting.update` | Remove an IP address from the blocklist | `IMPLEMENTED` |
| 84 | `audit` | `audit.list` | **GET** | `/api/v1/audit-logs` | `audit.view` | Search the audit log | `IMPLEMENTED` |
| 85 | `club-application` | `clubApplication.create` | **POST** | `/api/v1/clubs/{clubId}/applications` | `AUTHENTICATED` | Submit a club application | `IMPLEMENTED` |
| 86 | `club-application` | `clubApplication.listMine` | **GET** | `/api/v1/users/me/applications` | `AUTHENTICATED` | List my club applications | `IMPLEMENTED` |
| 87 | `club-application` | `clubApplication.reviewSummary` | **GET** | `/api/v1/applications/review-summary` | `AUTHENTICATED` | Count applications by status for clubs I review | `IMPLEMENTED` |
| 88 | `club-application` | `clubApplication.getMine` | **GET** | `/api/v1/users/me/applications/{applicationId}` | `AUTHENTICATED` | Get my club application | `IMPLEMENTED` |
| 89 | `club-application` | `clubApplication.cancel` | **PATCH** | `/api/v1/users/me/applications/{applicationId}/cancel` | `AUTHENTICATED` | Cancel a pending club application | `IMPLEMENTED` |
| 90 | `club-application` | `clubApplication.listForClub` | **GET** | `/api/v1/clubs/{clubId}/applications` | `application.view` | List club applications | `IMPLEMENTED` |
| 91 | `club-application` | `clubApplication.getForClub` | **GET** | `/api/v1/clubs/{clubId}/applications/{applicationId}` | `application.view \| application.view_detail` | Get a club application | `IMPLEMENTED` |
| 92 | `club-application` | `clubApplication.approve` | **POST** | `/api/v1/clubs/{clubId}/applications/{applicationId}/approve` | `application.approve \| application.review` | Approve a club application and create membership | `IMPLEMENTED` |
| 93 | `club-application` | `clubApplication.reject` | **POST** | `/api/v1/clubs/{clubId}/applications/{applicationId}/reject` | `application.reject \| application.review` | Reject a club application | `IMPLEMENTED` |
| 94 | `club-application` | `clubApplication.scheduleInterview` | **PATCH** | `/api/v1/clubs/{clubId}/applications/{applicationId}/interview` | `application.review` | Schedule or update an interview / First Meeting for an application | `IMPLEMENTED` |
| 95 | `club-application` | `clubApplication.remindInterview` | **POST** | `/api/v1/clubs/{clubId}/applications/{applicationId}/interview/remind` | `application.review` | Send an idempotent interview reminder to the applicant | `IMPLEMENTED` |
| 96 | `membership` | `membership.listMine` | **GET** | `/api/v1/users/me/memberships` | `AUTHENTICATED` | List my club membership history | `IMPLEMENTED` |
| 97 | `notification` | `notification.listMine` | **GET** | `/api/v1/users/me/notifications` | `AUTHENTICATED` | List my in-app notifications | `IMPLEMENTED` |
| 98 | `notification` | `notification.getMine` | **GET** | `/api/v1/users/me/notifications/{notificationId}` | `AUTHENTICATED` | Get a single notification owned by current user | `IMPLEMENTED` |
| 99 | `notification` | `notification.markRead` | **PATCH** | `/api/v1/users/me/notifications/{notificationId}/read` | `AUTHENTICATED` | Mark my notification as read | `IMPLEMENTED` |
| 100 | `document` | `document.list` | **GET** | `/api/v1/clubs/{clubId}/documents` | `document.view` | List club documents | `IMPLEMENTED` |
| 101 | `document` | `document.count` | **GET** | `/api/v1/clubs/{clubId}/documents/count` | `document.view` | Count club documents | `IMPLEMENTED` |
| 102 | `document` | `document.names` | **GET** | `/api/v1/clubs/{clubId}/documents/names` | `document.view` | List document names | `IMPLEMENTED` |
| 103 | `document` | `document.upload` | **POST** | `/api/v1/clubs/{clubId}/documents` | `document.upload` | Upload a document | `IMPLEMENTED` |
| 104 | `document` | `document.get` | **GET** | `/api/v1/documents/{documentId}` | `document.view` | Get a document | `IMPLEMENTED` |
| 105 | `document` | `document.update` | **PATCH** | `/api/v1/documents/{documentId}` | `document.update` | Rename a document | `IMPLEMENTED` |
| 106 | `document` | `document.delete` | **DELETE** | `/api/v1/documents/{documentId}` | `document.delete` | Soft-delete a document | `IMPLEMENTED` |
| 107 | `document` | `document.restore` | **POST** | `/api/v1/documents/{documentId}/restore` | `document.restore` | Restore a deleted document | `IMPLEMENTED` |
| 108 | `document` | `document.versions` | **GET** | `/api/v1/documents/{documentId}/versions` | `document.view` | List document versions | `IMPLEMENTED` |
| 109 | `document` | `document.upload_version` | **POST** | `/api/v1/documents/{documentId}/versions` | `document.upload` | Upload a new version | `IMPLEMENTED` |
| 110 | `document` | `document.download` | **GET** | `/api/v1/documents/{documentId}/download` | `document.view` | Download a document | `IMPLEMENTED` |
| 111 | `document` | `document.download_url` | **GET** | `/api/v1/documents/{documentId}/download-url` | `document.view` | Get a presigned download link | `IMPLEMENTED` |
| 112 | `notification` | `notification.unreadSummary` | **GET** | `/api/v1/users/me/notifications/unread-summary` | `AUTHENTICATED` | Get total unread notifications and unread chat messages across clubs | `IMPLEMENTED` |
| 113 | `notification` | `notification.markAllRead` | **PATCH** | `/api/v1/users/me/notifications/read-all` | `AUTHENTICATED` | Mark all my notifications as read | `IMPLEMENTED` |
| 114 | `notification` | `notification.broadcast` | **POST** | `/api/v1/clubs/{clubId}/notifications` | `notification.send` | Broadcast notification to club or department members | `IMPLEMENTED` |
| 115 | `event` | `event.listPublic` | **GET** | `/api/v1/public/events` | `PUBLIC` | List public club events on landing page | `IMPLEMENTED` |
| 116 | `event` | `event.listPublicBooths` | **GET** | `/api/v1/public/events/{eventId}/booths` | `PUBLIC` | List public club booths and sub-events belonging to an umbrella festival event | `IMPLEMENTED` |
| 117 | `event` | `event.activityTypes.list` | **GET** | `/api/v1/clubs/{clubId}/activity-types` | `event.view` | List activity types for a club | `IMPLEMENTED` |
| 118 | `event` | `event.activityTypes.create` | **POST** | `/api/v1/clubs/{clubId}/activity-types` | `event.create` | Create a custom activity type for a club | `IMPLEMENTED` |
| 119 | `event` | `event.activityTypes.update` | **PATCH** | `/api/v1/clubs/{clubId}/activity-types/{activityTypeId}` | `event.update` | Update a club activity type | `IMPLEMENTED` |
| 120 | `event` | `event.activityTypes.delete` | **DELETE** | `/api/v1/clubs/{clubId}/activity-types/{activityTypeId}` | `event.update` | Delete an unused club activity type | `IMPLEMENTED` |
| 121 | `event` | `event.create` | **POST** | `/api/v1/clubs/{clubId}/events` | `event.create` | Create a club event or schedule | `IMPLEMENTED` |
| 122 | `event` | `event.list` | **GET** | `/api/v1/clubs/{clubId}/events` | `event.view` | List club events | `IMPLEMENTED` |
| 123 | `event` | `event.get` | **GET** | `/api/v1/events/{eventId}` | `event.view` | Get an event | `IMPLEMENTED` |
| 124 | `event` | `event.update` | **PATCH** | `/api/v1/clubs/{clubId}/events/{eventId}` | `event.update` | Update an event | `IMPLEMENTED` |
| 125 | `event` | `event.delete` | **DELETE** | `/api/v1/clubs/{clubId}/events/{eventId}` | `event.update` | Permanently delete an event without locked attendance or issued certificates | `IMPLEMENTED` |
| 126 | `event` | `event.register` | **POST** | `/api/v1/events/{eventId}/registrations` | `AUTHENTICATED` | Register current user for an event | `IMPLEMENTED` |
| 127 | `event` | `event.listRegistrations` | **GET** | `/api/v1/events/{eventId}/registrations` | `event.view \| event.attendance` | List event registrations | `IMPLEMENTED` |
| 128 | `event` | `event.updateRegistration` | **PATCH** | `/api/v1/events/{eventId}/registrations/{registrationId}` | `event.update` | Update participant event role or registration status | `IMPLEMENTED` |
| 129 | `event` | `event.cancelRegistration` | **PATCH** | `/api/v1/events/{eventId}/registrations/me/cancel` | `AUTHENTICATED` | Cancel my event registration | `IMPLEMENTED` |
| 130 | `event` | `event.checkConflicts` | **GET** | `/api/v1/events/conflicts` | `event.create \| event.update` | Check overlapping events by time, venue location, and campus zone before creating or approving an event | `IMPLEMENTED` |
| 131 | `event` | `event.discover` | **GET** | `/api/v1/events/discover` | `AUTHENTICATED` | Discover public events plus internal events of clubs the actor belongs to | `IMPLEMENTED` |
| 132 | `event` | `event.uploadMySubmission` | **POST** | `/api/v1/events/{eventId}/registrations/me/submission` | `AUTHENTICATED` | Upload a submission file for my event registration before registrationDeadline | `IMPLEMENTED` |
| 133 | `event` | `event.downloadSubmission` | **GET** | `/api/v1/events/{eventId}/registrations/{registrationId}/submission` | `AUTHENTICATED` | Download an event registration submission file | `IMPLEMENTED` |
| 134 | `event` | `event.listMyRegistrations` | **GET** | `/api/v1/users/me/event-registrations` | `AUTHENTICATED` | List my event registrations, roles, and attendance results | `IMPLEMENTED` |
| 135 | `notification` | `notification.notifyEventParticipants` | **POST** | `/api/v1/events/{eventId}/notifications` | `notification.send \| event.update` | Send notification to all registered Member and CTV participants of an event | `IMPLEMENTED` |
| 136 | `event` | `event.recordAttendance` | **PUT** | `/api/v1/events/{eventId}/attendances` | `event.attendance \| event.attendance_edit` | Record or adjust event attendance | `IMPLEMENTED` |
| 137 | `event` | `event.listAttendances` | **GET** | `/api/v1/events/{eventId}/attendances` | `event.attendance \| event.view` | List event attendance records | `IMPLEMENTED` |
| 138 | `event` | `event.issueAttendanceQrToken` | **POST** | `/api/v1/events/{eventId}/attendances/qr-token` | `event.attendance \| event.attendance_edit` | Issue a signed short-lived QR check-in token for an event | `IMPLEMENTED` |
| 139 | `event` | `event.checkInWithQr` | **POST** | `/api/v1/events/{eventId}/attendances/qr-check-in` | `AUTHENTICATED` | Self check-in to an event using a valid QR attendance token | `IMPLEMENTED` |
| 140 | `event` | `event.myCalendar` | **GET** | `/api/v1/users/me/calendar` | `AUTHENTICATED` | List my upcoming and scheduled club events | `IMPLEMENTED` |
| 141 | `task` | `task.create` | **POST** | `/api/v1/clubs/{clubId}/tasks` | `task.create` | Create and assign a task | `IMPLEMENTED` |
| 142 | `task` | `task.list` | **GET** | `/api/v1/clubs/{clubId}/tasks` | `task.view` | List club tasks | `IMPLEMENTED` |
| 143 | `task` | `task.summarize` | **GET** | `/api/v1/clubs/{clubId}/tasks/summary` | `task.view` | Summarize club task counts matching active filters | `IMPLEMENTED` |
| 144 | `task` | `task.listMine` | **GET** | `/api/v1/users/me/tasks` | `AUTHENTICATED` | List my assigned tasks | `IMPLEMENTED` |
| 145 | `task` | `task.get` | **GET** | `/api/v1/tasks/{taskId}` | `AUTHENTICATED` | Get task detail | `IMPLEMENTED` |
| 146 | `task` | `task.update` | **PATCH** | `/api/v1/tasks/{taskId}` | `task.update \| task.create` | Reassign task, adjust deadline/priority, or reopen task | `IMPLEMENTED` |
| 147 | `notification` | `notification.notifyTaskAssignees` | **POST** | `/api/v1/tasks/{taskId}/notifications` | `notification.send \| task.update \| task.create` | Send notification to task assignee (and optional open subtask assignees) | `IMPLEMENTED` |
| 148 | `notification` | `notification.listCampaigns` | **GET** | `/api/v1/notifications/campaigns` | `notification.send` | List broadcast notification campaigns with live read counts | `IMPLEMENTED` |
| 149 | `notification` | `notification.createCampaign` | **POST** | `/api/v1/notifications/campaigns` | `notification.send` | Create and batch-deliver a system-wide, club-leader, or multi-club notification campaign | `IMPLEMENTED` |
| 150 | `notification` | `notification.previewAudience` | **GET** | `/api/v1/notifications/campaigns/preview-count` | `notification.send` | Preview recipient count for a target notification audience | `IMPLEMENTED` |
| 151 | `notification` | `notification.remindUnread` | **POST** | `/api/v1/notifications/campaigns/{campaignId}/remind-unread` | `notification.send` | Send a follow-up reminder to recipients who have not read a campaign yet | `IMPLEMENTED` |
| 152 | `task` | `task.updateProgress` | **PATCH** | `/api/v1/tasks/{taskId}/progress` | `AUTHENTICATED` | Update task progress by assignee | `IMPLEMENTED` |
| 153 | `task` | `task.verify` | **PATCH** | `/api/v1/tasks/{taskId}/verify` | `task.verify` | Verify a completed task (DONE -> COMPLETED) | `IMPLEMENTED` |
| 154 | `chat` | `chat.listMyChannels` | **GET** | `/api/v1/chat/my-channels` | `chat.view` | List all accessible chat channels across clubs for the authenticated user (Messenger Dock) | `IMPLEMENTED` |
| 155 | `chat` | `chat.createChannel` | **POST** | `/api/v1/clubs/{clubId}/channels` | `chat.send` | Create a club or department chat channel | `IMPLEMENTED` |
| 156 | `chat` | `chat.listChannels` | **GET** | `/api/v1/clubs/{clubId}/channels` | `chat.view` | List club chat channels | `IMPLEMENTED` |
| 157 | `chat` | `chat.deleteChannel` | **DELETE** | `/api/v1/clubs/{clubId}/channels/{channelId}` | `club.update` | Delete a club or department chat channel | `IMPLEMENTED` |
| 158 | `chat` | `chat.sendMessage` | **POST** | `/api/v1/channels/{channelId}/messages` | `chat.send` | Send a message to a chat channel | `IMPLEMENTED` |
| 159 | `chat` | `chat.listMessages` | **GET** | `/api/v1/channels/{channelId}/messages` | `chat.view` | List messages in a chat channel | `IMPLEMENTED` |
| 160 | `chat` | `chat.updateMessage` | **PATCH** | `/api/v1/channels/{channelId}/messages/{messageId}` | `chat.send` | Edit own message content in a chat channel | `IMPLEMENTED` |
| 161 | `chat` | `chat.deleteMessage` | **DELETE** | `/api/v1/channels/{channelId}/messages/{messageId}` | `chat.send` | Delete own message or moderate message in a chat channel | `IMPLEMENTED` |
| 162 | `chat` | `chat.listPinnedMessages` | **GET** | `/api/v1/channels/{channelId}/pinned-messages` | `chat.view` | List pinned messages in a chat channel | `IMPLEMENTED` |
| 163 | `chat` | `chat.pinMessage` | **POST** | `/api/v1/channels/{channelId}/messages/{messageId}/pin` | `chat.send` | Pin a message in a chat channel | `IMPLEMENTED` |
| 164 | `chat` | `chat.unpinMessage` | **DELETE** | `/api/v1/channels/{channelId}/messages/{messageId}/pin` | `chat.send` | Unpin a message in a chat channel | `IMPLEMENTED` |
| 165 | `chat` | `chat.summarize` | **POST** | `/api/v1/channels/{channelId}/summaries` | `chat.summarize` | Summarize channel messages with AI Bot | `IMPLEMENTED` |
| 166 | `chat` | `chat.listSummaries` | **GET** | `/api/v1/channels/{channelId}/summaries` | `chat.view` | List AI summaries for a channel | `IMPLEMENTED` |
| 167 | `user-management` | `user.delete` | **DELETE** | `/api/v1/users/{userId}` | `user.delete` | Delete or anonymize a user account (admin) | `IMPLEMENTED` |
| 168 | `club-application` | `clubApplicationForm.getActive` | **GET** | `/api/v1/clubs/{clubId}/application-form` | `AUTHENTICATED` | Get active application form for a club | `IMPLEMENTED` |
| 169 | `club-application` | `clubApplicationForm.list` | **GET** | `/api/v1/clubs/{clubId}/application-forms` | `application.manage_form \| application.view` | List application forms of a club | `IMPLEMENTED` |
| 170 | `club-application` | `clubApplicationForm.create` | **POST** | `/api/v1/clubs/{clubId}/application-forms` | `application.manage_form \| application.review` | Create an application form for a club | `IMPLEMENTED` |
| 171 | `club-application` | `clubApplicationForm.update` | **PUT** | `/api/v1/clubs/{clubId}/application-forms/{formId}` | `application.manage_form \| application.review` | Update a club application form | `IMPLEMENTED` |
| 172 | `club-application` | `clubApplicationForm.delete` | **DELETE** | `/api/v1/clubs/{clubId}/application-forms/{formId}` | `application.manage_form \| application.review` | Delete a club application form | `IMPLEMENTED` |
| 173 | `club-application` | `clubApplicationForm.uploadFile` | **POST** | `/api/v1/clubs/{clubId}/application-forms/{formId}/files` | `application.manage_form \| application.review` | Upload a template file to an application form | `IMPLEMENTED` |
| 174 | `club-application` | `clubApplicationForm.deleteFile` | **DELETE** | `/api/v1/clubs/{clubId}/application-forms/{formId}/files/{fileId}` | `application.manage_form \| application.review` | Delete a template file from an application form | `IMPLEMENTED` |
| 175 | `club-application` | `clubApplication.updateMine` | **PUT** | `/api/v1/users/me/applications/{applicationId}` | `AUTHENTICATED` | Update my pending club application | `IMPLEMENTED` |
| 176 | `club-application` | `clubApplication.updateForClub` | **PUT** | `/api/v1/clubs/{clubId}/applications/{applicationId}` | `application.update \| application.review` | Update club application details or notes (club reviewer) | `IMPLEMENTED` |
| 177 | `club-application` | `clubApplication.uploadFile` | **POST** | `/api/v1/applications/{applicationId}/files` | `AUTHENTICATED` | Upload an attachment to a club application | `IMPLEMENTED` |
| 178 | `club-application` | `clubApplication.deleteFile` | **DELETE** | `/api/v1/applications/{applicationId}/files/{fileId}` | `AUTHENTICATED` | Delete an attachment from a club application | `IMPLEMENTED` |
| 179 | `club-application` | `clubApplication.downloadFile` | **GET** | `/api/v1/application-files/{fileId}/download` | `AUTHENTICATED` | Download an application or form attachment | `IMPLEMENTED` |
| 180 | `role-management` | `role.getClubStructure` | **GET** | `/api/v1/clubs/{clubId}/positions` | `department.view` | Get club organizational leadership structure (PB-14.1, PB-14.2) | `IMPLEMENTED` |
| 181 | `role-management` | `role.assignClubPosition` | **PUT** | `/api/v1/clubs/{clubId}/positions` | `permission.assign` | Assign or replace club/department leadership position (PB-14.1, PB-14.2) | `IMPLEMENTED` |
| 182 | `role-management` | `role.revokeClubPosition` | **DELETE** | `/api/v1/clubs/{clubId}/positions/{assignmentId}` | `permission.revoke` | Revoke club or department leadership position | `IMPLEMENTED` |
| 183 | `statistics` | `statistics.system` | **GET** | `/api/v1/statistics/system` | `user.view` | System-wide account, club, and active role statistics | `IMPLEMENTED` |
| 184 | `statistics` | `statistics.club` | **GET** | `/api/v1/clubs/{clubId}/statistics` | `club.view \| member.view` | Club operational statistics with time-range filtering | `IMPLEMENTED` |
| 185 | `system` | `i18n.listPublicTranslations` | **GET** | `/api/v1/public/i18n/translations` | `PUBLIC` | Get cached dynamic translations for a target locale | `IMPLEMENTED` |
| 186 | `system` | `i18n.translateBatch` | **POST** | `/api/v1/public/i18n/translate-batch` | `PUBLIC` | Translate a batch of Vietnamese strings via 9router AI and store in PostgreSQL | `IMPLEMENTED` |
| 187 | `document-vault` | `document.list_system` | **GET** | `/api/v1/system/documents` | `AUTHENTICATED` | List centralized system-level documents | `IMPLEMENTED` |
| 188 | `document-vault` | `document.upload_system` | **POST** | `/api/v1/system/documents` | `document.upload` | Upload a centralized system-level document | `IMPLEMENTED` |
| 189 | `document-vault` | `document.preview` | **GET** | `/api/v1/documents/{documentId}/preview` | `document.view` | Preview a document inline through backend proxy | `IMPLEMENTED` |
| 190 | `chat-realtime` | `chat.mark_read` | **POST** | `/api/v1/channels/{channelId}/read` | `chat.view` | Mark channel messages as read | `IMPLEMENTED` |
| 191 | `chat-realtime` | `chat.uploadAttachment` | **POST** | `/api/v1/channels/{channelId}/attachments` | `chat.send` | Upload image, video, or file attachment to chat channel | `IMPLEMENTED` |
| 192 | `chat-realtime` | `chat.streamAttachment` | **GET** | `/api/v1/chat-attachments/{attachmentId}/stream` | `chat.view` | Stream or download chat attachment with ETag and HTTP 206 byte-range support | `IMPLEMENTED` |
| 193 | `chat-realtime` | `chat.listQuickReplies` | **GET** | `/api/v1/clubs/{clubId}/quick-replies` | `chat.view` | List quick reply templates for a club | `IMPLEMENTED` |
| 194 | `chat-realtime` | `chat.createQuickReply` | **POST** | `/api/v1/clubs/{clubId}/quick-replies` | `chat.send` | Create a quick reply template for a club | `IMPLEMENTED` |
| 195 | `chat-realtime` | `chat.updateQuickReply` | **PUT** | `/api/v1/clubs/{clubId}/quick-replies/{replyId}` | `chat.send` | Update a quick reply template | `IMPLEMENTED` |
| 196 | `chat-realtime` | `chat.deleteQuickReply` | **DELETE** | `/api/v1/clubs/{clubId}/quick-replies/{replyId}` | `chat.send` | Delete a quick reply template | `IMPLEMENTED` |
| 197 | `chat-realtime` | `chat.toggleMessageReaction` | **PUT** | `/api/v1/channels/{channelId}/messages/{messageId}/reactions` | `chat.send` | Toggle a Telegram-style emoji reaction on a chat message | `IMPLEMENTED` |
| 198 | `club-management` | `clubFacebook.getOverview` | **GET** | `/api/v1/clubs/{clubId}/facebook` | `club.facebook.view \| club.facebook.manage \| club.view \| club.update` | Get club Facebook Fanpage connection, engagement summary, and cached posts | `IMPLEMENTED` |
| 199 | `club-management` | `clubFacebook.connectToken` | **POST** | `/api/v1/clubs/{clubId}/facebook/connect-token` | `club.facebook.manage \| club.update` | Connect a club Facebook Fanpage using a Page Access Token and sync posts | `IMPLEMENTED` |
| 200 | `club-management` | `clubFacebook.sync` | **PUT** | `/api/v1/clubs/{clubId}/facebook/sync` | `club.facebook.manage \| club.update` | Sync latest posts, likes, comments, shares, and follower counts from Facebook Graph API | `IMPLEMENTED` |
| 201 | `club-management` | `clubFacebook.disconnect` | **DELETE** | `/api/v1/clubs/{clubId}/facebook` | `club.facebook.manage \| club.update` | Disconnect Facebook Fanpage from a club and remove cached posts | `IMPLEMENTED` |
| 202 | `club-management` | `clubFacebook.startOAuth` | **GET** | `/api/v1/clubs/{clubId}/facebook/oauth/start` | `club.facebook.manage \| club.update` | Generate Meta OAuth 2.0 dialog URL for connecting a club Facebook Fanpage | `IMPLEMENTED` |
| 203 | `club-management` | `clubFacebook.oauthCallback` | **GET** | `/api/v1/integrations/facebook/oauth/callback` | `PUBLIC` | Handle Meta OAuth 2.0 callback and redirect back to club settings | `IMPLEMENTED` |
| 204 | `club-management` | `clubFacebook.listOAuthPages` | **GET** | `/api/v1/clubs/{clubId}/facebook/oauth/pages` | `club.facebook.manage \| club.update` | List managed Facebook Fanpages returned from a pending OAuth session | `IMPLEMENTED` |
| 205 | `club-management` | `clubFacebook.selectOAuthPage` | **POST** | `/api/v1/clubs/{clubId}/facebook/oauth/select` | `club.facebook.manage \| club.update` | Bind a selected Facebook Fanpage from OAuth session to the club | `IMPLEMENTED` |
| 206 | `club-management` | `clubFacebook.publicFeed` | **GET** | `/api/v1/public/clubs/{clubId}/facebook-posts` | `PUBLIC` | Get cached public Facebook Fanpage posts for a club | `IMPLEMENTED` |
| 207 | `authentication` | `auth.twoFactorSend` | **POST** | `/api/v1/auth/2fa/send` | `PUBLIC` | Send 6-digit 2FA OTP code | `IMPLEMENTED` |
| 208 | `authentication` | `auth.twoFactorVerify` | **POST** | `/api/v1/auth/2fa/verify` | `PUBLIC` | Verify 6-digit 2FA OTP code | `IMPLEMENTED` |
| 209 | `user-profile` | `user.setTwoFactor` | **PATCH** | `/api/v1/users/me/2fa` | `AUTHENTICATED` | Enable or disable optional 2FA OTP for current Tier 1-3 admin account | `IMPLEMENTED` |
| 210 | `club` | `club.usage` | **GET** | `/api/v1/clubs/{clubId}/usage` | `club.view \| document.view` | Get club storage and anti-inflation resource usage quotas | `IMPLEMENTED` |
| 211 | `event` | `event.timeline` | **GET** | `/api/v1/events/timeline` | `event.attendance \| event.attendance_edit \| event.update \| event.create \| club.update \| user.view` | Get multi-unit events GANTT timeline | `IMPLEMENTED` |
| 212 | `event` | `event.lockAttendance` | **POST** | `/api/v1/events/{eventId}/attendances/lock` | `event.attendance_edit \| event.update` | Lock and SHA-256 sign event attendance ledger | `IMPLEMENTED` |
| 213 | `event` | `event.submitFeedback` | **POST** | `/api/v1/events/{eventId}/feedbacks` | `AUTHENTICATED` | Submit post-event survey feedback | `IMPLEMENTED` |
| 214 | `event` | `event.listFeedbacks` | **GET** | `/api/v1/events/{eventId}/feedbacks` | `event.view \| event.update \| event.attendance \| club.view` | List and summarize post-event feedbacks | `IMPLEMENTED` |
| 215 | `statistics` | `report.trainingPoints` | **GET** | `/api/v1/reports/training-points` | `report.training_points.view \| certificate.view \| event.attendance \| event.attendance_edit \| event.update \| user.view` | Generate training points report by student, club, and academic term | `IMPLEMENTED` |
| 216 | `event` | `event.uploadCover` | **POST** | `/api/v1/events/{eventId}/cover` | `event.update \| event.create` | Upload event poster or cover image | `IMPLEMENTED` |
| 217 | `event` | `event.deleteCover` | **DELETE** | `/api/v1/events/{eventId}/cover` | `event.update` | Delete event poster or cover image | `IMPLEMENTED` |
| 218 | `event` | `event.publicCover` | **GET** | `/api/v1/public/events/covers/{fileName}` | `PUBLIC` | Serve public event poster image | `IMPLEMENTED` |
| 219 | `event` | `certificate.issueForEvent` | **POST** | `/api/v1/events/{eventId}/certificates/issue` | `certificate.issue` | Issue e-certificates for attended participants of a locked event | `IMPLEMENTED` |
| 220 | `event` | `certificate.listForEvent` | **GET** | `/api/v1/events/{eventId}/certificates` | `certificate.view \| certificate.issue \| certificate.template \| certificate.revoke` | List e-certificates issued for an event | `IMPLEMENTED` |
| 221 | `event` | `certificate.remindForEvent` | **POST** | `/api/v1/events/{eventId}/certificates/remind` | `certificate.issue` | Remind unacknowledged certificate recipients via in-app notification and email | `IMPLEMENTED` |
| 222 | `event` | `certificate.uploadTemplate` | **POST** | `/api/v1/events/{eventId}/certificate-template` | `certificate.template` | Upload custom club or Youth Union certificate template image | `IMPLEMENTED` |
| 223 | `event` | `certificate.deleteTemplate` | **DELETE** | `/api/v1/events/{eventId}/certificate-template` | `certificate.template` | Remove custom certificate template image from event | `IMPLEMENTED` |
| 224 | `event` | `certificate.revoke` | **POST** | `/api/v1/certificates/{certificateId}/revoke` | `certificate.revoke` | Revoke an issued e-certificate with reason and audit log | `IMPLEMENTED` |
| 225 | `event` | `certificate.listMine` | **GET** | `/api/v1/me/certificates` | `AUTHENTICATED` | List e-certificates issued to the signed-in user | `IMPLEMENTED` |
| 226 | `event` | `certificate.acknowledgeMine` | **POST** | `/api/v1/me/certificates/{certificateId}/acknowledge` | `AUTHENTICATED` | Recipient confirms receipt of their e-certificate | `IMPLEMENTED` |
| 227 | `event` | `certificate.managementList` | **GET** | `/api/v1/certificates/management` | `certificate.view \| certificate.issue \| certificate.template \| certificate.revoke` | List and summarize issued certificates across club or all 13 units | `IMPLEMENTED` |
| 228 | `event` | `certificate.verifyPublic` | **GET** | `/api/v1/public/certificates/verify/{certificateCode}` | `PUBLIC` | Publicly verify an e-certificate by code | `IMPLEMENTED` |
| 229 | `event` | `certificate.publicTemplate` | **GET** | `/api/v1/public/certificates/templates/{fileName}` | `PUBLIC` | Serve public certificate template image | `IMPLEMENTED` |
| 230 | `club` | `clubPage.listPublicPosts` | **GET** | `/api/v1/public/clubs/{clubId}/posts` | `PUBLIC` | List public club feed posts (pinned first, newest first) | `IMPLEMENTED` |
| 231 | `club` | `clubPage.createPost` | **POST** | `/api/v1/clubs/{clubId}/posts` | `club.post.manage \| club.update` | Publish a new post on the club feed | `IMPLEMENTED` |
| 232 | `club` | `clubPage.updatePost` | **PATCH** | `/api/v1/clubs/{clubId}/posts/{postId}` | `club.post.manage \| club.update` | Edit or pin/unpin a club post | `IMPLEMENTED` |
| 233 | `club` | `clubPage.deletePost` | **DELETE** | `/api/v1/clubs/{clubId}/posts/{postId}` | `club.post.manage \| club.update` | Delete a club feed post | `IMPLEMENTED` |
| 234 | `club` | `clubPage.toggleLike` | **PUT** | `/api/v1/clubs/{clubId}/posts/{postId}/like` | `AUTHENTICATED` | Toggle like on a club post | `IMPLEMENTED` |
| 235 | `club` | `clubPage.followStatus` | **GET** | `/api/v1/public/clubs/{clubId}/follow-status` | `PUBLIC` | Get follower count and current viewer follow status for a club | `IMPLEMENTED` |
| 236 | `club` | `clubPage.toggleFollow` | **PUT** | `/api/v1/clubs/{clubId}/follow` | `AUTHENTICATED` | Follow or unfollow a club | `IMPLEMENTED` |
| 237 | `event` | `certificateShare.listMine` | **GET** | `/api/v1/me/certificate-share-links` | `AUTHENTICATED` | List signed-in student verifiable certificate proof share links | `IMPLEMENTED` |
| 238 | `event` | `certificateShare.create` | **POST** | `/api/v1/me/certificate-share-links` | `AUTHENTICATED` | Create a verifiable certificate proof share link for DRL reviewers | `IMPLEMENTED` |
| 239 | `event` | `certificateShare.revoke` | **DELETE** | `/api/v1/me/certificate-share-links/{linkId}` | `AUTHENTICATED` | Revoke an existing certificate proof share link | `IMPLEMENTED` |
| 240 | `event` | `certificateShare.resolvePublicProof` | **GET** | `/api/v1/public/certificates/proof/{token}` | `PUBLIC` | Publicly verify a student's certificate portfolio proof link | `IMPLEMENTED` |
| 241 | `support` | `support.createMyTicket` | **POST** | `/api/v1/support/tickets` | `AUTHENTICATED` | Submit a new bug report or support ticket as the authenticated user | `IMPLEMENTED` |
| 242 | `support` | `support.uploadScreenshot` | **POST** | `/api/v1/support/tickets/screenshots` | `AUTHENTICATED` | Upload a screenshot image (PNG, JPG, WEBP, GIF, max 5MB) to attach to a support ticket | `IMPLEMENTED` |
| 243 | `support` | `support.downloadScreenshot` | **GET** | `/api/v1/support/tickets/{ticketId}/screenshot` | `AUTHENTICATED` | Download or preview the screenshot attached to a support ticket (owner or support.ticket.view) | `IMPLEMENTED` |
| 244 | `support` | `support.listMyTickets` | **GET** | `/api/v1/support/tickets/me` | `AUTHENTICATED` | List support tickets submitted by the authenticated user | `IMPLEMENTED` |
| 245 | `support` | `support.listAllTickets` | **GET** | `/api/v1/admin/support/tickets` | `support.ticket.view` | List and filter all support and bug report tickets for system administrators | `IMPLEMENTED` |
| 246 | `support` | `support.updateTicket` | **PATCH** | `/api/v1/admin/support/tickets/{ticketId}` | `support.ticket.manage` | Update status, severity, or admin resolution note of a support ticket | `IMPLEMENTED` |
| 247 | `mail` | `listSystemMailTemplates` | **GET** | `/api/v1/system/mail/templates` | `setting.view` | List all system and default club email templates | `IMPLEMENTED` |
| 248 | `mail` | `updateSystemMailTemplate` | **PUT** | `/api/v1/system/mail/templates/{templateKey}` | `setting.update` | Update a system email template or club default template | `IMPLEMENTED` |
| 249 | `mail` | `resetSystemMailTemplate` | **DELETE** | `/api/v1/system/mail/templates/{templateKey}` | `setting.update` | Reset a system or club default email template to built-in content | `IMPLEMENTED` |
| 250 | `mail` | `previewSystemMailTemplate` | **PUT** | `/api/v1/system/mail/templates/{templateKey}/preview` | `setting.view` | Render live HTML and plain-text preview for a system email template | `IMPLEMENTED` |
| 251 | `mail` | `testSystemMailTemplate` | **PUT** | `/api/v1/system/mail/templates/{templateKey}/test` | `setting.update` | Send a test email for a system template | `IMPLEMENTED` |
| 252 | `mail` | `listSystemMailLogs` | **GET** | `/api/v1/system/mail/logs` | `setting.view` | List email delivery logs across the system | `IMPLEMENTED` |
| 253 | `mail` | `retrySystemMailLog` | **PUT** | `/api/v1/system/mail/logs/{logId}/retry` | `setting.update` | Retry sending a failed or skipped email from system logs | `IMPLEMENTED` |
| 254 | `mail` | `getClubMailConfig` | **GET** | `/api/v1/clubs/{clubId}/mail/config` | `club.email.view` | Get club email sender, branding, and SMTP configuration | `IMPLEMENTED` |
| 255 | `mail` | `updateClubMailConfig` | **PUT** | `/api/v1/clubs/{clubId}/mail/config` | `club.email.manage` | Update club email sender, branding, and optional custom SMTP configuration | `IMPLEMENTED` |
| 256 | `mail` | `testClubMailSmtp` | **PUT** | `/api/v1/clubs/{clubId}/mail/config/smtp-test` | `club.email.manage` | Send a test email verifying the club effective SMTP transport | `IMPLEMENTED` |
| 257 | `mail` | `listClubMailTemplates` | **GET** | `/api/v1/clubs/{clubId}/mail/templates` | `club.email.view` | List email templates for a club (with fallback status) | `IMPLEMENTED` |
| 258 | `mail` | `updateClubMailTemplate` | **PUT** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}` | `club.email.manage` | Customize a club email template | `IMPLEMENTED` |
| 259 | `mail` | `resetClubMailTemplate` | **DELETE** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}` | `club.email.manage` | Reset a club email template override back to the system default | `IMPLEMENTED` |
| 260 | `mail` | `previewClubMailTemplate` | **PUT** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}/preview` | `club.email.view` | Render live HTML and plain-text preview for a club email template | `IMPLEMENTED` |
| 261 | `mail` | `testClubMailTemplate` | **PUT** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}/test` | `club.email.manage` | Send a test email for a club template | `IMPLEMENTED` |
| 262 | `mail` | `listClubMailLogs` | **GET** | `/api/v1/clubs/{clubId}/mail/logs` | `club.email.view` | List email delivery logs for a specific club | `IMPLEMENTED` |
| 263 | `mail` | `retryClubMailLog` | **PUT** | `/api/v1/clubs/{clubId}/mail/logs/{logId}/retry` | `club.email.manage` | Retry sending a failed or skipped club email | `IMPLEMENTED` |
| 264 | `poll` | `listClubPolls` | **GET** | `/api/v1/clubs/{clubId}/polls` | `poll.view` | List internal club polls | `IMPLEMENTED` |
| 265 | `poll` | `createClubPoll` | **POST** | `/api/v1/clubs/{clubId}/polls` | `poll.create` | Create an internal club poll | `IMPLEMENTED` |
| 266 | `poll` | `deleteClubPoll` | **DELETE** | `/api/v1/clubs/{clubId}/polls/{pollId}` | `poll.create` | Delete an internal club poll | `IMPLEMENTED` |
| 267 | `poll` | `voteClubPoll` | **POST** | `/api/v1/clubs/{clubId}/polls/{pollId}/vote` | `poll.vote` | Cast or update a vote on a club poll | `IMPLEMENTED` |
| 268 | `poll` | `updateClubPollStatus` | **PATCH** | `/api/v1/clubs/{clubId}/polls/{pollId}/status` | `poll.create` | Close or reopen a club poll | `IMPLEMENTED` |
| 269 | `finance` | `listClubFinance` | **GET** | `/api/v1/clubs/{clubId}/finance` | `finance.view` | List club finance ledger with balance summary | `IMPLEMENTED` |
| 270 | `finance` | `createClubFinanceTransaction` | **POST** | `/api/v1/clubs/{clubId}/finance` | `finance.manage` | Record a club income or expense transaction | `IMPLEMENTED` |
| 271 | `finance` | `uploadClubFinanceReceipt` | **POST** | `/api/v1/clubs/{clubId}/finance/receipts` | `finance.manage` | Upload a receipt image (PNG, JPG, WEBP, GIF, max 5MB) for a club finance transaction | `IMPLEMENTED` |
| 272 | `finance` | `downloadClubFinanceReceipt` | **GET** | `/api/v1/clubs/{clubId}/finance/{txId}/receipt` | `finance.view` | Download or preview the receipt image attached to a club finance transaction | `IMPLEMENTED` |
| 273 | `finance` | `deleteClubFinanceTransaction` | **DELETE** | `/api/v1/clubs/{clubId}/finance/{txId}` | `finance.manage` | Delete a club finance transaction | `IMPLEMENTED` |
| 274 | `finance` | `updateClubFinanceTransactionStatus` | **PATCH** | `/api/v1/clubs/{clubId}/finance/{txId}/status` | `finance.manage` | Approve or reject a club finance transaction | `IMPLEMENTED` |
| 275 | `event` | `event.submitApproval` | **POST** | `/api/v1/clubs/{clubId}/events/{eventId}/submit-approval` | `event.update \| event.create` | Submit a club event plan to the Youth Union approval queue | `IMPLEMENTED` |
| 276 | `event` | `event.openRegistrationFromApprovedPlan` | **POST** | `/api/v1/clubs/{clubId}/events/{eventId}/open-registration` | `event.update` | Transition an approved annual-plan event (PLAN_APPROVED) to OPEN_REGISTRATION once concrete timestamps are set | `IMPLEMENTED` |
| 277 | `event` | `event.listAnnualPlan` | **GET** | `/api/v1/events/annual-plan` | `event.view \| event.create \| event.update` | List annual plan activities across general and recurring internal tabs with requested budget totals | `IMPLEMENTED` |
| 278 | `event` | `event.importAnnualPlan` | **POST** | `/api/v1/events/annual-plan/import` | `event.create` | Batch import annual plan activities from spreadsheet/CSV rows with dry-run preview and deduplication | `IMPLEMENTED` |
| 279 | `event` | `event.listApprovalQueue` | **GET** | `/api/v1/events/approval-queue` | `event.approve` | List events pending Youth Union approval | `IMPLEMENTED` |
| 280 | `event` | `event.approve` | **POST** | `/api/v1/events/{eventId}/approve` | `event.approve` | Approve a pending club event and open registration | `IMPLEMENTED` |
| 281 | `event` | `event.requestRevision` | **POST** | `/api/v1/events/{eventId}/request-revision` | `event.approve` | Request revisions on a pending club event with a note | `IMPLEMENTED` |
| 282 | `event` | `event.importAttendance` | **POST** | `/api/v1/events/{eventId}/attendances/import` | `event.attendance \| event.attendance_edit` | Bulk import event attendance from CSV rows | `IMPLEMENTED` |
| 283 | `directive` | `createDirective` | **POST** | `/api/v1/directives` | `directive.create` | Create a Youth Union directive (draft or issued immediately) | `IMPLEMENTED` |
| 284 | `directive` | `listDirectives` | **GET** | `/api/v1/directives` | `directive.view` | List Youth Union directives scoped to Youth Union or assigned clubs | `IMPLEMENTED` |
| 285 | `directive` | `getDirective` | **GET** | `/api/v1/directives/{directiveId}` | `directive.view` | Get Youth Union directive details and per-club assignments | `IMPLEMENTED` |
| 286 | `directive` | `updateDirective` | **PUT** | `/api/v1/directives/{directiveId}` | `directive.manage` | Update directive metadata, clubs, or owner officer | `IMPLEMENTED` |
| 287 | `directive` | `issueDirective` | **POST** | `/api/v1/directives/{directiveId}/issue` | `directive.manage` | Issue draft directive to assigned clubs | `IMPLEMENTED` |
| 288 | `directive` | `cancelDirective` | **POST** | `/api/v1/directives/{directiveId}/cancel` | `directive.manage` | Cancel directive and withdraw open club assignments | `IMPLEMENTED` |
| 289 | `directive` | `remindDirective` | **POST** | `/api/v1/directives/{directiveId}/remind` | `directive.manage` | Send deadline reminders to clubs with pending assignments | `IMPLEMENTED` |
| 290 | `directive` | `respondDirectiveAssignment` | **POST** | `/api/v1/directives/{directiveId}/assignments/{clubId}/respond` | `directive.respond` | Club accepts, declines with reason, or links an event to a directive | `IMPLEMENTED` |
| 291 | `directive` | `submitDirectiveReport` | **POST** | `/api/v1/directives/{directiveId}/assignments/{clubId}/submit-report` | `directive.respond` | Club submits completion report and proof link for directive | `IMPLEMENTED` |
| 292 | `directive` | `evaluateDirectiveAssignment` | **POST** | `/api/v1/directives/{directiveId}/assignments/{clubId}/evaluate` | `directive.evaluate` | Youth Union evaluates a submitted club report or requests revision | `IMPLEMENTED` |
| 293 | `directive` | `getDirectivesSummaryReport` | **GET** | `/api/v1/reports/directives-summary` | `directive.view` | Aggregated directive report split by VNU vs VJU source and club score rankings | `IMPLEMENTED` |
| 294 | `event` | `listEventCoHosts` | **GET** | `/api/v1/events/{eventId}/co-hosts` | `event.view \| event.cohost` | List co-host clubs and collaboration status for an event | `IMPLEMENTED` |
| 295 | `event` | `listClubCoHostInvitations` | **GET** | `/api/v1/clubs/{clubId}/co-host-invitations` | `event.view \| event.cohost` | List co-host invitations and collaborations for a club | `IMPLEMENTED` |
| 296 | `event` | `inviteEventCoHosts` | **POST** | `/api/v1/clubs/{clubId}/events/{eventId}/co-hosts` | `event.cohost \| event.update` | Host club invites one or more partner clubs to co-host an event | `IMPLEMENTED` |
| 297 | `event` | `respondEventCoHost` | **POST** | `/api/v1/events/{eventId}/co-hosts/{coHostClubId}/respond` | `event.cohost \| event.update` | Partner club accepts, declines with reason, or withdraws from co-hosting | `IMPLEMENTED` |
| 298 | `event` | `getEventCampaignSummary` | **GET** | `/api/v1/events/{parentEventId}/campaign-summary` | `event.view` | Aggregated umbrella campaign summary across child events, unique participants, and approved fundraising | `IMPLEMENTED` |
| 299 | `membership` | `clubInvitation.list` | **GET** | `/api/v1/clubs/{clubId}/invitations` | `member.add` | List email invitations sent by a club | `IMPLEMENTED` |
| 300 | `membership` | `clubInvitation.createBatch` | **POST** | `/api/v1/clubs/{clubId}/invitations` | `member.add` | Send email/link invitations to join or apply to a club | `IMPLEMENTED` |
| 301 | `membership` | `clubInvitation.resend` | **POST** | `/api/v1/clubs/{clubId}/invitations/{invitationId}/resend` | `member.add` | Rotate token, extend expiry, and resend club invitation email | `IMPLEMENTED` |
| 302 | `membership` | `clubInvitation.revoke` | **DELETE** | `/api/v1/clubs/{clubId}/invitations/{invitationId}` | `member.add` | Revoke a pending club invitation | `IMPLEMENTED` |
| 303 | `membership` | `clubInvitation.getPublicByToken` | **GET** | `/api/v1/invitations/{token}` | `PUBLIC` | Inspect a public club invitation by token | `IMPLEMENTED` |
| 304 | `membership` | `clubInvitation.acceptByToken` | **POST** | `/api/v1/invitations/{token}/accept` | `AUTHENTICATED` | Accept a club invitation with the authenticated matching account | `IMPLEMENTED` |
| 305 | `application` | `clubApplication.batchScheduleInterviews` | **POST** | `/api/v1/clubs/{clubId}/applications/interviews/batch` | `application.review` | Batch schedule interviews for multiple club applications | `IMPLEMENTED` |
| 306 | `application` | `clubApplication.respondInterviewRsvp` | **PATCH** | `/api/v1/users/me/applications/{applicationId}/interview-rsvp` | `AUTHENTICATED` | Applicant confirms attendance or requests reschedule for a scheduled interview | `IMPLEMENTED` |
| 307 | `finance` | `clubDues.listCycles` | **GET** | `/api/v1/clubs/{clubId}/dues-cycles` | `finance.view` | List periodic member dues cycles for a club | `IMPLEMENTED` |
| 308 | `finance` | `clubDues.createCycle` | **POST** | `/api/v1/clubs/{clubId}/dues-cycles` | `finance.manage` | Create a periodic dues collection cycle and generate UNPAID rows for all ACTIVE members | `IMPLEMENTED` |
| 309 | `finance` | `clubDues.listPayments` | **GET** | `/api/v1/clubs/{clubId}/dues-cycles/{cycleId}/payments` | `finance.view` | List member dues payments for a cycle | `IMPLEMENTED` |
| 310 | `finance` | `clubDues.markPaid` | **POST** | `/api/v1/clubs/{clubId}/dues-cycles/{cycleId}/payments/{paymentId}/mark-paid` | `finance.manage` | Mark a member dues payment as PAID and record an APPROVED INCOME finance transaction | `IMPLEMENTED` |
| 311 | `finance` | `clubDues.remindUnpaid` | **POST** | `/api/v1/clubs/{clubId}/dues-cycles/{cycleId}/remind-unpaid` | `finance.manage` | Send notification reminders to all UNPAID members in a dues cycle | `IMPLEMENTED` |
| 312 | `application` | `clubApplication.evaluateInterview` | **PATCH** | `/api/v1/clubs/{clubId}/applications/{applicationId}/interview/evaluate` | `application.review` | Save internal 3-criteria interview rubric evaluation for a club application | `IMPLEMENTED` |
| 313 | `union-member` | `unionMember.list` | **GET** | `/api/v1/union-members` | `report.training_points.view` | List the Youth Union member book | `IMPLEMENTED` |
| 314 | `union-member` | `unionMember.import` | **POST** | `/api/v1/union-members/import` | `member.update` | Add or update Youth Union members by student code | `IMPLEMENTED` |
| 315 | `union-member` | `unionMember.delete` | **DELETE** | `/api/v1/union-members/{unionMemberId}` | `member.update` | Remove a member from the Youth Union member book | `IMPLEMENTED` |
| 316 | `union-member` | `unionMember.mine` | **GET** | `/api/v1/users/me/union-member` | `AUTHENTICATED` | Get my own Youth Union member record | `IMPLEMENTED` |
| 317 | `role-management` | `role.listAssignments` | **GET** | `/api/v1/roles/assignments` | `permission.view` | Review who holds which role across the whole system | `IMPLEMENTED` |
| 318 | `role-management` | `role.changeTerm` | **PATCH** | `/api/v1/users/{userId}/roles/{assignmentId}` | `permission.assign` | Change or remove the end date of a role assignment | `IMPLEMENTED` |
| 319 | `document-vault` | `document.submit_approval` | **POST** | `/api/v1/documents/{documentId}/submit-approval` | `document.update` | Submit a document for officer/Youth Union approval | `IMPLEMENTED` |
| 320 | `document-vault` | `document.review` | **POST** | `/api/v1/documents/{documentId}/review` | `document.update` | Approve or request revision for a pending document | `IMPLEMENTED` |
| 321 | `document-vault` | `document.export_club_zip` | **GET** | `/api/v1/clubs/{clubId}/documents/export-zip` | `document.view` | Export authorized club/department documents as a ZIP archive | `IMPLEMENTED` |
| 322 | `document-vault` | `document.export_system_zip` | **GET** | `/api/v1/system/documents/export-zip` | `AUTHENTICATED` | Export authorized system-level documents as a ZIP archive | `IMPLEMENTED` |

---

## Scope Rules Frontend Must Reflect

- `GLOBAL` grants omit `clubId` and `departmentId`.
- `CLUB` grants include `clubId`; `DEPARTMENT` grants include `departmentId`.
- `permissionId` is the permission-definition ID. A grant ID is returned in `UserPermission.id` and is not accepted in the grant endpoint.
- Revoke calls should send `scope` and its target ID. If more than one active grant matches an underspecified revoke, the backend returns `400 AMBIGUOUS_PERMISSION_GRANT`.
- Status operations choose their permission from the target status: `user.active`/`user.inactive`, `club.active`/`club.inactive`, and `department.activate`/`department.inactive`.
- Department move uses the source department in the URL and `targetDepartmentId` in the body. It requires remove permission at the source and add permission at the target.
- 3-tier Document Vault (`SYSTEM`, `CLUB`, `DEPARTMENT`) validates `scope`, `clubId`, `departmentId`, and `visibility` (`PUBLIC_INTERNAL`, `OFFICERS`, `MEMBERS`, `DEPARTMENT_ONLY`).
- AI Chat Summarizer (`POST /api/v1/channels/{channelId}/summaries`) and AI Multilingual Translation Gateway (`GET /api/v1/public/i18n/translations`, `POST /api/v1/public/i18n/translate-batch`) connect to the configured **9router** OpenAI-compatible gateway (`AI_BASE_URL=https://router.anhchau.all1.vn/v1`, `AI_MODEL=apmarket`) with persistent PostgreSQL caching (`i18n_translations`, Flyway `V23`).
