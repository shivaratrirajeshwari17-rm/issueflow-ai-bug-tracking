# Security

## Controls

- Passwords are hashed with bcrypt. Public registration creates Reporter accounts only.
- Access tokens are short-lived. Refresh tokens are stored as hashes, rotated, and checked for family reuse; logout revokes the active family.
- Production cookie mutations check origin and CSRF tokens. Refresh cookies are HttpOnly, SameSite, and Secure in production.
- Express uses Helmet, a 1 MB JSON body limit, configured CORS origin, and authentication rate limits.
- Routes validate input and check project/team access. Bug updates allow only role-appropriate fields; Developers can correct category/severity only on bugs assigned to them.
- Production startup requires three different secrets of at least 32 characters: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `INTERNAL_API_KEY`. Development defaults are not accepted in production.

Generate distinct values in PowerShell, and store them in the deployment platform's secret manager:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run the command separately for each secret. Never commit generated values or place them in client-side environment variables.

## Dependency checks

CI runs `npm audit` and `pip-audit --skip-editable --ignore-vuln CVE-2026-137940`; the Python audit excludes this repository's editable packages but checks their installed dependencies. One temporary exception is recorded below.

- **CVE-2026-137940 (Pillow, pulled by Matplotlib):** the advisory identifies 13.1.0 as fixed, but at validation the configured package index offered only up to 13.0.0 and the PyPI 13.1.0 JSON endpoint returned 404. The current code does not accept user-supplied images or call Pillow's vulnerable ImageMath operations. CI suppresses only this advisory; update Pillow and remove the exception when a fixed release is available.
- **PYSEC-2026-1845:** pytest is pinned to 9.0.3, the fixed version.

## Limitations

- Production deployment, TLS termination, live CORS configuration, and secure-cookie behavior have not been verified against a hosted service.
- Model artifacts and source datasets are not included in Git. AI inference is unavailable from a clean clone until the required artifacts are supplied.
- This document describes implemented controls; it is not a certification or guarantee that the application is free of vulnerabilities.
