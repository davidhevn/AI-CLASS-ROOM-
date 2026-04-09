"""
Chat Router - RAG-based Q&A chatbot for lecture context.
"""

from fastapi import APIRouter

router = APIRouter()


@router.post("/{lecture_id}")
async def send_message(lecture_id: str):
    """Send a question to the RAG chatbot about a specific lecture."""
    # TODO: Phase 7.1
    return {"message": f"Chat with {lecture_id} - Coming in Phase 7"}


@router.get("/{lecture_id}/history")
async def get_chat_history(lecture_id: str):
    """Get chat history for a student + lecture pair."""
    # TODO: Phase 7.2
    return {"message": f"Chat history for {lecture_id} - Coming in Phase 7"}


@router.delete("/{lecture_id}/history")
async def clear_chat_history(lecture_id: str):
    """Clear chat history."""
    # TODO: Phase 7.2
    return {"message": f"Clear history for {lecture_id} - Coming in Phase 7"}
