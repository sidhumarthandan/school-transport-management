# School Transport Management System — Mobile App Plan

## 1. Product and Architecture Decision

### Recommended approach

Build **one React Native mobile application** with a shared codebase and four role-based experiences:

1. Parent
2. School Admin
3. Driver
4. Bus Attendant

The user signs in once. The backend returns the user's authorized school/campus memberships and role assignments. The app then loads the correct role-specific dashboard and navigation.

- If the user has one role, open that role's home screen directly.
- If the user has multiple authorized roles, show a role/workspace switcher after login.
- Never expose all role tabs in one common navigation bar.
- A user may have more than one role under the same account, subject to backend authorization.
- Switching roles or school/campus workspaces must clear or strictly namespace cached server data, Zustand stores, and local offline storage so data from one role/tenant cannot leak into another.
- Keep the role modules separate so Parent and Staff apps could be split later without redesigning the backend.

**Important:** Hiding a screen in the app is not access control. The backend must validate the user's role, permissions, school/campus scope and resource access on every protected request.

### Mobile scope

This plan covers the mobile application only. The School Admin experience is a mobile operations tool for monitoring and handling urgent tasks; it is not intended to reproduce every large-scale administration workflow on a phone.

### Backend and Web Admin prerequisites

Because bulk setup and fleet configuration live outside the mobile app, the backend and web portal must provide:

- **Typed API contract:** Versioned REST endpoints (OpenAPI/Zod-aligned schemas) with server-verified `schoolId` and `role` context on every request.
- **WebSocket event catalog:** Documented real-time events for trip state changes, live bus positions, attendance updates, and SOS incidents.
- **Push notification contract:** Standard FCM payload schema with deep-link targets, target role/school context, and localization template keys/variables.
- **Auth and onboarding:** Pre-registered guardian/staff phone matching, OTP rate limiting, Android SMS auto-read support, and clear error states for unregistered numbers.
- **Server-side ETA calculation:** Compute stop ETAs and route snapping on the backend so mobile clients do not incur high per-device routing API costs.

### Recommended mobile stack

| Area | Recommendation |
|---|---|
| Framework | React Native (Expo SDK) + TypeScript |
| Navigation | Expo Router (file-based routes in `src/app/`) or React Navigation (role-aware navigators) |
| Server state | TanStack Query |
| Local/global UI state | Zustand (keep state small; UI/session state only) |
| Forms and validation | React Hook Form + Zod |
| API client | Axios or a typed fetch client |
| Secure credentials | `react-native-keychain` or platform secure storage |
| Local database/cache | SQLite for offline attendance and queued actions (minimize/encrypt PII; purge closed-trip PII after sync) |
| Push notifications | Firebase Cloud Messaging |
| Maps | Google Maps (`react-native-maps`) for online display + backend-computed ETAs, wrapped in a single `BusMap` component (no offline map tiles required for MVP; use Offline Stop & Schedule fallback) |
| Real-time updates | WebSocket for Parent/Admin live subscriptions; buffered HTTP batch uploads for Driver GPS telemetry |
| Location | React Native background-location library with native config (Android Location Foreground Service + iOS background modes) |
| Monitoring & releases | Sentry or Firebase Crashlytics; EAS Build / Fastlane with minimum-version force-update gate |
| Testing | Jest + React Native Testing Library; Maestro or Detox E2E; dev GPX/route playback & weak-network simulator |

Choose Expo with a development build or React Native Community CLI after validating background location, push notifications, maps and offline requirements on the target Android/iOS versions. Do not assume Expo Go alone is sufficient for production GPS behaviour.

---

## 2. Application Navigation Model

### Shared entry flow

`Splash → Session Check → Login / OTP → Load Permissions → Role Resolver → Role Home`

The role resolver must use the roles returned by the backend, not a role value selected and trusted only on the client.

### Shared screens

| Screen | Purpose |
|---|---|
| Splash / App Initialisation | Load app configuration, minimum-version check and restore a valid session |
| Login | Phone number or configured school account sign-in (with clear unregistered-account guidance) |
| OTP Verification | Verify phone-based sign-in (with resend timer and SMS auto-read where supported) |
| Role / Workspace Selection | Show only when the account has multiple authorized roles or school memberships |
| Notification Permission | Explain and request push notification permission |
| Location Permission Education | Prominent disclosure explaining why location is needed before requesting it for an authorized trip (required for Play Store / App Store review) |
| Help & Support | Support contact and issue reporting |
| Session Expired | Re-authentication after an expired/revoked session (and quick shift handoff on shared staff devices) |

