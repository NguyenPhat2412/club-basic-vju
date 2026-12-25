# VJU Club Management System — Swagger / OpenAPI Inventory (189 Endpoints)

The backend assigned to this system is `backend/springboot` (Spring Boot 4.1.1 / Java 21 / PostgreSQL 16).

## Live Swagger & OpenAPI URLs

| Environment | Swagger UI | OpenAPI 3.1 JSON | Static OpenAPI YAML | Runtime API Catalog |
|---|---|---|---|---|
| **Production (HTTPS)** | `https://api.vju-club.all1.vn/swagger-ui.html` | `https://api.vju-club.all1.vn/v3/api-docs` | `https://api.vju-club.all1.vn/api-docs/phase1.yaml` | `https://api.vju-club.all1.vn/api/v1/api-catalog` |
| **Staging (HTTPS)** | `https://staging.vju-club.all1.vn/swagger-ui.html` | `https://staging.vju-club.all1.vn/v3/api-docs` | `https://staging.vju-club.all1.vn/api-docs/phase1.yaml` | `https://staging.vju-club.all1.vn/api/v1/api-catalog` |
| **Local Development** | `http://localhost:8080/swagger-ui.html` | `http://localhost:8080/v3/api-docs` | `http://localhost:8080/api-docs/phase1.yaml` | `http://localhost:8080/api/v1/api-catalog` |

- **Source catalog:** [`docs/api/catalog.yml`](catalog.yml) (synced with `backend/springboot/src/main/resources/api/catalog.yml`)
- **Source OpenAPI contract:** [`docs/api/openapi.yaml`](openapi.yaml) (synced with `backend/springboot/src/main/resources/api/phase1-openapi.yaml`)
- **All 189 endpoints** across **22 modules** are marked `IMPLEMENTED` and verified by automated PostgreSQL integration tests and static OpenAPI 3.1 contract checks (`16/16 Pass`).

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

## Complete Swagger API Endpoint List (189 Endpoints)

