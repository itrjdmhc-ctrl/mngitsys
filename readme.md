# Northstar IT Operations

A vanilla HTML/CSS/JavaScript Firebase IT management application.

## Run locally

Serve this folder from a local web server. Firebase modules do not load correctly from `file://` URLs. For example, use VS Code Live Server or any static server to preview local file changes before deployment. Editing or previewing files does not publish them to Netlify or deploy them.

The local preview still connects to the Firebase project configured in `app.js`. Sign-ins and Firestore changes made while using the app are therefore live data changes, even when the page itself is running locally.

## Android TV

An Android TV / Google TV WebView app for the hosted webapp is in [`android/`](./android/). It requires internet access and does not install on non-Android TV platforms.

## Firebase setup

1. Enable Email/Password in Firebase Authentication.
2. Publish `firestore.rules` in the Firebase console or with the Firebase CLI.
3. Create the first authenticated user in Firebase Authentication.
4. For a first administrator, create a Firestore document at `users/{uid}` using the UID from Firebase Authentication. Set `displayName`, `email`, `role: "Administrator"`, `status: "active"`, and a `permissions` map with `view`, `add`, `edit`, and `delete` set to `true` for every page permission (`dashboard`, `tasks`, `ticket`, `cctv`, `internet`, `voucher`, `accounts`, `telephone`, `inventory`, and `settings`). New accounts that sign in without a profile are created as Custom users with minimal permissions and cannot grant themselves elevated access.
5. The client configuration lives in `app.js`; it is not a secret. Firestore rules protect the actual records.
The requested Firestore collections are created lazily when records are added: `users`, `cctv`, `cctvCameras`, `footageReviews`, `tasks`, `internet`, `wirelessAccessPoints`, `accounts`, `telephoneSwitch`, `ipPhones`, `telephoneDevices`, `inventory`, `tickets`, `ticketSettings`, and `dailyAccomplishments`. Work Log entries support CCTV Maintenance, Internet Issue, Accounts Issue, Asset Acquisition, WebDev, Computer Maintenance, Inventory, CCTV Review, Tasks, and custom categories.

### Removing a stale user profile

Firebase Authentication accounts are managed separately from the Firestore `users` profiles. The browser app cannot list Authentication accounts, so it cannot automatically detect profiles whose Authentication accounts were deleted. After deleting an account in Firebase Authentication, an administrator can use **Settings > User management > Remove profile** to delete its Firestore profile. This action does not delete the Authentication account and does not remove any other application data. No Firestore rules change is needed when using the existing administrator permissions.

### User roles

The three roles are **Administrator**, **IT Staff**, and **Custom**. Administrator has every page permission. IT Staff can view and add Work Log entries but cannot edit or delete them; they have full access to Tasks, Tickets, and Voucher, read-only access to Surveillance, Internet, Accounts, and Telephone, and no Inventory or Settings access. Appearance is available to every signed-in role. The manual page-permission matrix and its Full Access shortcut are shown only for Custom users. Existing Viewer profiles are presented as Custom and retain their saved permissions when edited. The role presets are reflected in User Management, and `firestore.rules` enforces the IT Staff restrictions independently of saved permission values. Publish the updated rules when you are ready for those server-side restrictions to take effect; they are not deployed automatically.

The Settings > Recent activity panel shows the latest 100 recorded events and can be filtered by the account that performed an action, area (including Company Accounts and User Management), action, or text. Account-record audit details identify the affected account record without including password values.

## IT service tickets

Signed-in staff with Ticket view permission can review submissions at the Tickets section. Ticket edit permission allows staff to edit request details; changes and status updates save automatically when a field is changed. The status control remains visible while scrolling ticket details. The three-dot ticket menu can print or email a request; deleting a request requires Ticket delete permission. Available statuses are Reviewed, In Progress, Under Investigation, Forwarded to Supplier, Ready for Pickup, Completed, and On hold. New public requests start as Submitted. The public form shows a read-only Date field set to the requestor's local current date and records it as `requestDate`. After submission, requestors see a confirmation with their ticket details and can download a text receipt, print the confirmation, or submit another request. The Tickets section includes a copyable public form link (`ticket-request.html`). Requestors do not need to sign in. Ticket numbers follow `IT-REQ-DDMMYYYY####` (for example, `IT-REQ-291020260000`) and are allocated sequentially per day in a Firestore transaction to prevent duplicate numbers. The public form can create only validated `Submitted` ticket records; public clients cannot read, update, or delete tickets. File uploads are not enabled.