Each role module owns its own `Profile & Settings` screen (counted in each role section below) so role-specific preferences stay isolated.

Do not request background location from every user at first launch. Request the appropriate location permission in the Driver workflow when the user needs to perform an assigned trip, and explain the purpose. For multi-role accounts, deep-linking from a push notification must verify the target role/school and prompt or switch workspaces safely before opening the destination screen.

---

## 3. Parent Module

### Parent bottom navigation

`Home | Track Bus | Alerts | Profile`

### Screens and features

| Screen | Key features / actions | Priority |
|---|---|---|
| Parent Home | Child status, today's trip status, assigned bus, pickup/drop stop, estimated arrival, latest attendance, important alerts | MVP |
| Child Selector | Switch between linked children; show each child's current transport status | MVP |
| Child / Transport Details | Student details relevant to transport, assigned route, stop, bus and authorized transport information | MVP |
| Live Bus Tracking | Live bus position, route and stops, child's assigned stop, ETA, last GPS update time, GPS-stale indicator | MVP |
| Trip Details | Trip status, bus/driver details, scheduled time, route progress and recent trip events | MVP |
| Attendance History | Boarding/deboarding records by date and trip | MVP |
| Alerts & Notifications | Approaching-stop proximity alerts (e.g. 1–2 stops / 5 mins away), boarding, drop-off, trip started/completed, delays, cancellations and emergency alerts | MVP |
| Notification Details | Event time, child, trip and relevant action/information | MVP |
| Transport Leave Request | Submit or cancel a pending leave/absence request for a child and date range | Should-have |
| Pickup / Drop Change Request | Request or cancel a temporary pickup/drop change with reason, receiver details and effective date | Should-have |
| Request History | View request status, approval/rejection and remarks | Should-have |
| Emergency Contacts | View school transport contact and configured emergency contact details | MVP |
| Profile & Settings | Guardian profile (primary/secondary guardian scope), language, notification preferences, logout | MVP |

### Parent dashboard guidance

- Put the child's current status and next relevant action first.
- Make the child selector prominent for guardians with multiple children.
- Support pre-registered primary and secondary guardians with clear custody/alert permissions defined by the school.
- Show the GPS update timestamp. If the location is stale, clearly say that the bus location may not be current.
- Do not imply that a bus is live when the device has stopped sending location updates.
- Keep emergency contact access easy to find.

### Parent UI & Visual Design Specification (Implemented Baseline)

Use the following UI standards, states, and screen layouts when generating or extending the Parent module UI:

#### 1. Design tokens & shared UI primitives
- **Palette:** Primary Navy (`#0F2942`), School Bus Amber Accent (`#F59E0B` / `#B45309`), Canvas (`#F8FAFC`), Card Surface (`#FFFFFF`), Muted Surface (`#F1F5F9`), Semantic badges (`success #15803D`, `warning #B45309`, `error #DC2626`, `info #0369A1`).
- **Shared primitives:** `ScreenContainer` (SafeArea + KeyboardAvoidingView + ScrollView), `AppButton` (`primary | accent | outline | ghost`, min height `52px`), `AppInput` (label, prefix badge like `+91`, password visibility toggle, focus/error borders, helper text), `StatusBadge`, `LanguageToggle` (`EN | தமிழ்`), and `ChildSelectorBar` (horizontal linked-child cards with grade & bus number).
- **Localization:** Support instant switching between English (`en`) and Tamil (`ta`), keeping labels concise and wrapping cleanly for longer Tamil strings.

#### 2. Three required tracking / connectivity UI states
Both **Parent Home** and **Live Bus Tracking** must explicitly handle and visually distinguish these 3 states:
1. **`Live GPS`:** Green live badge with timestamp (e.g., `Live • Updated 07:24 AM (12s ago)`), `<BusMap />` showing progress along stops and moving bus marker, and ETA in minutes.
2. **`GPS Stale`:** Amber warning banner (`Bus GPS signal may not be current` + last received timestamp), amber last-known bus marker on `<BusMap />`, and no implication of live movement.
3. **`Offline` (Offline Stop & Schedule Fallback):** Warning banner (`You are offline — showing cached stop & schedule`), offline placeholder inside `<BusMap />` (`Map Tiles Unavailable Offline`), timings labeled **`Scheduled`** (never `Live ETA`), ordered stop timeline (`Stop 1 → Stop 2 → ★ Your Stop → School`), cached latest attendance, and offline-ready `Emergency Contacts`.