| # | Module | Operation ID | Method | Path | Permission / Auth | Summary | Status |
|---:|---|---|---|---|---|---|---|
| 1 | `system` | `system.apiCatalog` | **GET** | `/api/v1/api-catalog` | `PUBLIC` | List API catalog | `IMPLEMENTED` |
| 2 | `authentication` | `auth.login` | **POST** | `/api/v1/auth/login` | `PUBLIC` | Login | `IMPLEMENTED` |
| 3 | `authentication` | `auth.register` | **POST** | `/api/v1/auth/register` | `PUBLIC` | Self-register a student or member account | `IMPLEMENTED` |
| 4 | `authentication` | `auth.google` | **POST** | `/api/v1/auth/google` | `PUBLIC` | Sign in with a school Google account | `IMPLEMENTED` |
| 5 | `authentication` | `auth.google_config` | **GET** | `/api/v1/auth/google/config` | `PUBLIC` | Google sign-in settings for the login page | `IMPLEMENTED` |
| 6 | `authentication` | `auth.logout` | **POST** | `/api/v1/auth/logout` | `AUTHENTICATED` | Logout | `IMPLEMENTED` |
| 7 | `authentication` | `auth.csrf` | **GET** | `/api/v1/auth/csrf` | `PUBLIC` | Get CSRF cookie | `IMPLEMENTED` |
| 8 | `authentication` | `auth.me` | **GET** | `/api/v1/auth/me` | `AUTHENTICATED` | Get current account | `IMPLEMENTED` |
| 9 | `user-management` | `user.create` | **POST** | `/api/v1/users` | `user.create` | Create account (admin) | `IMPLEMENTED` |
| 10 | `user-profile` | `user.me` | **GET** | `/api/v1/users/me` | `AUTHENTICATED` | Get current profile | `IMPLEMENTED` |
| 11 | `user-profile` | `user.updateMe` | **PATCH** | `/api/v1/users/me` | `AUTHENTICATED` | Update current profile | `IMPLEMENTED` |
| 12 | `user-profile` | `user.list` | **GET** | `/api/v1/users` | `user.view` | List users | `IMPLEMENTED` |
| 13 | `user-profile` | `user.get` | **GET** | `/api/v1/users/{userId}` | `user.view` | Get user | `IMPLEMENTED` |
| 14 | `user-management` | `user.reset_password` | **PATCH** | `/api/v1/users/{userId}/password` | `user.reset_password` | Reset a user password (admin) | `IMPLEMENTED` |
| 15 | `user-profile` | `user.status` | **PATCH** | `/api/v1/users/{userId}/status` | `user.active \| user.inactive` | Update user status | `IMPLEMENTED` |
| 16 | `user-profile` | `user.uploadMyAvatar` | **POST** | `/api/v1/users/me/avatar` | `AUTHENTICATED` | Upload my avatar | `IMPLEMENTED` |
| 17 | `user-profile` | `user.uploadAvatar` | **POST** | `/api/v1/users/{userId}/avatar` | `user.update` | Upload avatar for a user | `IMPLEMENTED` |
| 18 | `club` | `club.listPublic` | **GET** | `/api/v1/public/clubs` | `PUBLIC` | List active clubs publicly | `IMPLEMENTED` |
| 19 | `club` | `club.listPublicCategories` | **GET** | `/api/v1/public/clubs/categories` | `PUBLIC` | List distinct active club categories publicly | `IMPLEMENTED` |
| 20 | `club` | `club.getPublic` | **GET** | `/api/v1/public/clubs/{clubId}` | `PUBLIC` | Get active club publicly | `IMPLEMENTED` |
| 21 | `club` | `club.publicLogo` | **GET** | `/api/v1/public/clubs/{clubId}/logo` | `PUBLIC` | Download public club logo | `IMPLEMENTED` |
| 22 | `user-profile` | `user.publicAvatar` | **GET** | `/api/v1/public/avatars/{fileName}` | `PUBLIC` | Download a user avatar | `IMPLEMENTED` |
| 23 | `club` | `club.publicCover` | **GET** | `/api/v1/public/clubs/{clubId}/cover` | `PUBLIC` | Download public club cover image | `IMPLEMENTED` |
| 24 | `club` | `club.list` | **GET** | `/api/v1/clubs` | `club.view` | List clubs | `IMPLEMENTED` |
| 25 | `club` | `club.get` | **GET** | `/api/v1/clubs/{clubId}` | `club.view` | Get club | `IMPLEMENTED` |
| 26 | `club` | `club.create` | **POST** | `/api/v1/clubs` | `club.create` | Create club | `IMPLEMENTED` |
| 27 | `club` | `club.update` | **PATCH** | `/api/v1/clubs/{clubId}` | `club.update` | Update club | `IMPLEMENTED` |
| 28 | `club` | `club.status` | **PATCH** | `/api/v1/clubs/{clubId}/status` | `club.active \| club.inactive` | Update club status | `IMPLEMENTED` |
| 29 | `club` | `club.uploadLogo` | **POST** | `/api/v1/clubs/{clubId}/logo` | `club.update` | Upload club logo | `IMPLEMENTED` |
| 30 | `club` | `club.uploadCover` | **POST** | `/api/v1/clubs/{clubId}/cover` | `club.update` | Upload club cover image | `IMPLEMENTED` |
| 31 | `department` | `department.list` | **GET** | `/api/v1/clubs/{clubId}/departments` | `department.view` | List departments | `IMPLEMENTED` |
| 32 | `department` | `department.get` | **GET** | `/api/v1/departments/{departmentId}` | `department.view` | Get department | `IMPLEMENTED` |
| 33 | `department` | `department.create` | **POST** | `/api/v1/clubs/{clubId}/departments` | `department.create` | Create department | `IMPLEMENTED` |
| 34 | `department` | `department.update` | **PATCH** | `/api/v1/departments/{departmentId}` | `department.update` | Update department | `IMPLEMENTED` |
| 35 | `department` | `department.status` | **PATCH** | `/api/v1/departments/{departmentId}/status` | `department.activate \| department.inactive` | Update department status | `IMPLEMENTED` |
| 36 | `membership` | `membership.list` | **GET** | `/api/v1/clubs/{clubId}/memberships` | `member.view` | List club memberships | `IMPLEMENTED` |
| 37 | `membership` | `membership.get` | **GET** | `/api/v1/memberships/{membershipId}` | `member.view_detail` | Get membership | `IMPLEMENTED` |
| 38 | `membership` | `membership.add` | **POST** | `/api/v1/clubs/{clubId}/memberships` | `member.add` | Add member | `IMPLEMENTED` |
| 39 | `membership` | `membership.update` | **PATCH** | `/api/v1/memberships/{membershipId}` | `member.update` | Update membership | `IMPLEMENTED` |
| 40 | `membership` | `membership.remove` | **DELETE** | `/api/v1/memberships/{membershipId}` | `member.remove` | Remove member | `IMPLEMENTED` |
| 41 | `department-member` | `departmentMember.list` | **GET** | `/api/v1/departments/{departmentId}/members` | `department.member.view` | List department members | `IMPLEMENTED` |
| 42 | `department-member` | `departmentMember.add` | **POST** | `/api/v1/departments/{departmentId}/members` | `department.member.add` | Assign department member | `IMPLEMENTED` |
| 43 | `department-member` | `departmentMember.remove` | **DELETE** | `/api/v1/departments/{departmentId}/members/{membershipId}` | `department.member.remove` | Remove department member | `IMPLEMENTED` |
| 44 | `permission-management` | `permission.list` | **GET** | `/api/v1/permissions` | `permission.view` | List permission catalog | `IMPLEMENTED` |
| 45 | `permission-management` | `permission.grant` | **POST** | `/api/v1/users/{userId}/permissions` | `permission.assign` | Grant permission | `IMPLEMENTED` |
| 46 | `permission-management` | `permission.revoke` | **DELETE** | `/api/v1/users/{userId}/permissions/{permissionId}` | `permission.revoke` | Revoke permission | `IMPLEMENTED` |
| 47 | `user-management` | `user.update` | **PATCH** | `/api/v1/users/{userId}` | `user.update` | Update a user profile (admin) | `IMPLEMENTED` |
| 48 | `permission-management` | `permission.revoke_by_key` | **DELETE** | `/api/v1/users/{userId}/permissions/by-key/{permissionKey}` | `permission.revoke` | Revoke permission by key | `IMPLEMENTED` |
| 49 | `authentication` | `auth.changePassword` | **POST** | `/api/v1/auth/change-password` | `AUTHENTICATED` | Change password | `IMPLEMENTED` |
| 50 | `permission-management` | `user.permissions` | **GET** | `/api/v1/users/me/permissions` | `AUTHENTICATED` | List current permissions | `IMPLEMENTED` |
| 51 | `permission-management` | `permission.userList` | **GET** | `/api/v1/users/{userId}/permissions` | `permission.view` | List user permission grants | `IMPLEMENTED` |
| 52 | `department-member` | `departmentMember.move` | **PATCH** | `/api/v1/departments/{departmentId}/members/{membershipId}` | `department.member.remove & department.member.add` | Move department member | `IMPLEMENTED` |
| 53 | `role-management` | `role.list` | **GET** | `/api/v1/roles` | `role.view` | List roles | `IMPLEMENTED` |
| 54 | `role-management` | `role.create` | **POST** | `/api/v1/roles` | `role.manage` | Create custom role | `IMPLEMENTED` |
| 55 | `role-management` | `role.get` | **GET** | `/api/v1/roles/{roleId}` | `role.view` | Get role | `IMPLEMENTED` |
| 56 | `role-management` | `role.update` | **PATCH** | `/api/v1/roles/{roleId}` | `role.manage` | Update custom role | `IMPLEMENTED` |
| 57 | `role-management` | `role.ownAssignments` | **GET** | `/api/v1/users/me/roles` | `AUTHENTICATED` | List own role assignments | `IMPLEMENTED` |
| 58 | `role-management` | `role.userAssignments` | **GET** | `/api/v1/users/{userId}/roles` | `permission.view` | List user role assignments | `IMPLEMENTED` |
| 59 | `role-management` | `role.assign` | **POST** | `/api/v1/users/{userId}/roles` | `permission.assign` | Assign role | `IMPLEMENTED` |
| 60 | `role-management` | `role.revoke` | **DELETE** | `/api/v1/users/{userId}/roles/{assignmentId}` | `permission.revoke` | Revoke role assignment | `IMPLEMENTED` |
| 61 | `permission-management` | `permission.ownEffective` | **GET** | `/api/v1/users/me/effective-permissions` | `AUTHENTICATED` | List own effective permissions | `IMPLEMENTED` |
| 62 | `permission-management` | `permission.userEffective` | **GET** | `/api/v1/users/{userId}/effective-permissions` | `permission.view` | List user effective permissions | `IMPLEMENTED` |
| 63 | `permission-management` | `permission.groups` | **GET** | `/api/v1/permissions/groups` | `permission.view` | List permissions grouped by module | `IMPLEMENTED` |
| 64 | `permission-management` | `permission.replace` | **PUT** | `/api/v1/users/{userId}/permissions` | `permission.assign` | Replace user permissions at one scope | `IMPLEMENTED` |
| 65 | `setting` | `systemSettings.get` | **GET** | `/api/v1/system-settings` | `setting.view` | Read system-wide limits | `IMPLEMENTED` |
| 66 | `setting` | `systemSettings.update` | **PUT** | `/api/v1/system-settings` | `setting.update` | Change system-wide limits | `IMPLEMENTED` |
| 67 | `audit` | `audit.list` | **GET** | `/api/v1/audit-logs` | `audit.view` | Search the audit log | `IMPLEMENTED` |
| 68 | `club-application` | `clubApplication.create` | **POST** | `/api/v1/clubs/{clubId}/applications` | `AUTHENTICATED` | Submit a club application | `IMPLEMENTED` |
| 69 | `club-application` | `clubApplication.listMine` | **GET** | `/api/v1/users/me/applications` | `AUTHENTICATED` | List my club applications | `IMPLEMENTED` |
| 70 | `club-application` | `clubApplication.reviewSummary` | **GET** | `/api/v1/applications/review-summary` | `AUTHENTICATED` | Count applications by status for clubs I review | `IMPLEMENTED` |
| 71 | `club-application` | `clubApplication.getMine` | **GET** | `/api/v1/users/me/applications/{applicationId}` | `AUTHENTICATED` | Get my club application | `IMPLEMENTED` |
| 72 | `club-application` | `clubApplication.cancel` | **PATCH** | `/api/v1/users/me/applications/{applicationId}/cancel` | `AUTHENTICATED` | Cancel a pending club application | `IMPLEMENTED` |
| 73 | `club-application` | `clubApplication.listForClub` | **GET** | `/api/v1/clubs/{clubId}/applications` | `application.view` | List club applications | `IMPLEMENTED` |
| 74 | `club-application` | `clubApplication.getForClub` | **GET** | `/api/v1/clubs/{clubId}/applications/{applicationId}` | `application.view \| application.view_detail` | Get a club application | `IMPLEMENTED` |
| 75 | `club-application` | `clubApplication.approve` | **POST** | `/api/v1/clubs/{clubId}/applications/{applicationId}/approve` | `application.approve \| application.review` | Approve a club application and create membership | `IMPLEMENTED` |
| 76 | `club-application` | `clubApplication.reject` | **POST** | `/api/v1/clubs/{clubId}/applications/{applicationId}/reject` | `application.reject \| application.review` | Reject a club application | `IMPLEMENTED` |
| 77 | `membership` | `membership.listMine` | **GET** | `/api/v1/users/me/memberships` | `AUTHENTICATED` | List my club membership history | `IMPLEMENTED` |
| 78 | `notification` | `notification.listMine` | **GET** | `/api/v1/users/me/notifications` | `AUTHENTICATED` | List my in-app notifications | `IMPLEMENTED` |
| 79 | `notification` | `notification.getMine` | **GET** | `/api/v1/users/me/notifications/{notificationId}` | `AUTHENTICATED` | Get a single notification owned by current user | `IMPLEMENTED` |
| 80 | `notification` | `notification.markRead` | **PATCH** | `/api/v1/users/me/notifications/{notificationId}/read` | `AUTHENTICATED` | Mark my notification as read | `IMPLEMENTED` |
| 81 | `document` | `document.list` | **GET** | `/api/v1/clubs/{clubId}/documents` | `document.view` | List club documents | `IMPLEMENTED` |
| 82 | `document` | `document.count` | **GET** | `/api/v1/clubs/{clubId}/documents/count` | `document.view` | Count club documents | `IMPLEMENTED` |
| 83 | `document` | `document.names` | **GET** | `/api/v1/clubs/{clubId}/documents/names` | `document.view` | List document names | `IMPLEMENTED` |
| 84 | `document` | `document.upload` | **POST** | `/api/v1/clubs/{clubId}/documents` | `document.upload` | Upload a document | `IMPLEMENTED` |
| 85 | `document` | `document.get` | **GET** | `/api/v1/documents/{documentId}` | `document.view` | Get a document | `IMPLEMENTED` |
| 86 | `document` | `document.update` | **PATCH** | `/api/v1/documents/{documentId}` | `document.update` | Rename a document | `IMPLEMENTED` |
| 87 | `document` | `document.delete` | **DELETE** | `/api/v1/documents/{documentId}` | `document.delete` | Soft-delete a document | `IMPLEMENTED` |
| 88 | `document` | `document.restore` | **POST** | `/api/v1/documents/{documentId}/restore` | `document.restore` | Restore a deleted document | `IMPLEMENTED` |
| 89 | `document` | `document.versions` | **GET** | `/api/v1/documents/{documentId}/versions` | `document.view` | List document versions | `IMPLEMENTED` |
| 90 | `document` | `document.upload_version` | **POST** | `/api/v1/documents/{documentId}/versions` | `document.upload` | Upload a new version | `IMPLEMENTED` |
| 91 | `document` | `document.download` | **GET** | `/api/v1/documents/{documentId}/download` | `document.view` | Download a document | `IMPLEMENTED` |
| 92 | `document` | `document.download_url` | **GET** | `/api/v1/documents/{documentId}/download-url` | `document.view` | Get a presigned download link | `IMPLEMENTED` |
| 93 | `notification` | `notification.markAllRead` | **PATCH** | `/api/v1/users/me/notifications/read-all` | `AUTHENTICATED` | Mark all my notifications as read | `IMPLEMENTED` |
| 94 | `notification` | `notification.broadcast` | **POST** | `/api/v1/clubs/{clubId}/notifications` | `notification.send` | Broadcast notification to club or department members | `IMPLEMENTED` |
| 95 | `event` | `event.listPublic` | **GET** | `/api/v1/public/events` | `PUBLIC` | List public club events on landing page | `IMPLEMENTED` |
| 96 | `event` | `event.create` | **POST** | `/api/v1/clubs/{clubId}/events` | `event.create` | Create a club event or schedule | `IMPLEMENTED` |
| 97 | `event` | `event.list` | **GET** | `/api/v1/clubs/{clubId}/events` | `event.view` | List club events | `IMPLEMENTED` |
| 98 | `event` | `event.get` | **GET** | `/api/v1/events/{eventId}` | `event.view` | Get an event | `IMPLEMENTED` |
| 99 | `event` | `event.update` | **PATCH** | `/api/v1/clubs/{clubId}/events/{eventId}` | `event.update` | Update an event | `IMPLEMENTED` |
| 100 | `event` | `event.register` | **POST** | `/api/v1/events/{eventId}/registrations` | `AUTHENTICATED` | Register current user for an event | `IMPLEMENTED` |
| 101 | `event` | `event.listRegistrations` | **GET** | `/api/v1/events/{eventId}/registrations` | `event.view \| event.attendance` | List event registrations | `IMPLEMENTED` |
| 102 | `event` | `event.updateRegistration` | **PATCH** | `/api/v1/events/{eventId}/registrations/{registrationId}` | `event.update` | Update participant event role or registration status | `IMPLEMENTED` |
| 103 | `event` | `event.cancelRegistration` | **PATCH** | `/api/v1/events/{eventId}/registrations/me/cancel` | `AUTHENTICATED` | Cancel my event registration | `IMPLEMENTED` |
| 104 | `event` | `event.listMyRegistrations` | **GET** | `/api/v1/users/me/event-registrations` | `AUTHENTICATED` | List my event registrations, roles, and attendance results | `IMPLEMENTED` |
| 105 | `notification` | `notification.notifyEventParticipants` | **POST** | `/api/v1/events/{eventId}/notifications` | `notification.send \| event.update` | Send notification to all registered Member and CTV participants of an event | `IMPLEMENTED` |
| 106 | `event` | `event.recordAttendance` | **PUT** | `/api/v1/events/{eventId}/attendances` | `event.attendance \| event.attendance_edit` | Record or adjust event attendance | `IMPLEMENTED` |
| 107 | `event` | `event.listAttendances` | **GET** | `/api/v1/events/{eventId}/attendances` | `event.attendance \| event.view` | List event attendance records | `IMPLEMENTED` |
| 108 | `event` | `event.myCalendar` | **GET** | `/api/v1/users/me/calendar` | `AUTHENTICATED` | List my upcoming and scheduled club events | `IMPLEMENTED` |
| 109 | `task` | `task.create` | **POST** | `/api/v1/clubs/{clubId}/tasks` | `task.create` | Create and assign a task | `IMPLEMENTED` |
| 110 | `task` | `task.list` | **GET** | `/api/v1/clubs/{clubId}/tasks` | `task.view` | List club tasks | `IMPLEMENTED` |
| 111 | `task` | `task.summarize` | **GET** | `/api/v1/clubs/{clubId}/tasks/summary` | `task.view` | Summarize club task counts matching active filters | `IMPLEMENTED` |
| 112 | `task` | `task.listMine` | **GET** | `/api/v1/users/me/tasks` | `AUTHENTICATED` | List my assigned tasks | `IMPLEMENTED` |
| 113 | `task` | `task.get` | **GET** | `/api/v1/tasks/{taskId}` | `AUTHENTICATED` | Get task detail | `IMPLEMENTED` |
| 114 | `task` | `task.update` | **PATCH** | `/api/v1/tasks/{taskId}` | `task.update \| task.create` | Reassign task, adjust deadline/priority, or reopen task | `IMPLEMENTED` |
| 115 | `notification` | `notification.notifyTaskAssignees` | **POST** | `/api/v1/tasks/{taskId}/notifications` | `notification.send \| task.update \| task.create` | Send notification to task assignee (and optional open subtask assignees) | `IMPLEMENTED` |
| 116 | `task` | `task.updateProgress` | **PATCH** | `/api/v1/tasks/{taskId}/progress` | `AUTHENTICATED` | Update task progress by assignee | `IMPLEMENTED` |
| 117 | `task` | `task.verify` | **PATCH** | `/api/v1/tasks/{taskId}/verify` | `task.verify` | Verify a completed task (DONE -> COMPLETED) | `IMPLEMENTED` |
| 118 | `chat` | `chat.createChannel` | **POST** | `/api/v1/clubs/{clubId}/channels` | `chat.send` | Create a club or department chat channel | `IMPLEMENTED` |
| 119 | `chat` | `chat.listChannels` | **GET** | `/api/v1/clubs/{clubId}/channels` | `chat.view` | List club chat channels | `IMPLEMENTED` |
| 120 | `chat` | `chat.sendMessage` | **POST** | `/api/v1/channels/{channelId}/messages` | `chat.send` | Send a message to a chat channel | `IMPLEMENTED` |
| 121 | `chat` | `chat.listMessages` | **GET** | `/api/v1/channels/{channelId}/messages` | `chat.view` | List messages in a chat channel | `IMPLEMENTED` |
| 122 | `chat` | `chat.listPinnedMessages` | **GET** | `/api/v1/channels/{channelId}/pinned-messages` | `chat.view` | List pinned messages in a chat channel | `IMPLEMENTED` |
| 123 | `chat` | `chat.pinMessage` | **POST** | `/api/v1/channels/{channelId}/messages/{messageId}/pin` | `chat.send` | Pin a message in a chat channel | `IMPLEMENTED` |
| 124 | `chat` | `chat.unpinMessage` | **DELETE** | `/api/v1/channels/{channelId}/messages/{messageId}/pin` | `chat.send` | Unpin a message in a chat channel | `IMPLEMENTED` |
| 125 | `chat` | `chat.summarize` | **POST** | `/api/v1/channels/{channelId}/summaries` | `chat.summarize` | Summarize channel messages with AI Bot | `IMPLEMENTED` |
| 126 | `chat` | `chat.listSummaries` | **GET** | `/api/v1/channels/{channelId}/summaries` | `chat.view` | List AI summaries for a channel | `IMPLEMENTED` |
| 127 | `user-management` | `user.delete` | **DELETE** | `/api/v1/users/{userId}` | `user.delete` | Delete or anonymize a user account (admin) | `IMPLEMENTED` |
| 128 | `club-application` | `clubApplicationForm.getActive` | **GET** | `/api/v1/clubs/{clubId}/application-form` | `AUTHENTICATED` | Get active application form for a club | `IMPLEMENTED` |
| 129 | `club-application` | `clubApplicationForm.list` | **GET** | `/api/v1/clubs/{clubId}/application-forms` | `application.manage_form \| application.view` | List application forms of a club | `IMPLEMENTED` |
| 130 | `club-application` | `clubApplicationForm.create` | **POST** | `/api/v1/clubs/{clubId}/application-forms` | `application.manage_form \| application.review` | Create an application form for a club | `IMPLEMENTED` |
| 131 | `club-application` | `clubApplicationForm.update` | **PUT** | `/api/v1/clubs/{clubId}/application-forms/{formId}` | `application.manage_form \| application.review` | Update a club application form | `IMPLEMENTED` |
| 132 | `club-application` | `clubApplicationForm.delete` | **DELETE** | `/api/v1/clubs/{clubId}/application-forms/{formId}` | `application.manage_form \| application.review` | Delete a club application form | `IMPLEMENTED` |
| 133 | `club-application` | `clubApplicationForm.uploadFile` | **POST** | `/api/v1/clubs/{clubId}/application-forms/{formId}/files` | `application.manage_form \| application.review` | Upload a template file to an application form | `IMPLEMENTED` |
| 134 | `club-application` | `clubApplicationForm.deleteFile` | **DELETE** | `/api/v1/clubs/{clubId}/application-forms/{formId}/files/{fileId}` | `application.manage_form \| application.review` | Delete a template file from an application form | `IMPLEMENTED` |
| 135 | `club-application` | `clubApplication.updateMine` | **PUT** | `/api/v1/users/me/applications/{applicationId}` | `AUTHENTICATED` | Update my pending club application | `IMPLEMENTED` |
| 136 | `club-application` | `clubApplication.updateForClub` | **PUT** | `/api/v1/clubs/{clubId}/applications/{applicationId}` | `application.update \| application.review` | Update club application details or notes (club reviewer) | `IMPLEMENTED` |
| 137 | `club-application` | `clubApplication.uploadFile` | **POST** | `/api/v1/applications/{applicationId}/files` | `AUTHENTICATED` | Upload an attachment to a club application | `IMPLEMENTED` |
| 138 | `club-application` | `clubApplication.deleteFile` | **DELETE** | `/api/v1/applications/{applicationId}/files/{fileId}` | `AUTHENTICATED` | Delete an attachment from a club application | `IMPLEMENTED` |
| 139 | `club-application` | `clubApplication.downloadFile` | **GET** | `/api/v1/application-files/{fileId}/download` | `AUTHENTICATED` | Download an application or form attachment | `IMPLEMENTED` |
| 140 | `role-management` | `role.getClubStructure` | **GET** | `/api/v1/clubs/{clubId}/positions` | `department.view` | Get club organizational leadership structure (PB-14.1, PB-14.2) | `IMPLEMENTED` |
| 141 | `role-management` | `role.assignClubPosition` | **PUT** | `/api/v1/clubs/{clubId}/positions` | `permission.assign` | Assign or replace club/department leadership position (PB-14.1, PB-14.2) | `IMPLEMENTED` |
| 142 | `role-management` | `role.revokeClubPosition` | **DELETE** | `/api/v1/clubs/{clubId}/positions/{assignmentId}` | `permission.revoke` | Revoke club or department leadership position | `IMPLEMENTED` |
| 143 | `statistics` | `statistics.system` | **GET** | `/api/v1/statistics/system` | `user.view` | System-wide account, club, and active role statistics | `IMPLEMENTED` |
| 144 | `statistics` | `statistics.club` | **GET** | `/api/v1/clubs/{clubId}/statistics` | `club.view \| member.view` | Club operational statistics with time-range filtering | `IMPLEMENTED` |
| 145 | `system` | `i18n.listPublicTranslations` | **GET** | `/api/v1/public/i18n/translations` | `PUBLIC` | Get cached dynamic translations for a target locale | `IMPLEMENTED` |
| 146 | `system` | `i18n.translateBatch` | **POST** | `/api/v1/public/i18n/translate-batch` | `PUBLIC` | Translate a batch of Vietnamese strings via 9router AI and store in PostgreSQL | `IMPLEMENTED` |
| 147 | `document-vault` | `document.list_system` | **GET** | `/api/v1/system/documents` | `AUTHENTICATED` | List centralized system-level documents | `IMPLEMENTED` |
| 148 | `document-vault` | `document.upload_system` | **POST** | `/api/v1/system/documents` | `document.upload` | Upload a centralized system-level document | `IMPLEMENTED` |
| 149 | `document-vault` | `document.preview` | **GET** | `/api/v1/documents/{documentId}/preview` | `document.view` | Preview a document inline through backend proxy | `IMPLEMENTED` |
| 150 | `chat-realtime` | `chat.mark_read` | **POST** | `/api/v1/channels/{channelId}/read` | `chat.view` | Mark channel messages as read | `IMPLEMENTED` |
| 151 | `chat-realtime` | `chat.uploadAttachment` | **POST** | `/api/v1/channels/{channelId}/attachments` | `chat.send` | Upload image, video, or file attachment to chat channel | `IMPLEMENTED` |
| 152 | `chat-realtime` | `chat.streamAttachment` | **GET** | `/api/v1/chat-attachments/{attachmentId}/stream` | `chat.view` | Stream or download chat attachment with ETag and HTTP 206 byte-range support | `IMPLEMENTED` |
| 153 | `chat-realtime` | `chat.listQuickReplies` | **GET** | `/api/v1/clubs/{clubId}/quick-replies` | `chat.view` | List quick reply templates for a club | `IMPLEMENTED` |
| 154 | `chat-realtime` | `chat.createQuickReply` | **POST** | `/api/v1/clubs/{clubId}/quick-replies` | `chat.send` | Create a quick reply template for a club | `IMPLEMENTED` |
| 155 | `chat-realtime` | `chat.updateQuickReply` | **PUT** | `/api/v1/clubs/{clubId}/quick-replies/{replyId}` | `chat.send` | Update a quick reply template | `IMPLEMENTED` |
| 156 | `chat-realtime` | `chat.deleteQuickReply` | **DELETE** | `/api/v1/clubs/{clubId}/quick-replies/{replyId}` | `chat.send` | Delete a quick reply template | `IMPLEMENTED` |
| 157 | `notification` | `notification.unreadSummary` | **GET** | `/api/v1/users/me/notifications/unread-summary` | `AUTHENTICATED` | Get total unread notifications and unread chat messages across clubs | `IMPLEMENTED` |
| 158 | `chat-realtime` | `chat.toggleReaction` | **PUT** | `/api/v1/channels/{channelId}/messages/{messageId}/reactions` | `chat.send` | Toggle emoji reaction on a chat message | `IMPLEMENTED` |
| 159 | `authentication` | `auth.forgotPassword` | **POST** | `/api/v1/auth/forgot-password` | `PUBLIC` | Request a 6-digit OTP password reset code via email | `IMPLEMENTED` |
| 160 | `authentication` | `auth.resetPassword` | **POST** | `/api/v1/auth/reset-password` | `PUBLIC` | Verify 6-digit OTP and set a new password | `IMPLEMENTED` |
| 161 | `setting` | `systemSettings.testSmtp` | **PUT** | `/api/v1/system-settings/smtp-test` | `setting.update` | Send a branded 3-tone test OTP email using configured SMTP settings | `IMPLEMENTED` |
| 162 | `chat` | `chat.deleteChannel` | **DELETE** | `/api/v1/clubs/{clubId}/channels/{channelId}` | `club.update` | Delete a club or department chat channel and broadcast `CHANNEL_DELETED` | `IMPLEMENTED` |
| 163 | `chat` | `chat.updateMessage` | **PATCH** | `/api/v1/channels/{channelId}/messages/{messageId}` | `chat.send` | Edit own message content in a chat channel and broadcast `MESSAGE_UPDATED` | `IMPLEMENTED` |
| 164 | `chat` | `chat.deleteMessage` | **DELETE** | `/api/v1/channels/{channelId}/messages/{messageId}` | `chat.send` | Delete own message or moderate message in a chat channel and broadcast `MESSAGE_DELETED` | `IMPLEMENTED` |
| 165 | `event` | `event.issueAttendanceQrToken` | **POST** | `/api/v1/events/{eventId}/attendances/qr-token` | `event.attendance \| event.attendance_edit` | Issue a signed short-lived QR check-in token for an event | `IMPLEMENTED` |
| 166 | `event` | `event.checkInWithQr` | **POST** | `/api/v1/events/{eventId}/attendances/qr-check-in` | `AUTHENTICATED` | Self check-in to an event using a valid QR attendance token | `IMPLEMENTED` |
| 167 | `club-application` | `clubApplication.scheduleInterview` | **PATCH** | `/api/v1/clubs/{clubId}/applications/{applicationId}/interview` | `application.review` | Schedule or update an interview / First Meeting for an application | `IMPLEMENTED` |
| 168 | `club-application` | `clubApplication.remindInterview` | **POST** | `/api/v1/clubs/{clubId}/applications/{applicationId}/interview/remind` | `application.review` | Send an idempotent interview reminder to the applicant | `IMPLEMENTED` |
| 169 | `event` | `event.discover` | **GET** | `/api/v1/events/discover` | `AUTHENTICATED` | Discover public events plus internal events of clubs the actor belongs to | `IMPLEMENTED` |
| 170 | `event` | `event.uploadMySubmission` | **POST** | `/api/v1/events/{eventId}/registrations/me/submission` | `AUTHENTICATED` | Upload a submission file for my event registration before registrationDeadline | `IMPLEMENTED` |
| 171 | `event` | `event.downloadSubmission` | **GET** | `/api/v1/events/{eventId}/registrations/{registrationId}/submission` | `AUTHENTICATED` | Download an event registration submission file | `IMPLEMENTED` |
| 172 | `club-management` | `clubFacebook.getOverview` | **GET** | `/api/v1/clubs/{clubId}/facebook` | `club.facebook.view \| club.facebook.manage \| club.view \| club.update` | Get club Facebook Fanpage connection, engagement summary, and cached posts | `IMPLEMENTED` |
| 173 | `club-management` | `clubFacebook.connectToken` | **POST** | `/api/v1/clubs/{clubId}/facebook/connect-token` | `club.facebook.manage \| club.update` | Connect a club Facebook Fanpage using a Page Access Token and sync posts | `IMPLEMENTED` |
| 174 | `club-management` | `clubFacebook.sync` | **PUT** | `/api/v1/clubs/{clubId}/facebook/sync` | `club.facebook.manage \| club.update` | Sync latest posts, likes, comments, shares, and follower counts from Facebook Graph API | `IMPLEMENTED` |
| 175 | `club-management` | `clubFacebook.disconnect` | **DELETE** | `/api/v1/clubs/{clubId}/facebook` | `club.facebook.manage \| club.update` | Disconnect Facebook Fanpage from a club and remove cached posts | `IMPLEMENTED` |
| 176 | `club-management` | `clubFacebook.startOAuth` | **GET** | `/api/v1/clubs/{clubId}/facebook/oauth/start` | `club.facebook.manage \| club.update` | Generate Meta OAuth 2.0 dialog URL for connecting a club Facebook Fanpage | `IMPLEMENTED` |
| 177 | `club-management` | `clubFacebook.oauthCallback` | **GET** | `/api/v1/integrations/facebook/oauth/callback` | `PUBLIC` | Handle Meta OAuth 2.0 callback and redirect back to club settings | `IMPLEMENTED` |
| 178 | `club-management` | `clubFacebook.listOAuthPages` | **GET** | `/api/v1/clubs/{clubId}/facebook/oauth/pages` | `club.facebook.manage \| club.update` | List managed Facebook Fanpages returned from a pending OAuth session | `IMPLEMENTED` |
| 179 | `club-management` | `clubFacebook.selectOAuthPage` | **POST** | `/api/v1/clubs/{clubId}/facebook/oauth/select` | `club.facebook.manage \| club.update` | Bind a selected Facebook Fanpage from OAuth session to the club | `IMPLEMENTED` |
| 180 | `club-management` | `clubFacebook.publicFeed` | **GET** | `/api/v1/public/clubs/{clubId}/facebook-posts` | `PUBLIC` | Get cached public Facebook Fanpage posts for a club | `IMPLEMENTED` |
| 181 | `authentication` | `auth.twoFactorSend` | **POST** | `/api/v1/auth/2fa/send` | `PUBLIC` | Send 6-digit 2FA OTP code | `IMPLEMENTED` |
| 182 | `authentication` | `auth.twoFactorVerify` | **POST** | `/api/v1/auth/2fa/verify` | `PUBLIC` | Verify 6-digit 2FA OTP code | `IMPLEMENTED` |
| 183 | `user-profile` | `user.setTwoFactor` | **PATCH** | `/api/v1/users/me/2fa` | `AUTHENTICATED` | Enable or disable optional 2FA OTP for current Tier 1-3 admin account | `IMPLEMENTED` |
| 184 | `club` | `club.usage` | **GET** | `/api/v1/clubs/{clubId}/usage` | `club.view \| document.view` | Get club storage and anti-inflation resource usage quotas | `IMPLEMENTED` |
| 185 | `event` | `event.timeline` | **GET** | `/api/v1/events/timeline` | `event.attendance \| event.attendance_edit \| event.update \| event.create \| club.update \| user.view` | Get multi-unit events GANTT timeline | `IMPLEMENTED` |
| 186 | `event` | `event.lockAttendance` | **POST** | `/api/v1/events/{eventId}/attendances/lock` | `event.attendance_edit \| event.update` | Lock and SHA-256 sign event attendance ledger | `IMPLEMENTED` |
| 187 | `event` | `event.submitFeedback` | **POST** | `/api/v1/events/{eventId}/feedbacks` | `AUTHENTICATED` | Submit post-event survey feedback | `IMPLEMENTED` |
| 188 | `event` | `event.listFeedbacks` | **GET** | `/api/v1/events/{eventId}/feedbacks` | `event.view \| event.update \| event.attendance \| club.view` | List and summarize post-event feedbacks | `IMPLEMENTED` |
| 189 | `statistics` | `report.trainingPoints` | **GET** | `/api/v1/reports/training-points` | `event.attendance \| event.attendance_edit \| event.update \| user.view` | Generate training points report by student, club, and academic term | `IMPLEMENTED` |
| 190 | `mail` | `listSystemMailTemplates` | **GET** | `/api/v1/system/mail/templates` | `setting.view` | List all system and default club email templates | `IMPLEMENTED` |
| 191 | `mail` | `updateSystemMailTemplate` | **PUT** | `/api/v1/system/mail/templates/{templateKey}` | `setting.update` | Update a system email template or club default template | `IMPLEMENTED` |
| 192 | `mail` | `resetSystemMailTemplate` | **DELETE** | `/api/v1/system/mail/templates/{templateKey}` | `setting.update` | Reset a system or club default email template to built-in content | `IMPLEMENTED` |
| 193 | `mail` | `previewSystemMailTemplate` | **PUT** | `/api/v1/system/mail/templates/{templateKey}/preview` | `setting.view` | Render live HTML/PlainText preview for a system email template | `IMPLEMENTED` |
| 194 | `mail` | `testSystemMailTemplate` | **PUT** | `/api/v1/system/mail/templates/{templateKey}/test` | `setting.update` | Send a test email for a system template | `IMPLEMENTED` |
| 195 | `mail` | `listSystemMailLogs` | **GET** | `/api/v1/system/mail/logs` | `setting.view` | List email delivery logs across the system | `IMPLEMENTED` |
| 196 | `mail` | `retrySystemMailLog` | **PUT** | `/api/v1/system/mail/logs/{logId}/retry` | `setting.update` | Retry sending a failed or skipped email from system logs | `IMPLEMENTED` |
| 197 | `mail` | `getClubMailConfig` | **GET** | `/api/v1/clubs/{clubId}/mail/config` | `club.email.view \| club.update` | Get club email sender, branding, and SMTP configuration | `IMPLEMENTED` |
| 198 | `mail` | `updateClubMailConfig` | **PUT** | `/api/v1/clubs/{clubId}/mail/config` | `club.email.manage \| club.update` | Update club email sender, branding, and optional custom SMTP configuration | `IMPLEMENTED` |
| 199 | `mail` | `testClubMailSmtp` | **PUT** | `/api/v1/clubs/{clubId}/mail/config/smtp-test` | `club.email.manage \| club.update` | Send a test email verifying the club effective SMTP transport | `IMPLEMENTED` |
| 200 | `mail` | `listClubMailTemplates` | **GET** | `/api/v1/clubs/{clubId}/mail/templates` | `club.email.view \| club.update` | List email templates for a club with fallback status | `IMPLEMENTED` |
| 201 | `mail` | `updateClubMailTemplate` | **PUT** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}` | `club.email.manage \| club.update` | Customize a club email template | `IMPLEMENTED` |
| 202 | `mail` | `resetClubMailTemplate` | **DELETE** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}` | `club.email.manage \| club.update` | Reset a club email template override back to the system default | `IMPLEMENTED` |
| 203 | `mail` | `previewClubMailTemplate` | **PUT** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}/preview` | `club.email.view \| club.update` | Render live HTML/PlainText preview for a club email template | `IMPLEMENTED` |
| 204 | `mail` | `testClubMailTemplate` | **PUT** | `/api/v1/clubs/{clubId}/mail/templates/{templateKey}/test` | `club.email.manage \| club.update` | Send a test email for a club template | `IMPLEMENTED` |
| 205 | `mail` | `listClubMailLogs` | **GET** | `/api/v1/clubs/{clubId}/mail/logs` | `club.email.view \| club.update` | List email delivery logs for a specific club | `IMPLEMENTED` |
| 206 | `mail` | `retryClubMailLog` | **PUT** | `/api/v1/clubs/{clubId}/mail/logs/{logId}/retry` | `club.email.manage \| club.update` | Retry sending a failed or skipped club email | `IMPLEMENTED` |
| 207 | `poll` | `listClubPolls` | **GET** | `/api/v1/clubs/{clubId}/polls` | `poll.view` | List internal club polls | `IMPLEMENTED` |
| 208 | `poll` | `createClubPoll` | **POST** | `/api/v1/clubs/{clubId}/polls` | `poll.create` | Create an internal club poll | `IMPLEMENTED` |
| 209 | `poll` | `deleteClubPoll` | **DELETE** | `/api/v1/clubs/{clubId}/polls/{pollId}` | `poll.create` | Delete an internal club poll | `IMPLEMENTED` |
| 210 | `poll` | `voteClubPoll` | **POST** | `/api/v1/clubs/{clubId}/polls/{pollId}/vote` | `poll.vote` | Cast or update a vote on a club poll | `IMPLEMENTED` |
| 211 | `poll` | `updateClubPollStatus` | **PATCH** | `/api/v1/clubs/{clubId}/polls/{pollId}/status` | `poll.create` | Close or reopen a club poll | `IMPLEMENTED` |
| 212 | `finance` | `listClubFinance` | **GET** | `/api/v1/clubs/{clubId}/finance` | `finance.view` | List club finance ledger with balance summary | `IMPLEMENTED` |
| 213 | `finance` | `createClubFinanceTransaction` | **POST** | `/api/v1/clubs/{clubId}/finance` | `finance.manage` | Record a club income or expense transaction | `IMPLEMENTED` |
| 214 | `finance` | `deleteClubFinanceTransaction` | **DELETE** | `/api/v1/clubs/{clubId}/finance/{txId}` | `finance.manage` | Delete a club finance transaction | `IMPLEMENTED` |
| 215 | `finance` | `updateClubFinanceTransactionStatus` | **PATCH** | `/api/v1/clubs/{clubId}/finance/{txId}/status` | `finance.manage` | Approve or reject a club finance transaction | `IMPLEMENTED` |
| 216 | `event` | `event.submitApproval` | **POST** | `/api/v1/clubs/{clubId}/events/{eventId}/submit-approval` | `event.update \| event.create` | Submit a club event plan to the Youth Union approval queue | `IMPLEMENTED` |
| 217 | `event` | `event.listApprovalQueue` | **GET** | `/api/v1/events/approval-queue` | `event.update \| event.create \| club.update` | List events pending Youth Union approval | `IMPLEMENTED` |
| 218 | `event` | `event.approve` | **POST** | `/api/v1/events/{eventId}/approve` | `event.update \| event.create \| club.update` | Approve a pending club event and open registration | `IMPLEMENTED` |
| 219 | `event` | `event.requestRevision` | **POST** | `/api/v1/events/{eventId}/request-revision` | `event.update \| event.create \| club.update` | Request revisions on a pending club event with a note | `IMPLEMENTED` |
| 220 | `event` | `event.importAttendance` | **POST** | `/api/v1/events/{eventId}/attendances/import` | `event.attendance \| event.attendance_edit` | Bulk import event attendance from CSV rows | `IMPLEMENTED` |
| 221 | `membership` | `membership.importMembers` | **POST** | `/api/v1/clubs/{clubId}/memberships/import` | `member.add` | Bulk import existing club members from CSV/Excel rows (by email or studentCode) with optional department assignment | `IMPLEMENTED` |
| 222 | `event` | `event.checkConflicts` | **GET** | `/api/v1/events/conflicts` | `event.create \| event.update` | Check overlapping events by time, venue location, and campus zone before creating or approving an event | `IMPLEMENTED` |
| 223 | `finance` | `uploadClubFinanceReceipt` | **POST** | `/api/v1/clubs/{clubId}/finance/receipts` | `finance.manage` | Upload a receipt image (PNG, JPG, WEBP, GIF, max 5MB) for a club finance transaction | `IMPLEMENTED` |
| 224 | `finance` | `downloadClubFinanceReceipt` | **GET** | `/api/v1/clubs/{clubId}/finance/{txId}/receipt` | `finance.view` | Download or preview the receipt image attached to a club finance transaction | `IMPLEMENTED` |
| 225 | `union-member` | `unionMember.list` | **GET** | `/api/v1/union-members` | `report.training_points.view` | List the Youth Union member book | `IMPLEMENTED` |
| 226 | `union-member` | `unionMember.import` | **POST** | `/api/v1/union-members/import` | `member.update` | Add or update Youth Union members by student code | `IMPLEMENTED` |
| 227 | `union-member` | `unionMember.delete` | **DELETE** | `/api/v1/union-members/{unionMemberId}` | `member.update` | Remove a member from the Youth Union member book | `IMPLEMENTED` |
| 228 | `union-member` | `unionMember.mine` | **GET** | `/api/v1/users/me/union-member` | `AUTHENTICATED` | Get my own Youth Union member record | `IMPLEMENTED` |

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
