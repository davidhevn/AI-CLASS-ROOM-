"""
Input Sanitization - Clean and validate user input.
Prevents XSS, injection, and bad content.
"""

import html
import re
from typing import Optional


class InputSanitizer:
    """Sanitize user input to prevent security issues."""
    
    # Patterns to detect potentially harmful content
    DANGEROUS_PATTERNS = [
        (r'<script[^>]*>.*?</script>', 'script'),
        (r'javascript:', 'javascript:'),
        (r'onerror\s*=', 'onerror'),
        (r'onclick\s*=', 'onclick'),
        (r'onload\s*=', 'onload'),
        (r'onmouse', 'onmouse'),
        (r'<iframe[^>]*>', 'iframe'),
        (r'<object[^>]*>', 'object'),
        (r'<embed[^>]*>', 'embed'),
    ]
    
    # Allowed HTML tags (for rich text content)
    ALLOWED_TAGS = {
        'p', 'br', 'b', 'i', 'u', 'strong', 'em',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'ul', 'ol', 'li',
        'a', 'img',
        'table', 'tr', 'td', 'th',
        'blockquote', 'code', 'pre',
    }
    
    @classmethod
    def sanitize_text(cls, text: str, strip_html: bool = True) -> str:
        """
        Basic text sanitization.
        
        Args:
            text: Input text
            strip_html: If True, remove all HTML tags
            
        Returns:
            Sanitized text
        """
        if not text:
            return ""
        
        text = text.strip()
        
        if strip_html:
            # Remove all HTML tags
            text = re.sub(r'<[^>]+>', '', text)
        
        # Escape HTML entities
        text = html.escape(text)
        
        # Remove null bytes
        text = text.replace('\x00', '')
        
        # Normalize whitespace
        text = re.sub(r'\s+', ' ', text)
        
        return text
    
    @classmethod
    def sanitize_question(cls, question: dict) -> Optional[dict]:
        """
        Sanitize a question object from LLM generation.
        
        Args:
            question: Dict with question data
            
        Returns:
            Sanitized dict or None if invalid
        """
        if not question:
            return None
        
        # Required fields
        content = cls.sanitize_text(question.get("content", "").strip())
        if len(content) < 10 or len(content) > 1000:
            return None
        
        # Type validation
        q_type = question.get("type", "mcq").lower()
        if q_type not in ["mcq", "true_false", "short_answer"]:
            q_type = "mcq"
        
        # Bloom level
        bloom = question.get("bloom_level", "remember").lower()
        if bloom not in ["remember", "understand", "apply", "analyze", "evaluate", "create"]:
            bloom = "remember"
        
        # Options for MCQ
        options = None
        if q_type == "mcq" or q_type == "true_false":
            raw_options = question.get("options", [])
            if isinstance(raw_options, list) and len(raw_options) >= 2:
                options = [cls.sanitize_text(str(opt)) for opt in raw_options[:4]]
        
        # Correct answer
        correct = cls.sanitize_text(
            question.get("correct_answer", "").strip()
        )
        if not correct:
            return None
        
        # Explanation
        explanation = question.get("explanation")
        if explanation:
            explanation = cls.sanitize_text(explanation.strip())
        
        # Difficulty (1-5)
        try:
            difficulty = int(question.get("difficulty", 3))
            difficulty = max(1, min(5, difficulty))
        except (ValueError, TypeError):
            difficulty = 3
        
        return {
            "content": content,
            "type": q_type,
            "bloom_level": bloom,
            "options": options,
            "correct_answer": correct,
            "explanation": explanation,
            "difficulty": difficulty,
        }
    
    @classmethod
    def sanitize_chat_message(cls, message: str, max_length: int = 2000) -> Optional[str]:
        """
        Sanitize chat message input.
        
        Args:
            message: User message
            max_length: Maximum allowed length
            
        Returns:
            Sanitized message or None
        """
        if not message:
            return None
        
        # Check for dangerous patterns
        message_lower = message.lower()
        for pattern, name in cls.DANGEROUS_PATTERNS:
            if re.search(pattern, message_lower, re.IGNORECASE):
                # Log but don't reject - just sanitize
                pass
        
        # Basic sanitization
        message = cls.sanitize_text(message, strip_html=True)
        
        # Length check
        if len(message) > max_length:
            message = message[:max_length]
        
        if not message.strip():
            return None
        
        return message
    
    @classmethod
    def sanitize_filename(cls, filename: str) -> str:
        """
        Sanitize uploaded filename.
        
        Args:
            filename: Original filename
            
        Returns:
            Safe filename
        """
        # Remove path
        filename = filename.split('/')[-1].split('\\')[-1]
        
        # Remove special characters
        filename = re.sub(r'[^\w\-.]', '_', filename)
        
        # Limit length
        if len(filename) > 100:
            name, ext = filename.rsplit('.', 1) if '.' in filename else (filename, '')
            filename = name[:100-len(ext)] + ('.' + ext if ext else '')
        
        return filename


# Convenience functions
def sanitize_user_input(text: str) -> str:
    """Quick sanitize for general input."""
    return InputSanitizer.sanitize_text(text)


def sanitize_for_db(text: str) -> str:
    """Sanitize for database storage."""
    return InputSanitizer.sanitize_text(text, strip_html=True)