#### 3. Screen-by-screen UI blueprint (Parent & Auth)
- **Auth Flow (when standalone; skip/adapt if embedded in an existing authenticated Parent app):**
  - `Splash`: Navy background, amber bus badge, app title/tagline, loading indicator.
  - `Login`: Header with `LanguageToggle`; `PARENT PORTAL` badge; segmented tabs for **Mobile OTP** (`+91` 10-digit Indian phone validation via React Hook Form + Zod) and **School Account** (School Code, Parent ID/Email, Password); inline amber **Unregistered Number** guidance card linking to Help; footer link to Help & privacy note.
  - `OtpVerification`: Back button + `LanguageToggle`; masked phone + `Edit` link; 6-digit segmented `OtpCodeInput` boxes; `Verify & Continue` button; 30s resend countdown timer.
  - `RoleSelection`: Workspace cards (role icon, role name, school name, scope description) shown only for multi-role accounts; security note on cache clearing; `Sign Out`.
  - `HelpSupport`: Troubleshooting cards (unregistered number, delayed OTP, dual-parent access) + Transport Helpdesk card.
- **Parent Home:** Top greeting + `LanguageToggle`; `ChildSelectorBar`; status/freshness banner (`Stale` / `Offline` when applicable); primary **Hero Status Card** (bus badge, live/stale/offline badge, trip headline, assigned stop, ETA/scheduled time, latest attendance badge, `Track Bus` & `Trip Details` buttons); **Latest Alert** preview card; 2×2 **Quick Actions** grid (`Transport Details`, `Attendance History`, `Leave & Stop Requests`, `Emergency Contacts`).
- **Child / Transport Details:** Navy header card (student name, school, class/section badge, Primary/Secondary Guardian badge) + 3 detail cards: `Student & Guardian Scope`, `Assigned Route & Bus` (masked driver & attendant contact numbers), and `Assigned Stop & Schedule` (stop, landmark, morning pickup & afternoon drop-off times).
- **Live Bus Tracking:** `ChildSelectorBar`; abstracted `<BusMap />` component (`stops`, `busNumber`, `progressPercent`, `mode`, `lastUpdatedLabel`); Assigned Stop summary card with ETA/Scheduled badge and `Last GPS update`; **Ordered Route Stops Timeline** (completed/current/upcoming indicators, `★ Your Stop` tag, scheduled/actual times); `View Full Trip Details` CTA.
- **Trip Details:** Header card with trip direction badge (`Morning Pickup` / `Afternoon Drop-off`), route name, and status; `Bus & Crew` card; `Ordered Stop Progress` list; `Recent Trip Events` feed.
- **Attendance History:** `ChildSelectorBar`; filter pills (`All Trips | Pickup | Drop-off`); per-trip cards with date, bus, trip direction, stop, and separate `Boarding` and `Deboarding` status badges with timestamps.
- **Alerts & Notifications + Notification Details:** `All | Unread` filter pills with counts, unread dot & tab badge, category icon (`approaching`, `boarding`, `trip`, `delay`, `emergency`), child badge; tapping opens **Notification Details** (category badge, title, full message, `Event Time`, `Child`, `Trip & Bus`, plus `Open Bus Tracking` and `Emergency Contacts` buttons).
- **Requests (`Request History`, `Transport Leave Request`, `Pickup / Drop Change Request`):** History shows `Leave Request` / `Stop Change` actions, status pills (`PENDING | APPROVED | REJECTED | CANCELLED`), admin remarks block, and `Cancel Request` button on pending items. Leave & Change forms use Zod validation with `ChildSelectorBar`, `Trips Affected` (`Both | Morning Only | Afternoon Only`), effective date(s), temporary stop & authorized receiver field (for Stop Change), and multiline reason.
- **Emergency Contacts:** Green offline-availability banner + prioritized contact cards (School Transport Control Room, Safety/Admin Desk, Masked Route Attendant proxy, `112` Emergency) with 1-tap `tel:` call buttons.
- **Profile & Settings:** Guardian profile card (name, phone/email, school, guardian scope), `Linked Children` navigation rows, `LanguageToggle` (`EN | தமிழ்`), 4 `Notification Preferences` switches (`Approaching-stop alerts`, `Boarding & drop-off confirmations`, `Delays, cancellations & emergencies`, `Offline scheduled-time morning reminder`), shortcuts to Requests / Emergency Contacts / Help, and session actions (delegated to host app if embedded).