### Requestor email notifications

The app can send submission confirmations and status-change emails through a Google Apps Script deployed from the organization's Gmail account. The public submission endpoint requires Cloudflare Turnstile verification; status notifications require a signed-in active ticket editor. Email is sent only to the address on the submitted ticket (or the ticket read from Firestore for status notifications). The integration is opt-in until its Apps Script URL, Turnstile site key, and server-side script properties are configured. The no-setup status email draft remains available when the endpoint is not configured.

The Apps Script source and manifest are in [`apps-script/Code.gs`](./apps-script/Code.gs) and [`apps-script/appsscript.json`](./apps-script/appsscript.json). Configure the sender in a Google Apps Script project, set the `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`, `TURNSTILE_SECRET_KEY`, and `ALLOWED_HOSTNAME` script properties, and deploy as a web app executing as the sender account. Configure the matching Turnstile site key and the deployed `/exec` URL in [`ticket-notifications.js`](./ticket-notifications.js). Keep the Turnstile secret only in Apps Script properties, never in the browser. Review and authorize the Google Mail and external-request permissions during deployment. The sender's profile photo is managed separately in Google Account settings; Apps Script cannot set the Gmail sender avatar per message.

When an `Internet Voucher Request` ticket is marked `Completed`, the system creates one linked voucher record with its request date, completion date, department, and a `Details required` status. Staff can open that voucher record and fill in the code, expiration, type, data limit, and number of vouchers; its status changes to `Ready` once those details are complete. This creation is atomic with the ticket status update and will not create duplicate drafts if the status is changed again.

When a `CCTV Copy Request` or `CCTV Review Request` ticket is marked `Completed`, the system creates one linked record in Surveillance > Footage Review. The record includes the ticket number, request dates, department, requestor, work type, and description, and starts with a `Pending` review status. Staff with Surveillance permissions can manage and export these records. These work types are included in the default request form; if you already have custom work-type options saved, add them in Settings > Manage form options. Publish the updated `firestore.rules` for ticket completion and Footage Review access to work.

Staff with Settings page access and Ticket edit permission can use **Manage form options** in Settings to add, rename, and remove Department, Work type, and Priority dropdown choices. Departments and priorities support up to 50 choices; work types support up to 53 to allow 50 custom choices alongside the three required choices. Each choice is no longer than 80 characters. `CCTV Copy Request`, `CCTV Review Request`, and `Internet Voucher Request` are required work types and cannot be renamed or removed. The choices are saved in `ticketSettings/form` and are shared with the public request form.

## Tasks and Work Log

Workspace appearance is stored on each signed-in user's profile, so one user's theme selection does not change another user's theme. Publish the updated `firestore.rules` to allow users to save their own supported appearance preference.

The **Tasks** tab inside **Work Log** holds manually entered tasks with a title, description, deadline, priority, category, assignee, created date, and status. Open a task and choose **Record in Work Log** to create a linked Daily Accomplishment Report entry. The action is manual and can only be used once per task. Task and Work Log access are controlled by their respective permissions.

Users with Ticket view permission also have a **Ticket Statistics** tab in Work Log. Set a start and end date, or use the week, month, and year quick ranges, to see the total ticket count and color-keyed 2D pie charts grouped by Department and Work Type for that interval.

Publish the updated `firestore.rules` before sharing the public request form. The public form writes directly to Firestore, so rules validate request shape and restrict operations, but do not rate-limit submissions. For a public-facing deployment, enable Firebase App Check or put a rate-limited trusted endpoint in front of ticket creation to reduce spam.

## Data reset

This app does not automatically delete Firestore data on page load because that would be an unsafe destructive side effect. To start clean, delete the application collections in the Firebase console or run an explicitly reviewed Firebase Admin SDK cleanup script. Authentication users are not affected by deleting those collections.
#