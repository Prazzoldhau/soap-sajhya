import json

from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_POST

from . import clinical, copm, exercise_library, store, telereha
from .clinical import ClinicalError
from .copm import CopmError
from .decision import data as decision
from .decision.data import DecisionError
from .exercise_library import LibraryError
from .telereha import TelerehaError
from .visit_reasons import describe as describe_visit_reasons


@login_required
@ensure_csrf_cookie
def index(request):
    return render(request, "clinic/index.html")


def _s(args, key):
    return str(args.get(key) or "")


def _run(cmd, args):
    # this demo has no vault/login concept yet (one shared instance) - these report "already unlocked, no
    # licence enforcement" so the frontend's normal boot sequence goes straight to the dashboard
    if cmd == "status":
        return {"exists": True, "unlocked": True, "localKey": True, "folder": "", "version": "webapp-demo"}
    if cmd in ("unlockLocal", "unlock", "create", "createLocal"):
        return {"unlocked": True}
    if cmd == "lock":
        return {"unlocked": False}
    if cmd == "license":
        return {"state": "Active", "enforced": False, "canWrite": True, "message": ""}

    if cmd == "ping":
        return {"pong": True}
    if cmd == "visitReasons":
        return describe_visit_reasons()
    if cmd == "dashboard":
        return clinical.dashboard()
    if cmd == "letterhead":
        return clinical.get_letterhead()
    if cmd == "saveLetterhead":
        return clinical.save_letterhead(args.get("letterhead") or {})
    if cmd == "patients":
        return clinical.list_patients()
    if cmd == "patient":
        return clinical.get_patient(_s(args, "id"))
    if cmd == "savePatient":
        return clinical.save_patient(args.get("patient") or {}, args.get("id"))
    if cmd == "notes":
        return clinical.list_notes(_s(args, "patientId"))
    if cmd == "note":
        return clinical.get_note(_s(args, "id"))
    if cmd == "saveNote":
        return clinical.save_note(_s(args, "patientId"), args.get("note") or {}, args.get("id"))
    if cmd == "finaliseNote":
        return clinical.finalise_note(_s(args, "id"))
    if cmd == "addendum":
        return clinical.add_addendum(_s(args, "id"), _s(args, "text"), _s(args, "author"))
    if cmd == "deleteNote":
        clinical.delete_draft(_s(args, "id"))
        decision.unlink_note(_s(args, "id"))
        return {"deleted": True}
    if cmd == "scales":
        return clinical.list_scales()
    if cmd == "scale":
        return clinical.get_scale(_s(args, "code"))
    if cmd == "preview":
        return clinical.preview(_s(args, "scaleCode"), args.get("answers") or {})
    if cmd == "saveAssessment":
        return clinical.save_assessment(_s(args, "patientId"), _s(args, "scaleCode"), args.get("answers") or {}, _s(args, "date"), _s(args, "note"), args.get("episodeId") or None)
    if cmd == "assessments":
        return clinical.list_assessments(_s(args, "patientId"))
    if cmd == "deleteAssessment":
        clinical.delete_assessment(_s(args, "id"))
        return {"deleted": True}
    if cmd == "plans":
        return clinical.list_plans(_s(args, "patientId"))
    if cmd == "plan":
        return clinical.get_plan(_s(args, "id"))
    if cmd == "savePlan":
        return clinical.save_plan(_s(args, "patientId"), args.get("plan") or {}, args.get("id"))
    if cmd == "planAction":
        return clinical.plan_action(_s(args, "id"), _s(args, "action"), args)
    if cmd == "deletePlan":
        clinical.delete_plan(_s(args, "id"))
        return {"deleted": True}

    if cmd == "dsCatalogue":
        return decision.describe()
    if cmd == "dsEpisodes":
        return decision.list_episodes(_s(args, "patientId"))
    if cmd == "dsStartEpisode":
        return decision.start_episode(_s(args, "patientId"), _s(args, "condition"), _s(args, "startDate"))
    if cmd == "dsEpisode":
        return decision.get_episode(_s(args, "id"))
    if cmd == "dsSetStatus":
        return decision.set_episode_status(_s(args, "id"), _s(args, "status"), _s(args, "date"))
    if cmd == "dsSaveAssessment":
        return decision.save_assessment(_s(args, "episodeId"), args.get("assessment") or {}, args.get("id") or None)
    if cmd == "dsAssessment":
        return decision.get_assessment(_s(args, "id"))
    if cmd == "dsNoteStructured":
        return decision.get_note_structured(_s(args, "noteId"))
    if cmd == "dsSaveForNote":
        return decision.save_for_note(_s(args, "noteId"), _s(args, "condition"), args.get("assessment") or {})
    if cmd == "dsPreview":
        return decision.preview(_s(args, "condition"), args.get("fields") or {})
    if cmd == "dsRecordAction":
        return decision.record_action(_s(args, "episodeId"), _s(args, "assessmentId"), _s(args, "ruleId"), args.get("action") or {})
    if cmd == "dsAudit":
        return decision.list_audit(_s(args, "episodeId"))
    if cmd == "planAlgorithm":
        return decision.plan_algorithm_for(_s(args, "patientId"))

    if cmd == "exerciseLibrary":
        return exercise_library.load_groups(int(args.get("firstId") or 1), int(args.get("count") or 8))
    if cmd == "exerciseImage":
        return {"dataUrl": exercise_library.image(_s(args, "path"))}

    if cmd == "telerehaStart":
        return telereha.start_session(_s(args, "patientId"))
    if cmd == "telerehaSessions":
        return telereha.list_sessions(_s(args, "patientId"))

    if cmd == "copmList":
        return copm.list_for(_s(args, "patientId"))
    if cmd == "copm":
        return copm.get(_s(args, "id"))
    if cmd == "saveCopm":
        return copm.save(_s(args, "patientId"), args.get("copm") or {}, args.get("id") or None)
    if cmd == "deleteCopm":
        copm.delete(_s(args, "id"))
        return {"deleted": True}
    raise ClinicalError("Unknown command.")


@require_POST
def bridge(request):
    try:
        body = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return JsonResponse({"id": None, "ok": False, "error": "Bad request."})
    rid = body.get("id")
    if not request.user.is_authenticated:
        # a JSON error, not a redirect to the login page - so the SPA shows it rather than failing to parse HTML
        return JsonResponse({"id": rid, "ok": False, "error": "Your session has ended. Reload the page and sign in again.", "signedOut": True}, status=401)
    store.set_current_owner(request.user.id)
    cmd = body.get("cmd", "")
    args = body.get("args") or {}
    try:
        data = _run(cmd, args)
        return JsonResponse({"id": rid, "ok": True, "data": data})
    except (ClinicalError, DecisionError, LibraryError, TelerehaError, CopmError) as e:
        return JsonResponse({"id": rid, "ok": False, "error": str(e)})
    except Exception as e:  # noqa: BLE001 - mirrors the desktop app's catch-all, shown to the user as a plain message
        return JsonResponse({"id": rid, "ok": False, "error": f"Something went wrong: {e}"})