---

## 4. School Admin Module

### Admin bottom navigation

`Overview | Fleet | Requests | More`

### Screens and features

| Screen | Key features / actions | Priority |
|---|---|---|
| Admin Overview | Active trips, buses on road, delayed trips, GPS-disconnected buses, pending requests and open SOS incidents | MVP |
| Live Fleet Map | View active buses, status filters, route association and last GPS update | MVP |
| Fleet List | Search/filter vehicles by status, route or campus | MVP |
| Vehicle Details | Registration, capacity, assigned route, assigned staff, trip status and document summary | MVP |
| Trip Monitoring | View trip progress, stops, attendance status, mid-trip vehicle/driver substitutions and operational exceptions | MVP |
| Student Search | Search a student and view transport allocation and guardian contact information permitted to the admin | MVP |
| Student Transport Details | Assigned bus, route, stop, transport status and relevant trip/attendance information | MVP |
| Attendance Monitoring | View trip-wise boarding/deboarding status, unresolved sync conflicts and missing records | MVP |
| Requests Inbox | View leave and pickup/drop change requests | Should-have |
| Request Details / Decision | Approve or reject a request with remarks and effective date | Should-have |
| SOS & Incident Inbox | View emergency alerts, incident severity, affected trip/vehicle and current resolution status | MVP |
| Incident Details | Contact relevant staff, trigger rescue/substitute vehicle handover if needed, record action/remarks and update resolution status | MVP |
| Driver / Attendant Details | View assigned staff and contact details within admin permissions | Should-have |
| Notifications / Announcements | View operational notifications and send permitted transport announcements | Should-have |
| Vehicle Document Status | View expiry reminders for insurance, fitness, permit and pollution documents (under `fleet` module) | Should-have |
| More / Admin Profile | Campus context, profile, settings, help and logout | MVP |

### Admin mobile design guidance

- Make the home screen an **operations overview**, not a large collection of charts.
- Prioritise exceptions: SOS, delayed trip, GPS unavailable, trip not started and attendance mismatch.
- Use filters for campus, route, vehicle and trip status, according to the admin's permissions.
- Keep bulk imports, extensive configuration and large report-building workflows out of the initial mobile scope.
- Admins should only see students, campuses, vehicles and staff within their assigned scope.

---

## 5. Driver Module

### Driver bottom navigation

`Home | Route | Trips | Profile`

### Screens and features

| Screen | Key features / actions | Priority |
|---|---|---|
| Driver Home | Assigned trip (pickup or drop-off), start time, route, vehicle, battery/background-GPS readiness check and trip status | MVP |
| Assigned Trip Details | Route summary, ordered stops, student count, attendant details and trip instructions | MVP |
| Pre-Trip Vehicle Checklist | Confirm basic vehicle readiness and report a problem before starting | Should-have |
| Start Trip Confirmation | Confirm assigned vehicle/trip (or substitute handover) and start trip; begin Foreground Service GPS sharing | MVP |
| Route / Navigation | Route map, ordered stops, next stop and external turn-by-turn navigation hand-off (Google/Apple Maps) | MVP |
| Trip Status | Current trip state, elapsed trip information and operational alerts | MVP |
| Student / Passenger Summary | Assigned student count and stop-wise summary (plus stationary-only attendance check if no attendant is assigned and enabled by admin) | MVP |
| SOS / Emergency | Trigger emergency alert with trip and location context (always accessible, even while moving) | MVP |
| Incident Report | Report breakdown, accident, route issue or other incident with description and optional photo (stationary only) | Should-have |
| End Trip Confirmation | Mandatory empty-bus physical sweep ("no child left behind"), confirm trip completion and stop GPS sharing | MVP |
| Trip History | View completed and cancelled assigned trips | Should-have |
| Driver Profile & Settings | Driver details, language, permissions, battery optimization status and quick shift logout | MVP |

