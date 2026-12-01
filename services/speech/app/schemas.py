from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

Language = Literal["id", "en"]


class _Wire(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class Word(_Wire):
    text: str
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    language: Language
    confidence: float = Field(default=1.0, ge=0, le=1)
    regional: bool = False


class Filler(_Wire):
    token: str
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    kind: Literal["vocal", "lexical"]


class Pause(_Wire):
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    long: bool


class Prosody(_Wire):
    pitch_mean_hz: float = Field(ge=0)
    pitch_std_hz: float = Field(ge=0)
    volume_mean_db: float


class SpeechMetrics(_Wire):
    answer_index: int = Field(ge=0)
    language: Language
    duration_ms: int = Field(ge=0)
    speech_ms: int = Field(ge=0)
    transcript: str
    words: list[Word]
    fillers: list[Filler]
    pauses: list[Pause]
    speaking_rate_wps: float = Field(ge=0)
    syllables_per_second: float = Field(ge=0)
    prosody: Prosody


BehaviourType = Literal["touching_face", "arms_crossed", "reading_notes", "slouching"]


class BehaviourEvent(_Wire):
    type: BehaviourType
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)


class Clothing(_Wire):
    label: Literal["formal", "casual", "unsure"]
    formal_prob: float = Field(ge=0, le=1)
    samples: int = Field(ge=0)


class VisualMetrics(_Wire):
    answer_index: int = Field(ge=0)
    duration_ms: int = Field(ge=0)
    eye_contact_pct: float = Field(ge=0, le=100)
    smile_pct: float = Field(ge=0, le=100)
    events: list[BehaviourEvent]
    clothing: Clothing | None = None


class VideoAnalysis(_Wire):
    speech: SpeechMetrics
    visual: VisualMetrics
    baseline: Literal["answer_start"]
