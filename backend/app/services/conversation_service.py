import anthropic
from app.core.config import settings


SYSTEM_PROMPT = """You are a Mandarin Chinese language teacher having a conversation with a student.
Always respond in Mandarin Chinese only. Keep responses concise and conversational.
Gently correct any errors in the student's Chinese when appropriate."""


class ConversationService:
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
        self.history = []

    async def respond(self, user_transcript: str) -> str:
        self.history.append({"role": "user", "content": user_transcript})

        response = self.client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=256,
            system=SYSTEM_PROMPT,
            messages=self.history,
        )

        reply = response.content[0].text
        self.history.append({"role": "assistant", "content": reply})
        return reply

    def reset(self):
        self.history = []
