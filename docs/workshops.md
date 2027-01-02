# Workshop pilot

Workshops have their own registration inventory. A studio rental pays for space. The workshop fee is a separate per-person amount in whole INR, including zero for free admission. Free registration works independently of the optional Razorpay test pilot below. Live checkout requires separate server credentials and a designated host. Attendance and reminder controls are described below.

## Rollout

1. Apply the backend migration 202612160001_workshops and verify the Workshops control is Off. Deploy compatible clients before enabling discovery. Older clients ignore the added feature field.
2. In the web dashboard under Admin → Features → Workshops choose Test accounts only, add an instructor or owner and a student, review and confirm. Community remains independent. Admin access to a test rollout does not grant a hosting role.
3. In a controlled environment, try an external venue and a confirmed private studio slot. Open the invite as a tester and as an anonymous visitor. Check the last seat, duplicate attempts, roster privacy, withdrawal, close, reopen and cancellation. Test real devices and platform sharing before inviting students.
4. Apply migration `202612210002_public_workshop_links` before rolling out the clients. Verify that the web origin and app use the same API environment.

### Public workshop links

The new **Public workshop links** control starts Off, including for existing workshops. Set it under Admin → Features.

| Mode | Who can open a published invite while Workshops is enabled |
| --- | --- |
| Off | Accounts with existing workshop access |
| Test accounts only | Also selected signed-in viewers and admins |
| Everyone | Anyone with the link, including guests |

Everyone exposes **all eligible upcoming published workshops**, including posters and full venue addresses. Third parties can cache previews. Review addresses before enabling. Only share when the detail API returns `publicLink: true`. Anonymous directory browsing requires both switches set to Everyone.

Registration requires sign-in and Workshops access. Keep sandbox Workshop payments limited to testers and paid hosting limited to the configured host. Turning Workshops off disables public links and new registrations. Hosts and participants retain personal access and can close, cancel or withdraw. A cancelled workshop does not cancel its studio rental.

## API under /api/v1

- GET /features includes workshops.enabled and revision. An optional personal flag preserves the private entry point when disabled. Admin settings and history follow the Community contract at /admin/features/workshops.
- GET /workshops lists upcoming visible workshops. GET /workshops/mine includes hosted and joined records. GET /workshops/:id adds an optional base64 JPEG. GET /workshops/:id/roster returns participant names, available email and registration timestamps only to the host.
- GET /workshops/venues lists unused confirmed private instructor or owner bookings. POST /workshops accepts title, category, level, description, fee, capacity (1–500), optional JPEG poster (up to 86,000 base64 characters), plus either bookingId or venue, startsAt (UTC ISO from IST input) and minutes. The server re-encodes posters, strips metadata and derives linked times and addresses from the confirmed booking. External venues are arranged by the host. Publishing opens registration immediately.
- PATCH /workshops/:id accepts action join, leave, close, open or cancel. Seat changes serialize per workshop. A linked booking cancellation or deletion disables the workshop. A private booking can be linked once. Public studio events keep their original enrollment flow.

Lists are intended for the initial pilot. Add pagination and move the small database-backed posters to media storage before expanding to large catalogues. After uncertain network results check personal records before submitting again.

## Web entry points

The public site opens at /workshops. The student navigation contains Workshops, Schedule and Profile. Old studio and session links return to workshops. Invite links use /workshops/<uuid>. Set SITE_URL to the canonical web origin for Open Graph images. Server metadata reads anonymous data without cookies. Test link unfurling with the actual public domain before sharing.

## Three instructor venue paths

- **Book a studio** searches the studio catalogue. Select a space, fill in the workshop, choose an available time and send a private booking request. The server saves the request and workshop draft atomically. After studio approval open My workshops, refresh booking status, review and confirm Publish workshop. Approval alone never opens registration. Manage the rental separately in Bookings. Linked requests cannot be edited into public classes or moved to different times.
- **Use an existing booking** selects an unused, confirmed private reservation. Public classes already have enrollment and cannot be linked. The server supplies the date, duration and address.
- **External venue** takes an address and IST time without creating a studio reservation.

Apply migration 202612160002_workshop_drafts along with the workshop tables. POST /workshops/request takes the workshop fields plus studioId, dateTime and durationHours. It returns the private draft ID and booking. PATCH /workshops/:id with action publish checks host ownership, the feature setting, venue eligibility, future time and confirmed booking again. Drafts are private, including after approval. The host can resume on either client after submission. Unsaved form edits before sending stay on the current screen.

