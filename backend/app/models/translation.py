from pydantic import BaseModel


class TranslationRequest(BaseModel):
    chinese: str


class PinyinResponse(BaseModel):
    pinyin: str


class EnglishResponse(BaseModel):
    english: str