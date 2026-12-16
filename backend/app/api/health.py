from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, str]:
    # Liveness only. A later readiness endpoint will check database connectivity.
    return {"status": "ok", "service": "learnweave-api"}