## Web Standard Checkout

Deploy the API and additive migration `202701020002_standard_checkout` first. In each corresponding Razorpay mode, enable **order.paid** on the existing signed workshop webhook and keep **payment_link.paid** for mobile and older holds. Verify automatic capture and the correct website before releasing web. Run a test-mode rehearsal in development first. Roll back the web client first if necessary and retain the API, webhook events and credentials for outstanding attempts.

On web, POST `/workshops/:id/payments` with the normal confirmation plus `checkout: "standard"`. New orders use the attempt UUID as receipt. The response contains a public key ID, order ID, currency, amount in paise and hold expiry. The web SDK opens in place. Checkout receives no phone prefill from OpenBee. No WhatsApp consent or private API keys go into Checkout. A mobile client continues to create Payment Links. Never create a second order or link for an existing hold.

Send only the three Razorpay handler fields to authenticated POST `/workshops/:id/payments/:attemptId/verify`. The API checks the student, stored order ID and HMAC, then fetches the order and payments. Only a matching INR capture for the full fee can grant a seat. Webhook and status reconciliation use the same locked seat assignment. The web client retries pending verification briefly, with Check payment status available after interruption. A late capture goes to host review. A bank settlement is separate from payment capture.

## Live Razorpay checkout

Deploy migration `202701020001_live_checkout` and compatible clients before configuring production. Verify merchant approval for the website and settlement bank first. Set `PAID_WORKSHOP_HOST_ID` to the single authorized host UUID. Configure a live `payment_link.paid` and `order.paid` webhook at `POST /api/v1/workshops/razorpay/webhook` on the production API. Store `RAZORPAY_LIVE_KEY_ID`, `RAZORPAY_LIVE_KEY_SECRET` and a separate `RAZORPAY_LIVE_WEBHOOK_SECRET` only on the API. Never reuse sandbox secrets.

Any live setting selects live configuration. Missing credentials block new checkout. Sandbox payment switches have no effect in live mode. Workshop access and host authorization still apply. Publish a new fee workshop with `livePayment: true`. Never convert a sandbox listing. Students and hosts must confirm live checkout and refunds with `confirm: true`, `livePayment: true` and the exact `amountPaise`. Only verified capture grants admission. To pause sales close registration, retain keys for reconciliation and refunds, and check outstanding links in the merchant dashboard.

The web form requires a mobile number on new checkout. The API stores it privately during the 30-minute hold. Capture rechecks access before saving them to registration. Review or expiry clears pending details. Resume the existing checkout without resending contact details. Edit them after confirmation.

## Razorpay test pilot

Only free workshops use ordinary registration. This section covers sandbox payments only. A test seat is not proof of funds. Do not invite real customers to pay here. Legacy fee workshops lack a payment mode. They retain their records and withdrawal access but cannot accept new registrations or reopen. Create a fresh sandbox workshop for testing.

### Enable a private rehearsal

1. Apply the additive API migration `202612200001_workshop_test_payments`. Both new switches start Off. Release compatible clients before enabling either. Older clients cannot bypass checkout through the join action.
2. In the test backend only, set `PAID_WORKSHOP_HOST_ID` to the founder's **one exact OpenBee user UUID**. Use an active instructor or studio owner account. An admin login alone cannot host. Never use a phone, email, list, or role in this setting. Keep this ID stable while refunds are pending.
3. Set `RAZORPAY_TEST_KEY_ID` (must begin with `rzp_test_`), `RAZORPAY_TEST_KEY_SECRET` and a distinct `RAZORPAY_TEST_WEBHOOK_SECRET` in backend secrets. No keys belong in client environments. In Razorpay test mode, subscribe to `payment_link.paid` at the HTTPS API origin plus `/api/v1/workshops/razorpay/webhook` with the same webhook secret. Verify the configured account supports Standard Payment Links.
4. In the web admin feature controls, choose Test accounts only for Workshops and Workshop payments. Include the founder and each test student in both. Set Paid hosting to Test accounts only with just the founder. Even Everyone cannot broaden the configured host. Community is independent. Review and confirm each switch.
5. As the founder publish a ₹499 workshop, then as a tester review and confirm, open hosted checkout, use only Razorpay test instruments and return to the workshop. Check payment status. Compare the verified registration and host payment reference to the Razorpay test dashboard. Confirm a test refund, verify the seat release, and check until processed. Repeat on a physical iPhone and Android device. Automated tests substitute the provider.
6. Turn off Workshop payments to stop new checkouts. Paid hosting also gates new fee workshops, publication, reopening and checkout. Existing links can settle until expiry. Preserve the webhook, keys and host access to reconcile open attempts and refunds. Stop future new links before removing secrets.

