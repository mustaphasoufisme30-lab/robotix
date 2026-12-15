# Security Summary

## Hardening Implemented for ROBOTIX
1. **Default-Deny Firestore Security Rules (`/firestore.rules`) & Schema Blueprint (`/firebase-blueprint.json`)**:
   - Enforced global default deny (`match /{document=**} { allow read, write: if false; }`).
   - Added strict schema, type, enum, length, and HTTPS/safe-data-URL checks (`isValid*()`, `isValidId()`, `isSafeUrlString()`, `isSafeHttpsOnlyOrEmpty()`) across all collections (`schools`, `requests`, `students`, `parents`, `lessons`, `exercises`, `results`, `ateliers`, `exercices_scratch`, `projets_scratch`, `admins`, `professors`, `users`).
   - Prevented privilege escalation and score/badge tampering: students cannot modify `points`, `badges`, `classe`, `groupe`, `codeEcole`, or existing quiz `results`, and cannot list or read other students' records.
   - Validated rules with `@firebase/eslint-plugin-security-rules` (0 errors, 0 warnings).

2. **Firebase Storage Rules (`/storage.rules`)**:
   - Protected `/courses/**`, `/exercises/**`, `/images/**`, `/students/{studentId}/scratch/**`, and `/students/{studentId}/ateliers/**` with role isolation, MIME allowlists, and file size caps.

3. **Authentication & RBAC Enforcement (`src/firebase.ts`, `src/App.tsx`, `src/components/ProfAuthModal.tsx`, `src/utils/security.ts`, `scripts/set-custom-claims.mjs`)**:
   - Removed the `?autostart=1` URL parameter bypass that previously unlocked `isProfMode` UI without authentication.
   - Added `verifyAuthorizedProfUser` / `resolveAuthorizedProfOrAdmin` verifying `emailVerified === true`, Custom Claims (`role: 'admin' | 'prof'`), Firestore role docs (`/admins/{uid}`, `/professors/{uid}`), and bootstrap admin allowlist (`mustaphasoufisme@gmail.com`). Unauthorized Google accounts are immediately signed out.
   - Added conditional Firebase App Check (`initializeAppCheck` + `ReCaptchaV3Provider`) when `VITE_FIREBASE_APPCHECK_SITE_KEY` is configured, plus `Secure` cookie attributes over HTTPS.

4. **Server Secret Isolation & Authenticated Backend Proxy (`vite.config.ts`, `src/utils/geminiClient.ts`, `server.ts`, `src/utils/serverSecurity.ts`)**:
   - Restricted Vite `envPrefix` strictly to `['VITE_']` so `GEMINI_API_KEY` is never bundled into browser JavaScript.
   - Routed Prof Gemini generation (`callGoogleGemini`) through `POST /api/gemini/generate`, protected by RS256 Firebase ID Token signature verification (`verifyFirebaseIdToken`), email verification + RBAC check, strict part/MIME schema validation, and server-side `x-goog-api-key` header.

5. **Injection, XSS, Upload, Anti-Bot, Rate Limiting & HTTP Security Headers (`src/utils/security.ts`, `src/utils/mediaAndPdf.ts`, `src/components/*`, `server.ts`)**:
   - Sanitized untrusted URL sinks (`href`, `src`, `iframe`) via `sanitizeSafeUrl`, blocking `javascript:`, `vbscript:`, `data:text/html`, and `data:image/svg+xml`; added `sandbox` to generic external `<iframe>` embeds in `LessonRechercheTab.tsx`.
   - Enforced strict upload allowlists (`.sb3`, `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.zip`) and rejected `.html`/`.svg`/`.js`/`.exe` uploads.
   - Added sliding-window IP rate limiters (`429 Too Many Requests` + `Retry-After`), honeypot + minimum timing anti-bot guards on forms and `/api/contact`, CSRF double-submit endpoint (`/api/auth/csrf` with `HttpOnly; SameSite=Strict`), production error sanitization, and full HTTP security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY` on `/api/*`).

## PoC Verification

| Finding / Attack Vector | Verification Proof | Result |
|---|---|---|
| `?autostart=1` Prof UI bypass | Playwright check on `http://localhost:3000/?autostart=1` + `App.tsx` code verification | **Blocked** (`ProfDashboardView` does not mount without verified Prof/Admin auth) |
| Server `GEMINI_API_KEY` leaked in Vite client bundle | `vite build` + bundle grep for `GEMINI_API_KEY` + `vite.config.ts` check | **Fixed** (`envPrefix: ['VITE_']`, `GEMINI_API_KEY` absent from `dist/`) |
| Unauthenticated / unauthorized Gmail call to `/api/gemini/generate` | Live HTTP Express PoC in `src/utils/security.test.ts` | **Blocked** (`401` without token, `403` for random Gmail RS256 token) |
| Malicious `javascript:` / `data:text/html` / `image/svg+xml` XSS & upload payloads | Unit tests in `src/utils/security.test.ts` + HTTP `400` check on `/api/gemini/generate` | **Blocked** |
| Bot spam, CSRF mismatch, and brute-force flood on `/api/contact` | Live HTTP Express PoC in `src/utils/security.test.ts` | **Blocked** (`400` honeypot/fast submit, `403` CSRF mismatch, `429` + `Retry-After` rate limit) |
| Firestore Rules static security lint | `npx eslint firestore.rules` with `@firebase/eslint-plugin-security-rules` | **Passed** (0 errors, 0 warnings; live emulator skipped in container because `java` JRE is absent) |
