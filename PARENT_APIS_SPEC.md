# School Transport Management System — Parent Module API Specification

> **Scope:** Complete screen-by-screen REST & WebSocket API specification for the **Parent Module** (excluding the Auth module), mapped against [backend/src/routes/home.ts](file:///d:/Projects/school-transport-management/backend/src/routes/home.ts) and [ROLES_SCREENS_FUNCTIONALITY.txt](file:///d:/Projects/school-transport-management/ROLES_SCREENS_FUNCTIONALITY.txt).

## Conventions & Security

- **Base URL Prefix:** `/api`
- **Auth Header:** `Authorization: Bearer <JWT>`
- **Role Guard:** `requireAuth` + `requireRole('parent')`
- **Data Isolation Rule:** Every `childId`, `tripId`, `alertId`, `requestId`, `feeInvoiceId`, and `paymentId` **must** be validated against `req.user.userId` (`parent_id`) and `req.user.schoolId` so parents can never access another student's data or live bus location.
- **Status Tags:**
  - `ENHANCE EXISTING` — Endpoint exists in backend; needs extra fields/logic
  - `NEW` — To be built

---

## Summary Count by Screen

| # | Screen / Area | REST APIs | WebSocket | Total |
|---|---|---|---|---|
| 1 | Parent Home Dashboard | 2 | 0 | 2 |
| 2 | Live Bus Tracking & Trip Details | 2 | 1 | 3 |
| 3 | Alerts & Notifications Center | 4 | 0 | 4 |
| 4 | Child Transport Details | 1 | 0 | 1 |
| 5 | Attendance History | 1 | 0 | 1 |
| 6 | Leave & Pickup/Drop Change Requests | 5 | 0 | 5 |
| 7 | Transport Fee & Online Payments | 4 | 0 | 4 |
| 8 | Emergency & Transport Contacts | 1 | 0 | 1 |
| 9 | Profile, Preferences, Device, Consent & Sessions | 9 | 0 | 9 |
| | **Total (Parent Module)** | **29** | **1** | **30** |

---

## 1. Parent Home Dashboard
*Screens covered: `ParentHomeScreen`, `ChildSelectorBar`, Hero Status Card, Latest Alert Preview*

### 1.1 `GET /api/home/parent` — `ENHANCE EXISTING`
- **Purpose:** Single-call bootstrap for the Parent Home Dashboard returning all linked children, current bus/route/ETA/GPS status, latest alerts, unread count, and school emergency phone.
- **Query:** `?lang=en|ta`
- **Response (`200 OK`):**
  ```json
  {
    "role": "parent",
    "children": [
      {
        "id": 1,
        "fullName": "Aarav Kumar",
        "gradeSection": "Grade 5 - A",
        "boardingStatus": "boarded",
        "etaMinutes": 6,
        "pickupStopName": "Anna Nagar Tower Park",
        "pickupTime": "07:25 AM",
        "afternoonDropTime": "03:45 PM",
        "routeId": 10,
        "routeCode": "R-04",
        "routeName": "Anna Nagar - Main Campus",
        "tripId": 101,
        "tripDirection": "Morning Pickup",
        "tripStatus": "in_progress",
        "nextStopName": "Shanthi Colony Gate",
        "delayMinutes": 0,
        "progressPercent": 62,
        "busCode": "BUS-04",
        "registrationNumber": "TN-09-AB-4410",
        "gpsStatus": "live",
        "lastGpsAt": "2026-12-17T07:24:00Z",
        "driverName": "Karthik Raj",
        "driverPhoneMasked": "+91 98••• •3211",
        "attendantName": "Meena Kumari",
        "attendantPhoneMasked": "+91 98••• •3212"
      }
    ],
    "alerts": [],
    "unreadAlertsCount": 2,
    "emergencyPhone": "+91 44 2626 0000"
  }
  ```
- **Enhancement Note:** Currently `/api/home/parent` exists, but crew names/phones, `tripId`, `progressPercent`, and `unreadAlertsCount` are mocked on the client and should come from this response.

### 1.2 `GET /api/parent/children` — `NEW`
- **Purpose:** Lightweight endpoint to fetch or refresh the authenticated parent's linked children for `ChildSelectorBar`.
- **Response (`200 OK`):** `{ "children": [...] }`

---

## 2. Live Bus Tracking & Trip Details
*Screens covered: `LiveTrackingScreen`, `BusMap`, `TripDetailsScreen`*

### 2.1 `GET /api/parent/children/:childId/tracking` — `NEW`
- **Purpose:** Fetch live bus coordinates, GPS freshness (`live` / `stale` / `offline`), live ETA, and ordered stops with real coordinates for Google Maps rendering and offline cached stop-strip fallback.
- **Path Params:** `childId`
- **Response (`200 OK`):**
  ```json
  {
    "childId": 1,
    "tripId": 101,
    "busCode": "BUS-04",
    "registrationNumber": "TN-09-AB-4410",
    "gpsStatus": "live",
    "lastGpsAt": "2026-12-17T07:24:12Z",
    "busLocation": {
      "latitude": 13.0850,
      "longitude": 80.2101,
      "speedKmph": 28,
      "heading": 115
    },
    "etaMinutes": 6,
    "delayMinutes": 0,
    "progressPercent": 62,
    "nextStopId": 3,
    "nextStopName": "Shanthi Colony Gate",
    "stops": [
      {
        "id": 2,
        "order": 2,
        "name": "Anna Nagar Tower Park",
        "landmark": "Opposite Main Park Gate",
        "latitude": 13.0842,
        "longitude": 80.2090,
        "scheduledTime": "07:25 AM",
        "actualTime": "07:25 AM",
        "isYourStop": true,
        "isSchool": false,
        "state": "completed"
      }
    ]
  }
  ```

### 2.2 `GET /api/parent/children/:childId/trip` — `NEW`
- **Purpose:** Fetch full trip details including bus & crew details, ordered stop progress, and chronological `tripEvents` feed.
- **Path Params:** `childId`
- **Query:** `?tripId=101` *(optional; defaults to active/latest trip)*
- **Response (`200 OK`):**
  ```json
  {
    "tripId": 101,
    "tripDirection": "Morning Pickup",
    "tripStatus": "in_progress",
    "routeCode": "R-04",
    "routeName": "Anna Nagar - Main Campus",
    "busCode": "BUS-04",
    "registrationNumber": "TN-09-AB-4410",
    "driver": { "name": "Karthik Raj", "phoneMasked": "+91 98••• •3211" },
    "attendant": { "name": "Meena Kumari", "phoneMasked": "+91 98••• •3212" },
    "stops": [],
    "tripEvents": [
      {
        "id": "ev-1",
        "time": "07:10 AM",
        "title": "Trip Started",
        "description": "BUS-04 departed from depot on Route R-04.",
        "tone": "info"
      }
    ]
  }
  ```

### 2.3 `WS /ws/tracking` (Real-Time WebSocket) — `NEW`
- **Purpose:** Stream live GPS updates, geofence stop-arrival events, ETA updates, and trip status changes in real time.
- **Client Events:**
  - `subscribe_child_trip`: `{ "childId": 1 }`
  - `unsubscribe_child_trip`: `{ "childId": 1 }`
- **Server Events:**
  - `bus:location_update`: `{ "tripId": 101, "latitude": 13.085, "longitude": 80.210, "etaMinutes": 5, "progressPercent": 68, "gpsStatus": "live", "timestamp": "..." }`
  - `bus:stop_arrived`: `{ "tripId": 101, "stopId": 3, "stopName": "Shanthi Colony Gate", "actualTime": "07:34 AM", "nextStopId": 4 }`
  - `trip:status_changed`: `{ "tripId": 101, "status": "delayed", "delayMinutes": 10 }`

---

## 3. Alerts & Notifications Center
*Screens covered: `AlertsScreen`, `NotificationDetailsScreen`*

### 3.1 `GET /api/parent/alerts` — `NEW`
- **Purpose:** Fetch paginated alerts & school transport announcements (approaching stop, boarding, drop, trip, delay, emergency, general announcement).
- **Query:** `?filter=all|unread&category=approaching|boarding|drop|trip|delay|emergency|announcement&childId=1&page=1&limit=20`
- **Response (`200 OK`):**
  ```json
  {
    "unreadCount": 2,
    "total": 14,
    "alerts": [
      {
        "id": "alt-12",
        "childId": 1,
        "childName": "Aarav Kumar",
        "busCode": "BUS-04",
        "tripId": 101,
        "category": "boarding",
        "severity": "info",
        "title": "Boarded Bus BUS-04",
        "message": "Aarav boarded at Anna Nagar Tower Park at 07:25 AM.",
        "channels": ["push", "sms"],
        "unread": true,
        "eventTime": "07:25 AM",
        "createdAt": "2026-12-17T07:25:02Z"
      }
    ]
  }
  ```

### 3.2 `GET /api/parent/alerts/:alertId` — `NEW`
- **Purpose:** Fetch full details of a specific notification or announcement (including delivery channels and bus/route metadata).
- **Path Params:** `alertId`
- **Response (`200 OK`):** `{ "alert": { ... } }`

### 3.3 `PATCH /api/parent/alerts/:alertId/read` — `NEW`
- **Purpose:** Mark a single alert as read and return updated `unreadCount`.
- **Path Params:** `alertId`
- **Response (`200 OK`):** `{ "id": "alt-12", "unread": false, "unreadCount": 1 }`

### 3.4 `PATCH /api/parent/alerts/read-all` — `NEW`
- **Purpose:** Mark all alerts for the authenticated parent as read.
- **Response (`200 OK`):** `{ "unreadCount": 0 }`

---

## 4. Child Transport Details
*Screens covered: `ChildTransportDetailsScreen`*

### 4.1 `GET /api/parent/children/:childId/transport-details` — `NEW`
- **Purpose:** Fetch assigned transport profile for a child (student info, guardian scope, bus/registration, route, crew, pickup & dropoff stop + landmark + timings).
- **Path Params:** `childId`
- **Response (`200 OK`):**
  ```json
  {
    "student": {
      "id": 1,
      "fullName": "Aarav Kumar",
      "gradeSection": "Grade 5 - A",
      "schoolName": "Greenfield Public School",
      "campusName": "Main Campus"
    },
    "guardian": {
      "scope": "Primary Guardian",
      "alertPermissions": ["boarding", "proximity", "delay", "sos"]
    },
    "route": { "id": 10, "code": "R-04", "name": "Anna Nagar - Main Campus" },
    "vehicle": { "busCode": "BUS-04", "registrationNumber": "TN-09-AB-4410" },
    "crew": {
      "driverName": "Karthik Raj",
      "driverPhoneMasked": "+91 98••• •3211",
      "attendantName": "Meena Kumari",
      "attendantPhoneMasked": "+91 98••• •3212"
    },
    "schedule": {
      "pickupStopName": "Anna Nagar Tower Park",
      "pickupLandmark": "Opposite Main Park Gate",
      "morningPickupTime": "07:25 AM",
      "dropStopName": "Anna Nagar Tower Park",
      "dropLandmark": "Opposite Main Park Gate",
      "afternoonDropTime": "03:45 PM"
    }
  }
  ```

---

## 5. Attendance History
*Screens covered: `AttendanceHistoryScreen`*

### 5.1 `GET /api/parent/children/:childId/attendance` — `NEW`
- **Purpose:** Fetch boarding and deboarding attendance history per trip for the selected child, with pickup/dropoff filter and date range.
- **Path Params:** `childId`
- **Query:** `?filter=all|pickup|dropoff&fromDate=2026-12-01&toDate=2026-12-17&page=1&limit=20`
- **Response (`200 OK`):**
  ```json
  {
    "total": 24,
    "records": [
      {
        "id": "att-45",
        "tripId": 101,
        "dateLabel": "2026-12-17",
        "direction": "Morning Pickup",
        "busCode": "BUS-04",
        "stopName": "Anna Nagar Tower Park",
        "boardingStatus": "Boarded",
        "boardingTime": "07:25 AM",
        "deboardingStatus": "Dropped",
        "deboardingTime": "07:55 AM",
        "verificationMethod": "manual",
        "syncedFromOffline": false
      }
    ]
  }
  ```

---

## 6. Leave & Pickup/Drop Change Requests
*Screens covered: `RequestsScreen`, `LeaveRequestScreen`, `PickupDropChangeScreen`*

### 6.1 `GET /api/parent/requests` — `NEW`
- **Purpose:** List all transport leave and pickup/drop change requests submitted by the parent, including status (`pending` / `approved` / `rejected` / `cancelled`) and `adminRemarks`.
- **Query:** `?childId=1&type=leave|pickup_change&status=pending|approved|rejected|cancelled`
- **Response (`200 OK`):** `{ "requests": [...] }`

### 6.2 `GET /api/parent/children/:childId/available-stops` — `NEW`
- **Purpose:** Fetch official school-configured stops so the parent can select a valid stop in `PickupDropChangeScreen` (with optional custom stop text fallback).
- **Path Params:** `childId`
- **Response (`200 OK`):**
  ```json
  {
    "stops": [
      {
        "id": 3,
        "routeId": 10,
        "routeName": "Anna Nagar - Main Campus",
        "name": "Shanthi Colony Gate",
        "landmark": "Signal Junction",
        "scheduledTime": "07:35 AM"
      }
    ]
  }
  ```

### 6.3 `POST /api/parent/requests/leave` — `NEW`
- **Purpose:** Submit a transport leave request; notifies Admin and flags the child as on leave in Driver & Attendant rosters.
- **Body:**
  ```json
  {
    "childId": 1,
    "tripsAffected": "Both",
    "startDate": "2026-12-18",
    "endDate": "2026-12-18",
    "reason": "Family function"
  }
  ```
- **Response (`201 Created`):** `{ "request": { "id": "req-91", "status": "pending", ... } }`

### 6.4 `POST /api/parent/requests/pickup-change` — `NEW`
- **Purpose:** Submit a temporary or permanent pickup/drop point change request (Dynamic Pickup Management — requires Admin approval).
- **Body:**
  ```json
  {
    "childId": 1,
    "changeMode": "temporary",
    "tripsAffected": "Morning Only",
    "effectiveDate": "2026-12-18",
    "requestedStopId": 3,
    "temporaryStop": "Shanthi Colony Gate",
    "authorizedReceiver": "Lakshmi Krishnan (+91 98400 11223)",
    "reason": "Staying with grandparent for the day"
  }
  ```
- **Response (`201 Created`):** `{ "request": { "id": "req-92", "status": "pending", ... } }`

### 6.5 `PATCH /api/parent/requests/:requestId/cancel` — `NEW`
- **Purpose:** Cancel a request that is still in `pending` state.
- **Path Params:** `requestId`
- **Response (`200 OK`):** `{ "id": "req-92", "status": "cancelled" }`

---

## 7. Transport Fee & Online Payments
*Screens covered: Transport Fee & Payments Screen (from [ROLES_SCREENS_FUNCTIONALITY.txt](file:///d:/Projects/school-transport-management/ROLES_SCREENS_FUNCTIONALITY.txt) Screen 1.5 — to be added in UI)*

### 7.1 `GET /api/parent/fees` — `NEW`
- **Purpose:** Fetch transport fee summary, pending/paid invoices, due dates, and payment history per child.
- **Query:** `?childId=1`
- **Response (`200 OK`):**
  ```json
  {
    "summary": {
      "totalDue": 4500,
      "totalPaid": 9000,
      "nextDueDate": "2027-01-05",
      "currency": "INR"
    },
    "invoices": [
      {
        "id": "inv-204",
        "childId": 1,
        "childName": "Aarav Kumar",
        "termLabel": "Term 3 (Jan - Mar 2027)",
        "amount": 4500,
        "lateFee": 0,
        "dueDate": "2027-01-05",
        "status": "pending",
        "paidAt": null,
        "paymentId": null
      }
    ]
  }
  ```

### 7.2 `POST /api/parent/fees/:feeInvoiceId/create-order` — `NEW`
- **Purpose:** Create a Payment Gateway checkout order (e.g., Razorpay / PayU) for a pending invoice.
- **Path Params:** `feeInvoiceId`
- **Response (`201 Created`):** `{ "orderId": "order_xyz", "gatewayKey": "rzp_live_...", "amountInPaise": 450000, "currency": "INR", "invoiceId": "inv-204" }`

### 7.3 `POST /api/parent/fees/:feeInvoiceId/verify-payment` — `NEW`
- **Purpose:** Verify payment gateway signature/status and mark the transport fee invoice as paid.
- **Path Params:** `feeInvoiceId`
- **Body:** `{ "orderId": "order_xyz", "paymentId": "pay_abc", "signature": "..." }`
- **Response (`200 OK`):** `{ "verified": true, "invoiceStatus": "paid", "receiptId": "rcpt-88", "paidAt": "2026-12-17T12:40:00Z" }`

### 7.4 `GET /api/parent/fees/payments/:paymentId/receipt` — `NEW`
- **Purpose:** Fetch structured receipt details and downloadable PDF receipt URL.
- **Path Params:** `paymentId`
- **Response (`200 OK`):** `{ "receiptNumber": "RCPT-2026-0088", "schoolName": "...", "studentName": "Aarav Kumar", "termLabel": "...", "amountPaid": 4500, "paidAt": "...", "transactionRef": "pay_abc", "receiptPdfUrl": "..." }`

---

## 8. Emergency & Transport Contacts
*Screens covered: `EmergencyContactsScreen`*

### 8.1 `GET /api/parent/emergency-contacts` — `NEW`
- **Purpose:** Fetch authorized emergency & transport helpdesk contacts (24x7 SOS desk, School Transport In-Charge, Route Supervisor, and child's Bus Driver/Attendant). Cached locally for offline 1-tap calling.
- **Response (`200 OK`):**
  ```json
  {
    "contacts": [
      {
        "id": "ec-1",
        "title": "School Transport SOS Desk",
        "subtitle": "24x7 Emergency Escalation",
        "badge": "SOS",
        "phone": "+914426260000",
        "displayPhone": "+91 44 2626 0000",
        "priority": "critical"
      }
    ]
  }
  ```

---

## 9. Profile, Preferences, Push Device, Consent & Sessions
*Screens covered: `ParentProfileScreen` & DPDP Compliance Settings*

### 9.1 `GET /api/parent/profile` — `NEW`
- **Purpose:** Fetch guardian profile, linked children summary, saved `language` (`en` / `ta`), notification preferences, and DPDP consent state.
- **Response (`200 OK`):**
  ```json
  {
    "guardian": {
      "id": 4,
      "fullName": "Priya Kumar",
      "email": "parent@schoolbus.edu",
      "phone": "+91 98400 11223",
      "schoolName": "Greenfield Public School",
      "campusName": "Main Campus",
      "guardianType": "Primary Guardian"
    },
    "linkedChildren": [],
    "preferences": {
      "language": "en",
      "notifications": {
        "approachingStop": true,
        "boardingDropoff": true,
        "delaysEmergencies": true,
        "offlineMorningReminder": true
      }
    },
    "consent": {
      "consentAccepted": true,
      "policyVersion": "v1.0",
      "acceptedAt": "2026-12-01T08:00:00Z"
    }
  }
  ```

### 9.2 `PATCH /api/parent/preferences/language` — `NEW`
- **Purpose:** Persist parent's preferred language (`en` | `ta`) in DB so push notifications and DLT SMS alerts are also localized.
- **Body:** `{ "language": "ta" }`
- **Response (`200 OK`):** `{ "language": "ta" }`

### 9.3 `PATCH /api/parent/preferences/notifications` — `NEW`
- **Purpose:** Persist notification toggle settings.
- **Body:** `{ "approachingStop": true, "boardingDropoff": true, "delaysEmergencies": true, "offlineMorningReminder": false }`
- **Response (`200 OK`):** `{ "notifications": { ... } }`

### 9.4 `POST /api/parent/devices/register` — `NEW`
- **Purpose:** Register or refresh FCM (Android) / APNs (iOS) push token and device metadata for notifications.
- **Body:** `{ "deviceId": "...", "platform": "android", "pushToken": "...", "deviceName": "Pixel 8", "appVersion": "1.0.0" }`
- **Response (`200 OK`):** `{ "deviceRegistered": true, "sessionId": "sess-12" }`

### 9.5 `GET /api/parent/consent` — `NEW`
- **Purpose:** Check DPDP Act 2023 / DPDP Rules 2025 parental consent status before exposing student & live location data.
- **Response (`200 OK`):** `{ "consentAccepted": true, "policyVersion": "v1.0", "acceptedAt": "...", "purposes": ["live_gps_tracking", "attendance_alerts", "sms_notifications"] }`

### 9.6 `POST /api/parent/consent` — `NEW`
- **Purpose:** Record explicit DPDP parental consent acceptance.
- **Body:** `{ "policyVersion": "v1.0", "accepted": true, "purposes": ["live_gps_tracking", "attendance_alerts", "sms_notifications"] }`
- **Response (`200 OK`):** `{ "consentAccepted": true, "acceptedAt": "...", "policyVersion": "v1.0" }`

### 9.7 `POST /api/parent/consent/withdraw` — `NEW`
- **Purpose:** Allow parent to withdraw DPDP consent / opt out per school data privacy policy.
- **Body:** `{ "reason": "Optional reason" }`
- **Response (`200 OK`):** `{ "consentAccepted": false, "withdrawnAt": "...", "message": "..." }`

### 9.8 `GET /api/parent/sessions` — `NEW`
- **Purpose:** List active logged-in devices/sessions for the parent account.
- **Response (`200 OK`):** `{ "sessions": [{ "sessionId": "sess-12", "deviceId": "...", "deviceName": "Pixel 8", "platform": "android", "isCurrentDevice": true, "lastActiveAt": "..." }] }`

### 9.9 `DELETE /api/parent/sessions/:sessionId` — `NEW`
- **Purpose:** Revoke a specific device session and disable its push token.
- **Path Params:** `sessionId`
- **Response (`200 OK`):** `{ "revoked": true, "sessionId": "sess-12" }`

---

## Suggested Implementation Order

1. **Phase A — Wire Existing Parent UI:**
   - Enhance `GET /api/home/parent`
   - `GET /api/parent/children/:childId/tracking` + `WS /ws/tracking`
   - `GET /api/parent/children/:childId/trip` & `GET /api/parent/children/:childId/transport-details`
   - `GET /api/parent/alerts` + `PATCH read` + `PATCH read-all`
   - `GET /api/parent/requests` + `available-stops` + `POST leave` + `POST pickup-change` + `PATCH cancel`
   - `GET /api/parent/children/:childId/attendance`
   - `GET /api/parent/emergency-contacts`
   - `GET /api/parent/profile` + `PATCH preferences/language` + `PATCH preferences/notifications`
2. **Phase B — Push, DPDP Compliance & Fees:**
   - `POST /api/parent/devices/register`
   - `GET/POST /api/parent/consent` + `POST /api/parent/consent/withdraw`
   - `GET/DELETE /api/parent/sessions`
   - `GET /api/parent/fees` + `create-order` + `verify-payment` + `receipt`