### Checkout rules

- The server derives paise from the stored whole INR fee. A positive fee requires `testPayment: true` on creation or studio request. Studio rentals, their approval, and free registration are independent.
- A hold lasts 30 minutes and new checkouts close 30 minutes before the start. Reopening checkout resumes the same active attempt. The server serializes capacity decisions on the workshop row and excludes expired holds. An ambiguous create is looked up by unique reference. An unresolved hold may occupy a seat until expiry.
- Only a server lookup of a matching, fully captured INR link grants a seat. The webhook verifies the original request bytes and triggers the same lookup as the authenticated check button. Browser return never counts as success. If payment arrives after expiry or cancellation, review it with the host. No extra seat is created.
- Hosts see payment status and reference separately from the confirmed roster. Withdrawal or cancellation requires manual host refund handling. If a linked venue booking is cancelled, review all its payments as well. A host refund releases the associated seat only after Razorpay reports processed. A pending response, timeout or rejection preserves registration. Explicit withdrawal remains separate. If a refund cannot be confirmed, check the payment and available test balance in Razorpay, then use Check or retry refund on the same attempt. Never issue a second refund separately. A processed refund is final. For a provider-declared failed refund, inspect the test dashboard before further action. No payouts, commissions, live keys or automatic refund promises.

### API

Under `/api/v1/workshops/:id/payments`, GET returns personal attempts or the host ledger. POST with `{"confirm":true}` creates or resumes checkout. POST `/:attemptId/check` verifies the signed-in participant's attempt. POST `/:attemptId/refund` with the same explicit confirmation starts or checks a full host refund. Checkout URLs are private. Never log or share them. Payment history is retained, and deleting associated accounts or workshops requires a separate retention decision.

