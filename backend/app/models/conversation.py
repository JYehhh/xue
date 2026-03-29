from pydantic import BaseModel


class ConversationRequest(BaseModel):
    user_transcript: str


class ConversationResponse(BaseModel):
    conversation_response: str