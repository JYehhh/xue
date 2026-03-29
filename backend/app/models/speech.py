from pydantic import BaseModel


class SpeechRequest(BaseModel):
    chinese: str