### Driver safety guidance

- Design for very large touch targets, minimal text and minimal steps.
- Enforce a moving-vehicle UI lock using GPS speed (e.g., > 5–10 km/h): block typing-heavy actions and forms while moving, while keeping the **SOS button** and glanceable next-stop card accessible.
- Require stationary confirmation for starting/ending a trip, submitting incidents, or any optional attendance check.
- Use voice guidance or hand off turn-by-turn directions to native navigation apps rather than rendering complex turn-by-turn UI inside the app.
- Track location only for an authorized active trip using a persistent Foreground Service notification, buffering GPS points locally over HTTP batch uploads with adaptive intervals and accuracy filtering.
- Surface an in-app OEM battery-optimization / background-restriction warning on `Driver Home` so OS power managers do not silently kill GPS tracking.
- If an attendant is assigned, attendance must be handled by the attendant rather than the driver. For routes without an attendant, decide explicitly before pilot whether attendance is disabled or restricted to stationary stop checks.

---

## 6. Bus Attendant Module

### Attendant bottom navigation

`Home | Students | Attendance | Profile`

### Screens and features

| Screen | Key features / actions | Priority |
|---|---|---|
| Attendant Home | Assigned trip, route, next stop, student count and attendance progress | MVP |
| Assigned Trip Details | Trip information, bus/driver details, route and ordered stops | MVP |
| Stop-wise Student List | Show students assigned to the current/selected stop; search and identify pending attendance | MVP |
| Student Details | Student name, photo if configured, class/section, stop and authorized guardian contact | MVP |
| Boarding Verification | Mark student as boarded (stop-by-stop on pickup; bulk school gate verification on drop-off to prevent wrong-bus boarding); prevent duplicate boarding records | MVP |
| Deboarding Verification | Mark student as dropped (bulk school arrival on pickup; stop-by-stop on drop-off with authorized guardian/receiver check where configured); flag mismatches | MVP |
| Attendance Summary | Boarded, not boarded, dropped and pending counts for the trip | MVP |
| Absent / Not Boarded List | Identify students expected at a stop who were not marked boarded (including approved leave exclusions) | MVP |
| Parent Contact | Call an authorized guardian via masked/proxy calling or audited in-app call trigger without exposing raw numbers permanently | Should-have |
| SOS / Incident | Trigger SOS, report a student/vehicle incident, or initiate mid-trip rescue bus student handover | MVP |
| Offline Sync Status | Show locally saved attendance, pending sync, sync conflicts and sync errors | MVP |
| Trip Completion Review | Reconcile expected, boarded and dropped counts, block/escalate un-dropped students and confirm empty-bus sweep before completing | MVP |
| Trip History | View previous assigned trips and attendance summaries | Should-have |
| Attendant Profile & Settings | Profile, language, permissions and quick shift logout | MVP |

### Attendance workflow

- **Morning pickup:** `Open Assigned Trip → Select Stop → Mark Boarding Stop-by-Stop → Bulk School Arrival Deboarding → Empty-Bus Sweep → Sync / Complete`
- **Afternoon drop-off:** `Open Assigned Trip → School Gate Boarding Check (Prevent Wrong Bus) → Select Stop → Mark Deboarding (+ Guardian Hand-Off Check) → Empty-Bus Sweep → Sync / Complete`

#### Offline integrity and conflict rules

- Attendance must work when network connectivity is unavailable.
- Store offline actions in SQLite with `tripId`, `studentId`, `action`, `occurredAt` timestamp and device-generated unique `operationId`.
- Sync safely when connectivity returns using `operationId` idempotency to prevent duplicates.
- Define deterministic reconciliation rules: e.g., reject duplicate state transitions, flag **Admin override vs. delayed offline action** conflicts in `Offline Sync Status` and Admin `Attendance Monitoring`, and handle records that sync after trip closure for admin review rather than silently dropping them.
- Do not silently complete a trip if any student remains `boarded` without deboarding or if expected attendance records are unresolved.
- Purge locally cached student photos and guardian contact PII once the trip is synced and closed.
- MVP can use manual in-app verification. QR/NFC/RFID can be considered later after the basic workflow is reliable.

---

## 7. Role and Permission Matrix

