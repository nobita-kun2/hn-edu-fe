# HNEdu Frontend

React 19, TypeScript, Vite and Oxlint frontend for the HNEdu English center. UI work follows DESIGN-SYSTEM.md and the ui-ux-pro-max skill.

## Development

- `npm ci`: install locked dependencies.
- `npm run dev`: start Vite, normally http://localhost:5173.
- `npm run build`: type-check and build dist/.
- `npm run lint`: run Oxlint.
- `npm run preview`: preview the build.

Run the backend separately on port 8080. Copy .env.example to .env.local for local overrides. VITE_API_BASE_URL selects the backend (default http://localhost:8080/api); VITE_WS_URL is optional when the WebSocket endpoint is hosted separately. VITE_* values are public: never put secrets in them.

## Routes and features

Public routes: /, /login, /forgot-password and /reset-password. Recovery links carry the token in the URL fragment; the page removes it after capture. Configure SPA fallback to index.html on the hosting server so direct recovery/deep links work.

Authenticated areas include `/admin`, `/tutor` for teachers, `/student` and `/profile`. Features include account approvals, course and class management, scheduling, quizzes with server-owned deadlines and autosave, materials, tuition collection reports, certificates and notification inboxes. The AI assistant is available at `/student/chatbot` and `/tutor/chatbot`, with streaming replies, conversation history and role-specific navigation.

Notifications use STOMP over WebSocket with REST recovery. Quiz attempts synchronize through REST polling every five seconds. Reset-password invalidates previous sessions and asks for a fresh login. Email-request success means the request was accepted, not that a message reached the inbox.

## Documentation and validation

BUSINESS-CONTEXT.md and FE-INTEGRATION-NOTES.md are synchronized with the backend. DESIGN-SYSTEM.md defines colors, typography and responsive behavior. See the backend repo's MAIL-RECOVERY.md, NOTIFICATIONS.md, QUIZ-ATTEMPTS.md and CHATBOT.md for operational details.

Run `npm test` for shared calendar-ordering and bounded-request regression checks using Node's built-in test runner. Validate with build/lint and browser checks using Playwright/Brave. Run authenticated tests with isolated fixtures; avoid changing live user data.

For a cross-role browser check, approve a student registration as Admin, enroll a test student and approve a teacher's schedule request. Check the student schedule and unread inbox. Create a timed quiz as Teacher, save a student answer, reload, then let the deadline expire. Check the result from both roles. Use the test email and reminder checks in the backend repo's MAIL-RECOVERY.md for release acceptance.

## Browser behavior and deployment

Blocking overlays use native dialogs, including focus isolation and focus return. Forms provide linked inline errors and a keyboard-accessible summary. Calendar/time inputs keep ISO values in the UI; request services preserve the existing backend wire formats. Tables have captions and keyboard-scrollable regions. Theme initialization runs before React and follows OS changes unless a manual preference is stored.

REST requests time out after 15 seconds; refresh uses 10 seconds and file transfers use 120 seconds. Class searches cancel obsolete requests. Dashboard reads are limited to four concurrent requests; this limits bursts but does not replace the per-class API calls with an aggregate endpoint.

`vercel.json` supplies SPA routing and security headers; `npm run preview` uses the same headers locally. CSP is **report-only**, with violations visible in browser developer tools and no remote reporting collector configured. Verify the real API/WebSocket, Google Fonts, avatar, PDF and YouTube origins before narrowing or enforcing it. This change prepares deployment configuration; it does not publish the site. Authentication storage and the BE contract remain unchanged.
