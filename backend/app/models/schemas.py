from datetime import datetime, timezone
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


ALLOWED_CATEGORIES = [
    "Electronics",
    "Wallet & ID",
    "Keys",
    "Bags & Backpacks",
    "Jewelry & Watches",
    "Documents & Books",
    "Clothing & Accessories",
    "Other",
]

WORKFLOW_STAGES = [
    "report_submitted",
    "ai_analysis",
    "candidate_matching",
    "ownership_verification",
    "user_notification",
    "admin_review",
    "recovery_confirmation",
]


class WorkflowStageState(BaseModel):
    stage: str
    status: Literal["pending", "in_progress", "completed", "attention_needed", "skipped"] = "pending"
    note: str = ""
    updated_at: Optional[str] = None


class AIAnalysisResult(BaseModel):
    item_type: str = ""
    primary_colors: List[str] = Field(default_factory=list)
    shape: str = ""
    brand_or_model: str = ""
    visible_characteristics: List[str] = Field(default_factory=list)
    condition: str = ""
    summary: str = ""
    analysis_mode: Literal["gemini", "heuristic_fallback"] = "heuristic_fallback"


class MatchingWeights(BaseModel):
    visual: float = Field(ge=0.0, le=1.0, default=0.30)
    text: float = Field(ge=0.0, le=1.0, default=0.25)
    category: float = Field(ge=0.0, le=1.0, default=0.15)
    location: float = Field(ge=0.0, le=1.0, default=0.15)
    date: float = Field(ge=0.0, le=1.0, default=0.15)

    def normalized(self) -> "MatchingWeights":
        total = self.visual + self.text + self.category + self.location + self.date
        if total <= 0:
            return MatchingWeights()
        return MatchingWeights(
            visual=round(self.visual / total, 4),
            text=round(self.text / total, 4),
            category=round(self.category / total, 4),
            location=round(self.location / total, 4),
            date=round(self.date / total, 4),
        )


class ItemPublic(BaseModel):
    id: str
    report_type: Literal["lost", "found"]
    item_name: str
    category: str
    description: str
    color: str
    identifying_characteristics: str
    location: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    event_datetime: str
    image_url: Optional[str] = None
    status: str = "open"
    reporter_uid: str
    reporter_name: str
    masked_contact: str
    ai_analysis: Optional[AIAnalysisResult] = None
    workflow_stages: List[WorkflowStageState] = Field(default_factory=list)
    is_sample: bool = False
    created_at: str
    updated_at: str
    # Only populated for the item owner or an admin; NEVER exposed publicly.
    owner_private_details: Optional[str] = None


class MatchScoreBreakdown(BaseModel):
    visual: float
    text: float
    category: float
    location: float
    date: float


class MatchPublic(BaseModel):
    id: str
    lost_item_id: str
    found_item_id: str
    confidence_score: float
    score_breakdown: MatchScoreBreakdown
    explanation: str
    scoring_mode: Literal["gemini_multimodal", "deterministic_fallback"]
    status: str
    is_sample: bool = False
    created_at: str
    updated_at: str
    lost_item: Optional[ItemPublic] = None
    found_item: Optional[ItemPublic] = None


class VerificationQuestion(BaseModel):
    id: str
    prompt: str
    category: str = "ownership_detail"


class VerificationSessionPublic(BaseModel):
    id: str
    match_id: str
    claimant_uid: Optional[str] = None
    status: str
    questions: List[VerificationQuestion] = Field(default_factory=list)
    evaluation_score: Optional[float] = None
    evaluation_summary: Optional[str] = None
    admin_notes: Optional[str] = None
    created_at: str
    updated_at: str


class VerificationAnswerItem(BaseModel):
    question_id: str
    answer: str = Field(min_length=1, max_length=500)


class VerificationSubmitRequest(BaseModel):
    answers: List[VerificationAnswerItem] = Field(min_length=1)
    claimant_note: str = Field(default="", max_length=1000)


class AdminDecisionRequest(BaseModel):
    decision: Literal["approve", "reject"]
    admin_notes: str = Field(default="", max_length=1000)


class RecoveryActionRequest(BaseModel):
    handoff_note: str = Field(default="", max_length=500)
    confirmation_note: str = Field(default="", max_length=500)


class DevLoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=150)
    name: str = Field(min_length=2, max_length=100)
    role: Literal["user", "admin"] = "user"


class NotificationPublic(BaseModel):
    id: str
    recipient_uid: str
    type: Literal[
        "potential_match",
        "verification_request",
        "verification_result",
        "recovery_request",
        "recovery_confirmed",
    ]
    title: str
    message: str
    link: Optional[str] = None
    is_read: bool = False
    created_at: str


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0).isoformat() + "Z"