| Capability | Parent | School Admin | Driver | Attendant |
|---|---:|---:|---:|---:|
| View own linked child/children | Yes | Within admin scope | No, unless separately authorised | Assigned trip only |
| View live bus location | Child's assigned bus | Assigned campus/fleet scope | Own assigned trip | Own assigned trip |
| View trip details | Child's trip | Assigned admin scope | Assigned trips | Assigned trips |
| Start / end trip | No | No, unless explicitly permitted | Assigned trip | No |
| Mark boarding / deboarding | No | Monitor/correct only if permitted and audited | Optional only if no attendant and explicitly enabled | Assigned trip |
| Submit leave / pickup request | Yes | Review / decide | No | No |
| Manage requests | No | Within admin scope | No | No |
| View SOS / incidents | Relevant alerts | Assigned admin scope | Own trip | Own trip |
| Create incident | No | Admin follow-up | Yes | Yes |
| Manage vehicles / routes | No | Permitted admin scope | No | No |
| View reports | Child's attendance | Permitted operational reports | Own trip history | Own trip history |

This is a starting matrix. Define granular permissions in the backend (for example `trip.start`, `attendance.mark`, `request.approve`, `fleet.view`) rather than relying only on broad role names.

---

## 8. Recommended React Native Folder Structure

Use a **feature-first modular structure**. Keep shared infrastructure in `core`, reusable UI in `shared`, and each role's screens, components, hooks and API logic inside its own feature module.

```text
school-transport-app/
├── android/
├── ios/
├── assets/
│   ├── fonts/
│   ├── icons/
│   ├── images/
│   ├── illustrations/
│   └── lottie/
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── providers/
│   │   │   ├── AppProviders.tsx
│   │   │   ├── QueryProvider.tsx
│   │   │   └── ThemeProvider.tsx
│   │   ├── navigation/
│   │   │   ├── RootNavigator.tsx
│   │   │   ├── AuthNavigator.tsx
│   │   │   ├── RoleResolver.tsx
│   │   │   ├── ParentNavigator.tsx
│   │   │   ├── AdminNavigator.tsx
│   │   │   ├── DriverNavigator.tsx
│   │   │   ├── AttendantNavigator.tsx
│   │   │   └── linking.ts
│   │   └── config/
│   │       ├── env.ts
│   │       └── appConfig.ts
│   │
│   ├── core/
│   │   ├── api/
│   │   │   ├── apiClient.ts
│   │   │   ├── endpoints.ts
│   │   │   └── apiTypes.ts
│   │   ├── auth/
│   │   │   ├── authService.ts
│   │   │   ├── sessionService.ts
│   │   │   └── tokenStorage.ts
│   │   ├── permissions/
│   │   │   ├── permission.types.ts
│   │   │   └── permissionGuard.ts
│   │   ├── realtime/
│   │   │   └── socketService.ts
│   │   ├── location/
│   │   │   ├── locationService.ts
│   │   │   ├── backgroundLocation.ts
│   │   │   └── gpsBuffer.ts
│   │   ├── notifications/
│   │   │   ├── notificationService.ts
│   │   │   └── notificationHandlers.ts
│   │   ├── telemetry/
│   │   │   └── errorReporting.ts
│   │   ├── storage/
│   │   │   ├── secureStorage.ts
│   │   │   ├── database.ts
│   │   │   └── syncQueue.ts
│   │   ├── offline/
│   │   │   ├── connectivity.ts
│   │   │   └── syncManager.ts
│   │   ├── maps/
│   │   │   └── mapConfig.ts
│   │   ├── localization/
│   │   │   ├── index.ts
│   │   │   └── translations/
│   │   │       ├── en.json
│   │   │       └── ta.json
│   │   ├── theme/
│   │   │   ├── colors.ts
│   │   │   ├── typography.ts
│   │   │   └── spacing.ts
│   │   └── utils/
│   │
│   ├── shared/
│   │   ├── components/
│   │   │   ├── AppButton/
│   │   │   ├── AppInput/
│   │   │   ├── AppHeader/
│   │   │   ├── LoadingView/
│   │   │   ├── EmptyState/
│   │   │   ├── ErrorState/
│   │   │   ├── StatusBadge/
│   │   │   └── ConfirmDialog/
│   │   ├── hooks/
│   │   ├── types/
│   │   └── constants/
│   │
│   ├── features/
│   │   ├── auth/
│   │   │   ├── screens/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   └── types/
│   │   │
│   │   ├── parent/
│   │   │   ├── dashboard/
│   │   │   ├── children/
│   │   │   ├── tracking/
│   │   │   ├── trips/
│   │   │   ├── attendance/
│   │   │   ├── notifications/
│   │   │   ├── requests/
│   │   │   └── profile/
│   │   │
│   │   ├── admin/
│   │   │   ├── dashboard/
│   │   │   ├── fleet/
│   │   │   ├── trips/
│   │   │   ├── students/
│   │   │   ├── attendance/
│   │   │   ├── requests/
│   │   │   ├── incidents/
│   │   │   ├── staff/
│   │   │   ├── notifications/
│   │   │   └── profile/
│   │   │
│   │   ├── driver/
│   │   │   ├── dashboard/
│   │   │   ├── trips/
│   │   │   ├── checklist/
│   │   │   ├── navigation/
│   │   │   ├── emergency/
│   │   │   ├── incidents/
│   │   │   └── profile/
│   │   │
│   │   └── attendant/
│   │       ├── dashboard/
│   │       ├── trips/
│   │       ├── students/
│   │       ├── attendance/
│   │       ├── offline-sync/
│   │       ├── emergency/
│   │       ├── incidents/
│   │       └── profile/
│   │
│   ├── store/
│   │   ├── authStore.ts
│   │   └── appStore.ts
│   └── types/
│       └── navigation.types.ts
│
├── __tests__/
├── .env.example
├── app.json
├── babel.config.js
├── package.json
├── tsconfig.json
└── README.md
```

