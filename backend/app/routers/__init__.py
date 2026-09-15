"""Routers package - HTTP endpoint handlers."""

from app.routers import admin, analytics, auth, chat, health, lectures, lti, questions, quizzes, video

__all__ = [
    "admin",
    "auth",
    "chat",
    "health",
    "lectures",
    "questions",
    "quizzes",
    "video",
    "analytics",
    "lti",
]