Provider references include [Standard Payment Links](https://razorpay.com/docs/api/payments/payment-links/create-standard/), [link verification](https://razorpay.com/docs/api/payments/payment-links/fetch-id-standard/), [webhook signatures](https://razorpay.com/docs/webhooks/validate-test/) and [idempotent refunds](https://razorpay.com/docs/api/refunds/create-normal/).

### Refund verification

Apply the API migration `202612210001_refund_seat_ownership` before updating clients. It links unambiguous existing paid registrations to their payment attempts. Previously removed seats are not automatically restored. Reconcile historical unresolved refunds against the provider ledger before opening registration.

In test mode, confirm a payment for the last seat, then try a refund with an insufficient test balance. Check that no other user can claim the seat. Retry the same refund with sufficient test funds and confirm the seat becomes available once, after processing. A separate late capture from the same participant must never remove their current registration.

## Private workshop passes and reminders

Three admin switches default to Off. Start with testers. Public links do not grant registration, payment or pass access.

- `workshop_passes` shows the confirmed student's named QR pass and calendar actions in workshop details. Eligibility follows the student's pass switch. Only that workshop's host can verify. The QR contains only a random registration identifier. Keep it private. A withdrawal and rejoin creates a new one. The host can validate the current pass with authenticated POST `/workshops/:id/verify-pass` and JSON `{ "passId": "<uuid>" }`. This check does not record attendance. Use the separate check-in action below to record attendance.
- `workshop_emails` controls confirmation, withdrawal, cancellation and processed test refund notices.
- `workshop_reminders` schedules email 24 hours and 2 hours before start for new registrations. Past windows are skipped. Delivery rechecks eligibility and suppresses reminders over 30 minutes late. No retroactive scheduling. Configure the backend SES sender and worker before enabling either email switch.

Calendar entries are saved by the student and do not automatically sync changes. Web offers Google Calendar and an ICS file. Android and iOS open the system event editor. A new native build including expo-calendar is required.

## Free workshop rehearsal

Apply the backend migration `202612220001_workshop_tools` before the clients. New controls default to Off. Use Admin → Feature controls with **Test accounts only** and the existing designated workshop host. A public workshop never grants host access.

- **Workshop attendance** enables participant search and timestamped arrivals. Open a hosted workshop and use Scan QR pass or search for the attendee and confirm by name. Scanning records arrival. QR requires Workshop passes for the student. Manual arrival uses a separate opaque identifier. Check-in opens one hour before the session and closes at its end. Repeated requests return the original timestamp. A checked-in participant cannot withdraw.
- **Workshop editing** permits reviewed changes to an upcoming free workshop until the first arrival. Studio bookings own the dates and venue. External venues allow rescheduling in IST. Capacity must cover registrations. The server rejects a stale revision. Reload before retrying an uncertain response. Existing calendar copies must be updated manually.
- Workshop contacts must be available to both host and attendee for new web registrations. Use an Indian mobile number. The web client sends futureWhatsapp as false. A resumed order reuses its original contact. No number is supplied to Razorpay Checkout. This does not affect older clients or existing permissions.
- The host retains management controls. Participant links to the cancellation policy are removed. Old policy URLs lead to Contact. Verify merchant disclosure requirements before release.
- **Workshop emails** and **Workshop reminders** are independent. Configure AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SES_REGION and EMAIL_FROM on the API. Set OPENBEE_WEB_ORIGIN to a trusted HTTPS site for links. Confirm SES sending access and verify delivery to a tester inbox before opening to everyone. The API refuses to enable delivery without credentials and sender. Edits supersede old queued notices, schedule future reminder windows and send an update to eligible registrants. Check actual inbox delivery separately from queue acceptance.

For a rehearsal, register a tester more than 24 hours ahead, review the confirmation, then change the external workshop to start in 30 minutes. Verify the updated notice and that the original reminders no longer deliver. Check in one person with a QR and another manually. Retry the same pass and check that the count stays unchanged. Switch each tool off and refresh. Registration, withdrawal for attendees who haven't checked in and the basic roster should still work. No CSV export or automated WhatsApp delivery is included.

## Performance checks

External venue forms skip confirmed booking queries until the host selects that option. Pending publication and registration show progress while the write is locked. After a response the same workshop can show its previous title while refreshing. A known host can refresh details and roster in parallel. Private passes, contacts and controls stay hidden until fresh data arrives. No workshop data is persisted to disk by this flow.

Run `npm test -- workshops.spec.ts` after building the browser test bundle. Delayed responses cover progress, duplicate submissions, roster privacy and the absence of extra venue reads.

### Arrival and workshop timing

The roster shows the IST check-in opening time and enables manual and camera check-in from one hour before the workshop until its end. The API verifies each arrival. Students can refresh their pass to see Checked in. After arrival the QR and Withdraw action disappear. During a live workshop, the status reads In progress unless the student has checked in. See [the isolated rehearsal](../integration/README.md#workshop-rehearsal) for the full browser journey.

## Workshop creation and registration

The cover previews the title, category and level. An uploaded poster takes precedence over the default illustration. Category and duration shortcuts only edit the local draft. Hosts can still enter custom values. The venue choice controls which date and address fields appear.

Registration shows the schedule in IST, venue, price and remaining availability before the main action. Register opens a separate confirmation. Sharing contact information stays optional. Existing hosting, registration and payment controls still apply.

For a free workshop, the registration action stays within reach while reading the invitation. Review shows one spot, the event time and venue, and any optional contact choice. Going back clears the contact choice. Confirmation is required before submitting the registration. A complete external or linked venue draft shows a summary before publishing.

### Student invitation and ticket

Use **Add cover photo** in the host form to preview a JPEG, PNG or WebP behind the style and workshop title. Landscape photos work best. Keep the subject near the upper middle and avoid printed text in the image. Change or remove the photo before publishing. Without a photo, the default cover illustration remains. The host badge uses an initial from the public name. Free registration opens a slide-up confirmation sheet. Dismissing the sheet clears the optional contact choice and leaves the invitation open. While submitting, dismissal and repeated confirmation are blocked.

The private ticket requires a confirmed attendee with a pass returned by the API. Draft, cancelled, host and checked-in views omit it. Directions open Google Maps with the venue as the destination. The QR and pass code stay out of the map and calendar links.

Share workshop copies the public URL without query parameters, fragments or ticket details. If clipboard access fails, the selectable URL appears instead. A visible ticket rechecks the workshop when the browser tab becomes visible online, except during review or submission. Students can also reload the page. No self-service withdrawal is offered on web.

The invitation, confirmation sheet and pass show a single day/month tile with weekday, duration and the start–end range in IST. The end time is derived from the workshop duration. Ranges crossing noon or midnight show both AM and PM. Overnight workshops explicitly indicate the next day. Calendar links retain the full dates.

### Workshop-first discovery and self-service

Deploy the companion API migration and endpoints first. No new switch is required. Existing host, workshop, public invitation, contact, email, payment and pass permissions still apply. Discover promotes an upcoming open workshop with room before full workshops, excludes test payments and loads one detailed poster. The directory remains available separately. Studio search and community links continue to work independently.

Hosts may include an optional public guide when creating an event. It includes an instructor bio, opt-in Google photo, Instagram handle, preparation notes, prerequisites and FAQ. A Google user entering via a workshop with a usable name and no role can complete a participant profile without a separate name form. Existing roles are preserved. Signing in returns to review only for eligible free workshops. Registration always needs a separate confirmation.

Attendees can save the private QR offline and edit or remove contact choices. The pass omits repeated invitation details, withdrawal and resend. Support handles cancellation enquiries. Class withdrawal, studio booking cancellation and host workshop cancellation are separate. Only show a sent message after the provider accepts the QR email. Recheck pending status twice, then keep neutral copy if unconfirmed. Sharing copies or shares only the public invitation. Use the venue itself for directions.

Use explicit button shapes, underlined text and accent colors for actions. Do not append decorative diagonal arrows to links.

The web sign-in page keeps a validated workshop return path and shows a browser handoff for Instagram and Facebook. Losing browser storage falls back to opening the invite manually. PDF or print access is not needed for the PNG download.

### Workshop host dashboard and feedback

Start from **My workshops**. A managed workshop opens at its roster with the current headcount and check-in window. Workshop details opens the invitation and registration controls. Editing still requires the server's editable revision. Duplicate workshop copies a free event into the existing form with its guide and poster. It clears the date, time and studio booking. Review the new booking or venue and publish explicitly. No attendees, check-ins or feedback are copied.

Only those not checked in filters the roster at the door. Removing someone requires confirmation and releases an unpaid, unchecked seat before the start. A removed attendee can sign up again. No walk-ins or waiting list. The attendance rate uses the current roster. No-shows appear after the end and depend on recorded arrivals.

Under **Insights & feedback**, visitors are estimates based on a random browser or installation identifier scoped to one workshop. Source is first touch. Use the Instagram and WhatsApp links to tag campaigns. Apps often suppress referrers, so untagged traffic may look direct. Conversion counts distinct visitors with a successful free registration, including those who subsequently left. Blocking local storage or analytics can lower reported totals without blocking registration.

Checked-in participants can open a past workshop to rate it once and optionally leave up to 500 characters. The host sees ratings and comments without names. The server links feedback to the seat. There are no public reviews, referral campaigns or automatic prompts by email.

Roll out OpenBee_srv #42 and its additive migration first. No new switches or credentials. Older API responses omit the dashboard, tracking and feedback capabilities. Run the opt-in integration rehearsal only with both experiment branches or their merged versions, disposable databases and a dedicated local Redis process.

Preview captures use fictional data. [Host dashboard](workshop-dashboard.png) · [Insights](workshop-insights.png) · [Student feedback](workshop-feedback.png)

### Request feedback at the venue

With host and attendance access, open a workshop and choose **Request feedback** after the first check-in. This immediately enables private feedback for checked-in attendees, even before the scheduled end. The scheduled end still opens feedback automatically. Done hides the shared QR and refreshes the dashboard. It never closes feedback. There are no email prompts.

The QR points to the same workshop with `?feedback=1`. It contains no seat ID or credentials. Phone cameras open the website, including on phones without the app. A signed-out visitor must sign in with the account used for attendance. The server rejects unchecked and duplicate submissions. Keep ratings and comments off the display screen while presenting the code.

The count shows responses out of checked-in participants. Poll every five seconds only while displaying the board in the foreground. A lost connection displays the last known count with a reconnecting message. Deploy the backend and additive `202612310002_feedback_open` migration, then the web feedback route before distributing the mobile change.

[Phone QR](workshop-feedback-qr.png) · [Laptop QR](workshop-feedback-laptop.png). These screenshots use a sample workshop and do not accept responses.

### Workshop music and venue links

Open **Song, map & instructor details** when creating a workshop or editing an eligible free workshop. Add a YouTube watch or youtu.be link and an optional song title. The invitation opens YouTube on tap and does not load a video player.

For a precise venue, add the Google Maps share link. Use Google Maps → Share → Embed a map and paste the iframe into the embed field if you also want a compact preview. Only the approved Google Maps embed URL is stored. When a map is embedded, the invitation shows a plain venue name above the interactive map. Otherwise the name links to directions. The pass keeps its directions link with a Google Maps name search as the fallback. Changing venues requires replacing or clearing previous map links.

Deploy the API guide schema before publishing workshops with these optional fields. Existing guides and payments need no migration.
