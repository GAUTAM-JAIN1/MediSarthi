import threading
from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends
from agents.config import live_calls_enabled
from agents.jwt_utils import get_current_user_id
from agents.errors import _server_error
from agents.schemas import CallRequest, CallRespondRequest
from agents.Calling import start_call, get_call_status, submit_user_decision

router = APIRouter()


@router.post("/call/schedule")
def schedule_call(
    request: CallRequest,
    background_tasks: BackgroundTasks,
    current_user_id: str = Depends(get_current_user_id),
):
    """
    NEW (D34): requires a valid logged-in user (this triggers a real
    outbound AI phone call) — no user_id field on CallRequest to check
    ownership against, so this only enforces "someone is logged in."
    """
    if not live_calls_enabled():
        raise HTTPException(status_code=403, detail="Live calling is disabled in this environment.")

    if not request.number or not request.number.strip():
        raise HTTPException(status_code=400, detail="Phone number zaroori hai.")

    try:
        thread = threading.Thread(
            target=start_call,
            args=(
                request.number,
                request.disease,
                request.doctor_name,
                request.availability,
                request.patient_name,
                request.reason,
                current_user_id,
            ),
            daemon=True,
        )
        thread.start()
        return {
            "status": "initiated",
            "message": f"AI agent {request.number} pe call kar raha hai - yeh 30-60 seconds mein connect hoga.",
        }
    except Exception as e:
        raise _server_error(e)


@router.post("/call/respond")
def respond_to_call_prompt(
    request: CallRespondRequest,
    current_user_id: str = Depends(get_current_user_id),
):
    """Receive live human-in-the-loop confirmation while AI holds the clinic call."""
    if not live_calls_enabled():
        raise HTTPException(status_code=403, detail="Live calling is disabled in this environment.")

    decision = (request.decision or "").strip()
    if not decision:
        raise HTTPException(status_code=400, detail="Decision/reply khaali nahi ho sakta.")

    try:
        return submit_user_decision(decision, user_id=current_user_id)
    except PermissionError as err:
        raise HTTPException(status_code=403, detail=str(err))
    except ValueError as err:
        raise HTTPException(status_code=409, detail=str(err))
    except Exception as e:
        raise _server_error(e)


@router.get("/call/status")
def call_status():
    # When live calls are enabled, the frontend phase must add auth here because transcript is patient conversation content.
    if not live_calls_enabled():
        return {
            "state": "disabled",
            "to_number": None,
            "summary": None,
            "transcript": [],
            "error": None,
            "pending_question": None,
            "pending_options": [],
            "pending_deadline": None,
        }
    try:
        return get_call_status()
    except Exception as e:
        raise _server_error(e)