### Feature folder convention

Each feature folder can follow the same internal pattern when it grows:

```text
tracking/
├── screens/
│   ├── LiveTrackingScreen.tsx
│   └── TripDetailsScreen.tsx
├── components/
│   ├── BusMap.tsx
│   └── EtaCard.tsx
├── hooks/
│   └── useLiveTracking.ts
├── services/
│   └── trackingApi.ts
├── types/
│   └── tracking.types.ts
└── index.ts
```

Do not create empty folders for every possible layer on day one. Add the folders as the feature is implemented. Keep API calls out of screen components and keep role-specific UI inside its role module.

**State boundaries:** Use TanStack Query for server state, `core/storage` (SQLite) for offline attendance/GPS queues, and `src/store/` strictly for lightweight client UI/session state (never duplicate server entities across Zustand and Query). Place Admin `Vehicle Document Status` under `features/admin/fleet/`.

### Integrating into an existing Expo Router Parent App

When dropping the Parent transport module into another Expo Router project that **already has a `features/parent/` folder**:

- **Avoid folder collisions:** Place all transport UI code under `src/features/transport/` (or `src/features/parent/transport/`) with its own `components/`, `screens/`, `store/`, `data/`, and `types/`, rather than overwriting existing `features/parent/` screens.
- **Use Expo Router file routes in `src/app/transport/`:** Create thin route files (`_layout.tsx`, `index.tsx`, `track.tsx`, `child-details.tsx`, `trip-details.tsx`, `attendance.tsx`, `alerts.tsx`, `notification-details.tsx`, `emergency-contacts.tsx`, `requests.tsx`, `leave-request.tsx`, `pickup-drop-change.tsx`) that render the screens from `features/transport/` and navigate using `router.push`, `router.back`, and `useLocalSearchParams` instead of `@react-navigation/native-stack`.
- **Reuse host auth & entry:** Omit standalone `features/auth/` screens if the host app already signs in parents; pass the host app's user/school/guardian context into the transport screens and expose a **"School Transport"** card or tab pointing to `/transport`.

---

## 9. MVP Delivery Order

### Phase 1 — App foundation
- React Native + TypeScript project setup, crash reporting (`errorReporting`) and minimum-version gate.
- Theme, shared components, typed API client and environment configuration.
- Login, OTP, session handling, secure token storage and multi-role cache isolation.
- Backend-driven role resolver and role-specific navigation.
- English and Tamil localisation foundation (verified with longer Tamil copy and dynamic font scaling).

