# Sajhya SOAP (webapp demo)

A Django/MySQL port of the Sajhya Vault desktop app's patient and SOAP-note workflow, for demoing to
clinics around Nepal before a wider rollout. Single shared demo instance for now (no per-clinic
accounts yet) at `soap.sajhya.com`.

## What's here

- `config/` - Django project settings (MySQL via PyMySQL, env-driven).
- `clinic/` - the app: `models.py` (a generic `Document` table mirroring the desktop app's encrypted
  DocumentStore - one JSON record per patient/note/plan/etc.), `store.py` (put/get/list/delete),
  `clinical.py` (ported from the desktop app's `ClinicData.cs`: patients, SOAP notes, dashboard,
  letterhead), `visit_reasons.py` (ported from `VisitReasons.cs`), `scales.py` (ported from
  `ScaleLibrary.cs`/`ScaleScoring.cs`), `views.py` (one `/api/bridge` endpoint that speaks the exact same
  `{id, cmd, args}` -> `{id, ok, data|error}` protocol the desktop app's native bridge used).
- `clinic/decision/` - the decision-support engine, ported module-for-module from the desktop app's
  `SajhyaVault.Core/DecisionSupport/` (`data.py` <- `DecisionSupportData.cs` is the orchestration layer;
  the rest are the domain model, forms, special tests, red-flag rules, classification, and the
  treatment-plan algorithm and its ergonomics/findings rule sets).
- `clinic/static/clinic/` and `clinic/templates/clinic/index.html` - the actual desktop app's frontend
  (`app.js`, `decision-support.js`, `presets.js`, `style.css`, fonts), copied over almost unchanged. The
  only edits are the `call()` function (now does a `fetch()` to `/api/bridge` instead of talking to
  WebView2's native message bridge) and swapping patient name for patient code throughout, to match the
  no-demographic-data design below. Keeping these files close to the original is deliberate - the same
  speciality forms, pain sliders, print layout etc. all come along for free and stay easy to compare
  against the desktop app.

## What works right now

Patient registration, SOAP notes (draft, save, reopen, finalise, addendum, delete-draft-only), the
dashboard, letterhead, and all speciality content (Orthopaedic through Women's health) exactly as in
the desktop app. Outcome measure scales (all 41 from `clinic/data/scales.json`, ported from
`ScaleLibrary.cs`/`ScaleScoring.cs`): the catalogue, scoring (sum/percent/single), bands, and visit-to-
visit change tracking. Treatment plans (ported from `ClinicData.cs`'s plan methods): the full builder
(goals, baseline/target measures with dated readings, multi-phase breakdown with clinic/home-exercise
items), draft -> publish -> complete/discontinue/reopen, phase progress (only one phase "current" at a
time), goal ticking, and reading logging - plus real goal/measure suggestions per visit reason (ported
from `PlanSuggestions.cs`, resolved against the scale library) instead of empty placeholders. Verified
end-to-end through the real browser UI, not just the API - including checking the actual arithmetic
(e.g. Barthel sums to 100, bands correctly) and the state-transition rules (a draft plan rejects a
phase-status change, a published plan can't be deleted, only one phase is ever "current") against known
values and sequences, not just that a response came back.

**Decision support** (ported in full from `clinic/decision/` <- `DecisionSupportData.cs`,
`PlanAlgorithm.cs`, `PlanAlgorithmFindings.cs`, `PlanAlgorithmErgonomics.cs`, `Rules.cs`,
`Classification.cs`, `SpecialTests.cs`, `AssessmentForms.cs`, `Reminders.cs`, `Definitions.cs`):
episodes of care (one per patient per condition - low back pain or knee osteoarthritis right now -
active/discharged, one active episode per condition), structured assessments (initial/reassessment,
red flag screens, special tests, STarT Back Tool, the NICE NG226 knee OA criteria) either stand-alone
from the episode or embedded in a SOAP note's Objective tab (answers stored once, locked when the note
is finalised), live classification and risk while filling in a form, red-flag alerts with a full audit
trail (raised/handled/withdrawn, who did what and when, referred/discussed/override actions with a
reason), the wellbeing re-check reminder, per-episode outcome-measure tracking, and the treatment-plan
algorithm (special tests plus every speciality's problem list/history/observation/functional-limit
findings, feeding modality/exercise/taping/dry-needling/self-release/self-stretch/occupational-therapy/
ergonomics suggestions the therapist edits and adds to a plan). Tested with a 58-check API script
against every state transition (duplicate/future/backdated rejections, frozen assessments, alert
raise/handle/withdraw, discharge/reopen) and real headless-browser runs of both the stand-alone
"Decision support" tab and the SOAP-note-embedded form, confirming zero uncaught JS errors end to end.

**No demographic data is collected at all** - registering a "patient" asks only for the reason for the
visit; a code (`P-0001`, ...) is generated and is the only identifier kept online, used to find the
same patient again on a later visit. A finalised note's printed/exported view leaves a blank
"Name: ___" line, for the physio to fill in by hand (or in an exported Word document) once it's
actually in the patient's hands - their name never needs to touch the server at all. This removed the
need for the name-encryption layer entirely (see below, `clinic/fields.py` no longer exists).

**Telerehabilitation** (`clinic/telereha.py`, `clinic/exercise_library.py`): a "Telereha" tab per
patient with a one-click video call, the active treatment plan's home exercises shown alongside it to
walk through with the patient, and quick links into the existing outcome-measure and structured-
assessment forms. The call itself is embedded Jitsi Meet (the free public `meet.jit.si` instance - no
account, no self-hosted server, no recording); each session gets its own random, unguessable room so
nobody can join without the link, and nothing about the call's content ever touches this server, only a
short "a session happened at this time" record. The exercise library proxy
(`exerciseLibrary`/`exerciseImage`, reading the Sajhya exercise library live from sajhya.com) is ported
and wired in too - needs a `LIBRARY_KEY` environment variable (ask whoever looks after sajhya.com for
one); without it, both the Telereha exercise panel's pictures and the Treatment plan's own Library tab
say plainly that a key is needed, rather than failing silently.

**Goal setting** (`clinic/copm.py`): a "Goals (COPM)" tab per patient, structured the way the Canadian
Occupational Performance Measure is - the patient, or a parent/caregiver speaking for a child, names up
to five everyday problem activities across self-care, productivity and leisure in their own words, rates
how important each one is, then rates their current performance of it and satisfaction with that
performance, all 1-10; the same goals are re-rated at a later visit and the change in performance and
satisfaction is scored (Law et al.: a change of 2 or more points, averaged across goals, counts as
clinically important). This is a from-scratch implementation of that published scoring structure, not
the licensed COPM Inc. form or its interview script - there's no fixed item list to reproduce, since
every goal is patient-generated text, so (unlike a scale with fixed copyrighted item wording) nothing
here needed to be left as a total-entry-only field. Reached from its own tab or as a quick link from
Telereha's forms panel. No new
migration needed - like Telereha, it's just a new `kind` on the existing generic document store.

## What's deferred to a later phase

A true editable .docx export of plans/handouts beyond today's browser print-to-PDF, and licensing.

## Data protection choices (why, not just what)

- The earlier design encrypted just the patient's name at the field level (Fernet) before it reached
  MySQL. That's gone now: no name (or any other demographic data) is collected in the first place, so
  there's nothing identifying to encrypt or to leak - a database breach exposes clinical content tied
  only to a meaningless code. MySQL + the server's disk remain the "encryption at rest" layer for the
  clinical content itself.
- This is a deliberate choice for a pilot being demoed around Nepal, not a permanent limitation: once a
  clinic actually needs to look a patient up by name across visits (rather than relying on a physical
  card/logbook with the code on it), that'll need a considered design, not just turning name collection
  back on.

## Environment variables

| Variable | Purpose | Example |
|---|---|---|
| `SECRET_KEY` | Django's cryptographic key | a long random string |
| `DEBUG` | Detailed error pages when `True` | `False` in production |
| `ALLOWED_HOSTS` | Comma-separated domains | `soap.sajhya.com` |
| `CSRF_TRUSTED_ORIGINS` | Comma-separated, with `https://` | `https://soap.sajhya.com` |
| `SECURE_SSL` | HTTPS-only cookies/redirect | `True` once the domain's SSL is confirmed working |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | MySQL connection | `sajhyavault` / `sajhyauser` / ... / `localhost` / `3306` |

## Running locally

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
set DB_PASSWORD=...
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
   `ALLOWED_HOSTS=soap.sajhya.com`, `CSRF_TRUSTED_ORIGINS=https://soap.sajhya.com`, `DEBUG=False`).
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
