# Activate public Google login for PIKO AI

The landing page, Google authorization-code flow, token verification, account creation, server-side sessions and logout are implemented. **Real Google login remains unavailable until a Google OAuth client is configured.** Automated tests use signed test tokens and mocked Google responses; they do not prove a live Google Cloud configuration works.

## 1. Create the Google client

In [Google Cloud Console](https://console.cloud.google.com/), select or create a project for PIKO AI. Open Google Auth Platform and configure Branding, Audience, and Clients.

- Set the app name to PIKO AI and provide your actual support/contact details.
- Choose an External audience for customers outside your organization. Start in Testing with named test accounts; move the OAuth app to Production after validating sign-in. Complete any verification Google requests.
- Create an OAuth client of type **Web application**.
- Register this exact authorized redirect URI, without an extra trailing slash:

```text
https://piko-ai-workspace.amankc-aryson.chatgpt.site/auth/google/callback
```

The flow uses server redirects and only `openid email profile` scopes. It does not need a browser API key or access to Gmail/Drive. If Google requires domain ownership verification for your branding, connect a domain you control, then update the app origin and redirect URI together. Do not claim ownership of chatgpt.site.

## 2. Configure production runtime values

Store the following in the site's runtime environment, then redeploy the saved version:

| Variable | Value | Secret? |
| --- | --- | --- |
| GOOGLE_CLIENT_ID | Web application OAuth client ID | No |
| GOOGLE_CLIENT_SECRET | Matching client secret | **Yes** |
| PIKO_PUBLIC_ORIGIN | `https://piko-ai-workspace.amankc-aryson.chatgpt.site` | No |

Never put the client secret in browser JavaScript, a public repository, or chat. A local ignored `.env` is for development only; it does not configure the deployed site. The app rejects non-HTTPS Google callback origins. The localhost preview's ChatGPT login is a development simulator, not a real identity provider.

## 3. Validate before inviting customers

1. Open the public site in a fresh browser session; the landing page should load without login.
2. Click **Get start with PIKO → Sign up with Google**. Confirm Google displays the correct app and redirects back to `/workspace`.
3. Save a note, log out, and log in again with the same Google account. Confirm the note remains.
4. Sign in with a second account and confirm it cannot see the first account's notes, chats, files, or exports.
5. Cancel Google consent and repeat with an expired login attempt. Both should return a friendly retry message.
6. Confirm logout invalidates the old session, including direct API access. Confirm the Google OAuth audience is Production before inviting arbitrary users.

## Implementation and operations

- `jose` validates Google's RS256 signatures, issuer, audience, expiry, nonce and verified email.
- PKCE and browser-bound, single-use state protect the authorization code flow. Pending attempts expire after 10 minutes; only hashed browser/state values are stored.
- An opaque, random session is stored in an HttpOnly, Secure, SameSite=Lax cookie. Only its hash is stored in D1; sessions expire after 7 days and are revoked at logout or account-data deletion.
- User IDs derive from Google's stable `sub` claim. Google and existing ChatGPT identities remain separate even when email addresses match; linking accounts is not implemented.
- Migration `0001_giant_goblin_queen.sql` adds session/state storage; preserve migration `0000` unchanged.
- Failed exchanges do not log tokens or secrets. Provider tokens are not persisted. Expired session/state rows are cleaned when a login starts. Add scheduled cleanup and infrastructure rate limiting as traffic grows; the app currently caps pending login attempts globally.
- For an incident, remove the Google secret and redeploy to stop new Google logins. Revoke existing sessions by deleting rows from `auth_sessions` through an authorized database administration path. Removing the secret alone does not revoke existing sessions.
- AI replies require separate AI-provider configuration; enabling Google login does not enable AI billing or generation.

Reference: [Google's OpenID Connect server flow](https://developers.google.com/identity/openid-connect/openid-connect).
