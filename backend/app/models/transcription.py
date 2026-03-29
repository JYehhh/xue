from pydantic import BaseModel


class TranscriptResponse(BaseModel):
    user_transcript: str