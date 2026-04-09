"""
Questions Router - Question bank management.
"""

from fastapi import APIRouter

router = APIRouter()


@router.get("/")
async def list_questions():
    """List questions with optional filters (lecture, type, bloom_level)."""
    # TODO: Phase 6.2
    return {"message": "List questions - Coming in Phase 6"}


@router.put("/{question_id}")
async def update_question(question_id: str):
    """Edit a question manually."""
    # TODO: Phase 6.2
    return {"message": f"Update question {question_id} - Coming in Phase 6"}


@router.delete("/{question_id}")
async def delete_question(question_id: str):
    """Delete a question from the bank."""
    # TODO: Phase 6.2
    return {"message": f"Delete question {question_id} - Coming in Phase 6"}