### Phase 2 — Core transport operations (with offline & freshness foundation)
- Admin: overview, fleet list/map, vehicle details, trip monitoring and student transport lookup.
- Driver: assigned trip (pickup/drop-off), trip start/end with empty-bus sweep, Foreground Service GPS batching and OEM battery checks.
- Attendant: stop-wise/gate student list, boarding/deboarding, SQLite offline queue (`operationId`) and attendance summary.
- Parent: home, child selector, live tracking with GPS stale/offline indicators, trip details and attendance history.
- Dev GPX/route playback and weak-network simulation for pre-pilot testing.

### Phase 3 — Safety, sync hardening and communication
- Push notifications (including approaching-stop alerts), notification history and multi-role deep linking.
- SOS, incident reporting and mid-trip vehicle/driver handover.
- Parent emergency contacts and masked/audited guardian calling.
- Offline sync conflict-review UI, reconciliation alerts and post-trip PII purge.
- Play Store / App Store background-location disclosure & review readiness.

### Phase 4 — Requests and operational improvements
- Leave and pickup/drop change requests.
- Admin request review.
- Vehicle document reminders.
- Trip history and basic operational summaries.
- UX refinements from pilot feedback.

### Later enhancements — Not MVP blockers
- QR attendance, followed by NFC/RFID where justified.
- Predictive ETA and route optimisation.
- Driver behaviour analytics.
- Predictive vehicle maintenance.
- Capacity monitoring and deeper ERP integrations.

---

## 10. Non-Negotiable Engineering Rules

1. **Backend-enforced RBAC:** validate permissions and school/campus scope on every protected API.
2. **Tenant isolation:** never allow one school/campus to access another's student, trip, vehicle or guardian data without explicit authorization.
3. **Least privilege:** request only the permissions needed for the active role and task.
4. **Location privacy and compliance:** driver location collection must be tied to authorized trip activity, use a visible Foreground Service indicator, and satisfy Play Store/App Store background-location disclosure policies.
5. **Offline integrity:** attendance actions need unique operation IDs, timestamps, deterministic conflict resolution, retry handling and duplicate protection.
6. **Clear GPS freshness:** always distinguish live location from last-known location.
7. **Workspace & cache isolation:** clear/namespace query caches, stores and offline trip data on logout, role switch or trip completion.
8. **Auditability:** log sensitive admin decisions, attendance corrections, masked parent calls, SOS handling and role changes.
9. **Student data protection:** minimise personal data shown on shared or operational screens, protect offline PII at rest, and purge closed-trip student data after sync.
10. **Driver distraction safety:** lock non-essential typing/forms while the vehicle is moving while keeping SOS accessible.
11. **Accessible field UX:** readable typography, strong contrast, large controls and Tamil/English support (test Tamil string expansion, line heights and localized push templates early).
12. **Test real devices:** validate background GPS, OEM battery restrictions, notification delivery, weak connectivity and offline sync on representative Android and iOS devices.

---

## 11. Initial Screen Count (Planning Estimate)

These are screen groups, not a commitment to build every item as a unique full-page screen. Details, confirmations, filters and lightweight actions can be implemented as sheets, dialogs or reusable components. Counts below match the screen tables in Sections 2–6 directly (with `Profile & Settings` counted inside each role module).

| Module | Approximate screens |
|---|---:|
| Shared authentication and account | 8 |
| Parent | 13 |
| School Admin | 16 |
| Driver | 12 |
| Bus Attendant | 14 |

The final count should be confirmed during wireframing. Prioritise the MVP-labelled screens first and avoid building future-phase features prematurely.

## 12. Definition of MVP Done

The mobile MVP is ready for a school pilot when:

- A user can securely sign in and reach only their authorized role experience, with zero data leakage across role or school switches.
- A parent can view linked children, trip status, live/last-known bus location and attendance, and receive approaching-stop, boarding/drop-off and emergency alerts.
- An admin can monitor active trips/fleet, handle mid-trip handovers and respond to operational exceptions.
- A driver can start and complete pickup/drop-off trips, complete the mandatory empty-bus sweep, and reliably share location during the trip across target Android/iOS OEMs.
- An attendant can record stop-wise and school-gate boarding/deboarding, including during network loss, and sync without duplicate attendance or unresolved conflicts.
- Critical trip, attendance and emergency events generate localized notifications that route safely on single- and multi-role accounts.
- The app clearly reports GPS freshness, offline state, OEM battery warnings and sync failures.
- The main flows have been tested with route simulation and on actual devices under realistic weak-network conditions.
