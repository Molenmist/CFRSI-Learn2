
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import User, UserRole, AccountStatus
from app.schemas.auth import RegisterRequest


class EmailAlreadyRegisteredError(Exception):
    pass


def register_student(
    db: Session,
    request: RegisterRequest,
) -> User:

    normalized_email = str(request.email).strip().lower()

    existing_user = db.scalar(
        select(User).where(User.email == normalized_email)
    )

    if existing_user:
        raise EmailAlreadyRegisteredError()

    user = User(
        full_name=request.full_name.strip(),
        email=normalized_email,
        password_hash=hash_password(request.password),
        role=UserRole.STUDENT,
        account_status=AccountStatus.PENDING_APPROVAL,
        email_verified=False,
    )

    db.add(user)

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise

    return user
