# Sajhya SOAP (webapp demo)

A Django/MySQL port of the Sajhya Vault desktop app's patient and SOAP-note workflow, for demoing to
clinics around Nepal before a wider rollout. Single shared demo instance for now (no per-clinic
accounts yet) at `soap.sajhya.com`.

## What's here

- `config/` - Django project settings (MySQL via PyMySQL, env-driven).
- `clinic/` - the app: `models.py` (a generic `Document` table mirroring the desktop app's encrypted
  DocumentStore - one JSON record per patient/note/plan/etc.), `store.py` (put/get/list/delete),
  `clinical.py` (ported from the desktop app's `ClinicData.cs`: patients, SOAP notes, dashboard,
  letterhead), `visit_reasons.py` (ported from `VisitReasons.cs`), `views.py` (one `/api/bridge`
  endpoint that speaks the exact same `{id, cmd, args}` -> `{id, ok, data|error}` protocol the desktop
  app's native bridge used).
- `clinic/static/clinic/` and `clinic/templates/clinic/index.html` - the actual desktop app's frontend
  (`app.js`, `presets.js`, `style.css`, fonts), copied over almost unchanged. The only edit is the
  `call()` function: it now does a `fetch()` to `/api/bridge` instead of talking to WebView2's native
  message bridge. Keeping this file close to the original is deliberate - the same speciality forms,
  pain sliders, print layout etc. all come along for free and stay easy to compare against the desktop
  app.

## What works right now

Patient registration (with validation matching the desktop app), SOAP notes (draft, save, reopen,
finalise, addendum, delete-draft-only), the dashboard, letterhead, and all speciality content
(Orthopaedic through Women's health) exactly as in the desktop app. Verified end-to-end through the
real browser UI, not just the API.

## What's deferred to a later phase

Treatment plans, outcome measure scales, the decision-support rules engine (episodes, structured
assessments), PDF export/printing, licensing, and per-clinic logins (everyone currently shares one
instance). Visiting those tabs in the UI shows a plain error instead of crashing, since the frontend
code already guards for missing features. `visit_reasons.py` has the same reason codes and labels as
the desktop app, but `suggestions` (plan goals/measures) and `tests` (special tests) are empty
placeholders until `PlanSuggestions.cs` and `SpecialTests.cs` are ported too.

## Data protection choices (why, not just what)

- MySQL + the server's disk are the "encryption at rest" layer; column-level app encryption is reserved
  for the one field that matters most if a leak ever happens: a patient's **name** (`clinic/fields.py`,
  Fernet, key in `FIELD_KEY`). Everything else (clinical content, dates, visit reasons) is plain JSON,
  which keeps debugging and (at this patient volume) name search workable without over-engineering it.
- This is a deliberate middle ground for a pilot, not a permanent design - see the project discussion
  for the fuller reasoning (pseudonymization vs. true end-to-end encryption) if this scales past a demo.

## Environment variables

| Variable | Purpose | Example |
|---|---|---|
| `SECRET_KEY` | Django's cryptographic key | a long random string |
| `DEBUG` | Detailed error pages when `True` | `False` in production |
| `ALLOWED_HOSTS` | Comma-separated domains | `soap.sajhya.com` |
| `CSRF_TRUSTED_ORIGINS` | Comma-separated, with `https://` | `https://soap.sajhya.com` |
| `SECURE_SSL` | HTTPS-only cookies/redirect | `True` once the domain's SSL is confirmed working |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | MySQL connection | `sajhyavault` / `sajhyauser` / ... / `localhost` / `3306` |
| `FIELD_KEY` | Encrypts the patient name field | generate with `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` - **do this once and keep it**; losing it makes existing patient names unreadable |

## Running locally

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
set DB_PASSWORD=...
set FIELD_KEY=...
python manage.py migrate
python manage.py runserver
```

## Deploying to cPanel (shared hosting)

Same approach as the shree-nerog project: cPanel's **Setup Python App** (Phusion Passenger). Needs
Python 3.10+.

1. **Create a MySQL database and user for this app** (cPanel → MySQL® Databases, or `uapi Mysql
   create_database`/`create_user`/`set_privileges_on_database`) - separate from any database used by
   another app on the account. Note the real names cPanel gives them (it prefixes both with the
   account username, e.g. `madhyapu_sajhyavault`).
2. **Clone the repo directly under the home directory**, not inside `repositories/` - Passenger on this
   host couldn't detect the application type when the app root was nested under `repositories/`:
   - Git™ Version Control → Create → Clone URL `https://github.com/Prazzoldhau/soap-sajhya.git` →
     Repository Path `soap-sajhya`.
3. **Fix the folder permission right away** - cloning leaves the top folder `700`, which also breaks
   Passenger's app-type detection:
   ```
   chmod 755 /home2/<user>/soap-sajhya
   ```
4. **Setup Python App → Create Application**: Application root `soap-sajhya`, Application URL
   `soap.sajhya.com`, Startup file `passenger_wsgi.py`, Entry point `application`.
5. **Add the environment variables** from the table above (use the real MySQL name/user from step 1,
   `ALLOWED_HOSTS=soap.sajhya.com`, `CSRF_TRUSTED_ORIGINS=https://soap.sajhya.com`, `DEBUG=False`, and
   the same `FIELD_KEY` used elsewhere if patient records need to carry over - otherwise generate a
   fresh one for this instance).
6. **Install and migrate**, in that app's own "enter the virtualenv" terminal command:
   ```
   pip install -r requirements.txt
   python manage.py migrate
   python manage.py collectstatic --noinput
   ```
7. **Restart the app**, then open `soap.sajhya.com`. If it only shows a bare directory listing, that's
   Passenger not routing at all (check the folder permission from step 3 and the `.htaccess` cPanel
   generated in the domain's document root); if it's a 500, check that `pip install` actually ran in
   *this* app's own virtualenv (re-copy the exact "enter the virtualenv" command from this app's own
   Setup Python App page) and check `<app root>/stderr.log` for the traceback.
8. Once the domain's SSL certificate is confirmed working, set `SECURE_SSL=True` and restart again.
