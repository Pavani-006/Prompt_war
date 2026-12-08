import json
import re
from typing import Any, Dict, List, Optional, Tuple

from app.core.config import get_settings
from app.models.schemas import AIAnalysisResult, MatchScoreBreakdown


def _extract_json_block(text: str) -> Optional[Dict[str, Any]]:
    if not text:
        return None
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    try:
        return json.loads(cleaned)
    except Exception:
        return None


def _tokenize(text: str) -> set:
    if not text:
        return set()
    return {t for t in re.findall(r"[a-z0-9]{2,}", text.lower()) if t not in {"the", "and", "with", "for", "from", "was", "has", "have"}}


class GeminiService:
    def __init__(self) -> None:
        self._client = None

    def _get_client(self) -> Optional[Any]:
        settings = get_settings()
        if not settings.is_gemini_configured:
            return None
        if self._client is None:
            try:
                from google import genai

                self._client = genai.Client(api_key=settings.gemini_api_key)
            except Exception:
                return None
        return self._client

    def is_available(self) -> bool:
        return get_settings().is_gemini_configured

    def analyze_item(
        self,
        image_bytes: Optional[bytes],
        mime_type: Optional[str],
        item_name: str,
        category: str,
        description: str,
        color: str,
        identifying_characteristics: str,
    ) -> AIAnalysisResult:
        client = self._get_client()
        settings = get_settings()

        if client is not None:
            try:
                from google.genai import types

                prompt = (
                    "Analyze this lost/found item report and return STRICT JSON with keys: "
                    "item_type (string), primary_colors (list of strings), shape (string), "
                    "brand_or_model (string), visible_characteristics (list of short strings), "
                    "condition (string), summary (1-2 sentence objective description).\n"
                    f"User metadata -> Name: {item_name}; Category: {category}; Color: {color}; "
                    f"Traits: {identifying_characteristics}; Description: {description}."
                )
                contents: List[Any] = [prompt]
                if image_bytes and mime_type:
                    contents.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))

                response = client.models.generate_content(
                    model=settings.gemini_model,
                    contents=contents,
                )
                parsed = _extract_json_block(getattr(response, "text", "") or "")
                if parsed:
                    return AIAnalysisResult(
                        item_type=str(parsed.get("item_type", item_name)),
                        primary_colors=[str(c) for c in parsed.get("primary_colors", [color]) if c],
                        shape=str(parsed.get("shape", "Standard")),
                        brand_or_model=str(parsed.get("brand_or_model", "")),
                        visible_characteristics=[
                            str(v) for v in parsed.get("visible_characteristics", []) if v
                        ][:8],
                        condition=str(parsed.get("condition", "Used")),
                        summary=str(parsed.get("summary", description[:180])),
                        analysis_mode="gemini",
                    )
            except Exception:
                pass

        # Transparent deterministic fallback extraction when Gemini key is absent or unavailable
        colors = [c.strip().lower() for c in re.split(r"[,/&]+|\band\b", color) if c.strip()]
        traits = [
            t.strip()
            for t in re.split(r"[,;]+", identifying_characteristics)
            if t.strip()
        ]
        summary = (
            f"Structured fallback analysis for {item_name} ({category}). "
            f"Primary color(s): {', '.join(colors) or color}. "
            f"Reported traits: {', '.join(traits) or identifying_characteristics}."
        )
        return AIAnalysisResult(
            item_type=item_name,
            primary_colors=colors or [color.lower()],
            shape=category,
            brand_or_model="",
            visible_characteristics=traits[:6],
            condition="Reported",
            summary=summary,
            analysis_mode="heuristic_fallback",
        )

    def generate_match_explanation(
        self,
        lost_item: Dict[str, Any],
        found_item: Dict[str, Any],
        breakdown: MatchScoreBreakdown,
        confidence_score: float,
    ) -> str:
        client = self._get_client()
        settings = get_settings()

        if client is not None:
            try:
                prompt = (
                    "In 2 concise sentences, explain why these two lost & found reports are a candidate match. "
                    "Be factual and cite matching color, category, location, or time proximity.\n"
                    f"Lost: {lost_item['item_name']} ({lost_item['category']}, {lost_item['color']}, "
                    f"{lost_item['location']}, {lost_item['event_datetime']}) - {lost_item['description']}\n"
                    f"Found: {found_item['item_name']} ({found_item['category']}, {found_item['color']}, "
                    f"{found_item['location']}, {found_item['event_datetime']}) - {found_item['description']}\n"
                    f"Scores: visual={breakdown.visual:.2f}, text={breakdown.text:.2f}, "
                    f"category={breakdown.category:.2f}, location={breakdown.location:.2f}, date={breakdown.date:.2f}, "
                    f"overall={confidence_score:.2f}"
                )
                response = client.models.generate_content(model=settings.gemini_model, contents=prompt)
                text = (getattr(response, "text", "") or "").strip()
                if text:
                    return text[:500]
            except Exception:
                pass

        reasons = []
        if breakdown.category >= 0.9:
            reasons.append(f"both belong to {lost_item['category']}")
        if breakdown.visual >= 0.5 and lost_item.get("image_url") and found_item.get("image_url"):
            reasons.append(f"strong color/visual overlap ({round(breakdown.visual * 100)}%)")
        if breakdown.text >= 0.4:
            reasons.append(f"matching keywords in title/description ({round(breakdown.text * 100)}%)")
        if breakdown.location >= 0.5:
            reasons.append(f"close location proximity ({round(breakdown.location * 100)}%)")
        if breakdown.date >= 0.5:
            reasons.append(f"consistent timeframe ({round(breakdown.date * 100)}%)")

        if not reasons:
            reasons.append("moderate cross-attribute alignment across weighted criteria")

        photo_note = (
            " (Visual score excluded and remaining weights re-normalized because at least one report has no photo.)"
            if not (lost_item.get("image_url") and found_item.get("image_url"))
            else ""
        )

        return (
            f"Candidate match ({round(confidence_score * 100)}% weighted score) because "
            + ", ".join(reasons)
            + "."
            + photo_note
        )

    def generate_verification_questions(
        self,
        lost_item: Dict[str, Any],
        found_item: Dict[str, Any],
    ) -> Tuple[List[Dict[str, str]], List[Dict[str, str]]]:
        """Generate claimant questions WITHOUT leaking hidden answers to claimant."""
        found_private = (found_item.get("private_identifying_details") or "").strip()
        lost_private = (lost_item.get("private_identifying_details") or "").strip()
        secret_reference = found_private or lost_private

        client = self._get_client()
        settings = get_settings()

        if client is not None and secret_reference:
            try:
                prompt = (
                    "Generate 3 concise ownership verification questions for a claimant trying to recover a lost item. "
                    "CRITICAL: Do NOT reveal the secret answers inside the questions. Ask open-ended questions that only "
                    "the true owner can answer based on the private details and item characteristics.\n"
                    "Return STRICT JSON: {\"questions\": [{\"id\": \"q1\", \"prompt\": \"...\", \"expected_answer\": \"...\"}]}\n"
                    f"Item: {found_item['item_name']} ({found_item['category']})\n"
                    f"Visible traits: {found_item.get('identifying_characteristics', '')}\n"
                    f"Confidential Reference Details: {secret_reference}\n"
                    f"Location reported: {found_item.get('location', '')}"
                )
                response = client.models.generate_content(model=settings.gemini_model, contents=prompt)
                parsed = _extract_json_block(getattr(response, "text", "") or "")
                if parsed and isinstance(parsed.get("questions"), list) and parsed["questions"]:
                    questions = []
                    expected = []
                    for idx, q in enumerate(parsed["questions"][:4], start=1):
                        qid = str(q.get("id") or f"q{idx}")
                        q_prompt = str(q.get("prompt") or "").strip()
                        ans = str(q.get("expected_answer") or "").strip()
                        if q_prompt:
                            questions.append({"id": qid, "prompt": q_prompt, "category": "gemini_challenge"})
                            expected.append({"question_id": qid, "expected_answer": ans, "source": "private_reference"})
                    if questions:
                        return questions, expected
            except Exception:
                pass

        # Transparent deterministic verification questions (never leak answers in prompts)
        questions = [
            {
                "id": "q1",
                "prompt": (
                    f"Describe any unique hidden mark, engraving, contents, or personal detail "
                    f"inside or on this {found_item['item_name']} that was not shown publicly."
                ),
                "category": "private_detail",
            },
            {
                "id": "q2",
                "prompt": f"Where and roughly what time/date did you last have possession of the {found_item['category']} item?",
                "category": "spatiotemporal",
            },
            {
                "id": "q3",
                "prompt": "Specify the exact brand, model/variant, or any sticker/accessory attached to the item.",
                "category": "item_specifics",
            },
        ]
        expected = [
            {
                "question_id": "q1",
                "expected_answer": secret_reference or found_item.get("identifying_characteristics", ""),
                "source": "private_details",
            },
            {
                "question_id": "q2",
                "expected_answer": f"{lost_item.get('location', '')} {lost_item.get('event_datetime', '')}",
                "source": "spatiotemporal",
            },
            {
                "question_id": "q3",
                "expected_answer": (
                    f"{found_item.get('item_name', '')} "
                    f"{found_item.get('identifying_characteristics', '')} "
                    f"{found_item.get('color', '')}"
                ),
                "source": "attributes",
            },
        ]
        return questions, expected

    def evaluate_verification_answers(
        self,
        questions: List[Dict[str, str]],
        expected_facts: List[Dict[str, str]],
        private_reference_summary: str,
        submitted_answers: List[Dict[str, str]],
        claimant_note: str = "",
    ) -> Tuple[float, str, str]:
        """Returns (score 0..1, recommendation 'pass'|'uncertain'|'fail', summary)."""
        client = self._get_client()
        settings = get_settings()

        if client is not None and private_reference_summary:
            try:
                prompt = (
                    "Evaluate a claimant's ownership verification answers against the confidential reference facts. "
                    'Return STRICT JSON: {"score": 0.0-1.0, '
                    '"recommendation": "pass"|"uncertain"|"fail", "summary": "brief reasoning"}.\n'
                    "Use 'uncertain' whenever answers are partially plausible or ambiguous so an Admin can review.\n"
                    f"Confidential Reference: {private_reference_summary}\n"
                    f"Expected Facts: {json.dumps(expected_facts)}\n"
                    f"Questions: {json.dumps(questions)}\n"
                    f"Claimant Answers: {json.dumps(submitted_answers)}\n"
                    f"Claimant Note: {claimant_note}"
                )
                response = client.models.generate_content(model=settings.gemini_model, contents=prompt)
                parsed = _extract_json_block(getattr(response, "text", "") or "")
                if parsed and "score" in parsed:
                    score = max(0.0, min(1.0, float(parsed["score"])))
                    rec = str(parsed.get("recommendation", "uncertain")).lower()
                    if rec not in {"pass", "uncertain", "fail"}:
                        rec = "uncertain"
                    summary = str(parsed.get("summary", "Evaluated by Verification Agent."))
                    return round(score, 3), rec, summary
            except Exception:
                pass

        # Deterministic token-alignment scoring
        ans_map = {a["question_id"]: a["answer"] for a in submitted_answers}
        total_weight = 0.0
        weighted_hits = 0.0

        for idx, exp in enumerate(expected_facts):
            qid = exp["question_id"]
            expected_tokens = _tokenize(exp.get("expected_answer", ""))
            user_tokens = _tokenize(ans_map.get(qid, "") + " " + claimant_note)
            # Prioritize q1 (private details) most heavily
            w = 0.55 if idx == 0 else (0.25 if idx == 1 else 0.20)
            total_weight += w
            if not expected_tokens:
                weighted_hits += w * 0.5
            else:
                overlap = len(expected_tokens & user_tokens)
                ratio = overlap / max(1, min(len(expected_tokens), 5))
                weighted_hits += w * min(1.0, ratio)

        score = round(weighted_hits / max(total_weight, 1e-6), 3)
        if score >= 0.78:
            rec = "pass"
            summary = f"Strong alignment ({round(score * 100)}%) with private and item verification facts."
        elif score >= 0.38:
            rec = "uncertain"
            summary = (
                f"Partial alignment ({round(score * 100)}%). Flagged for Admin Review to confirm ownership safely."
            )
        else:
            rec = "fail"
            summary = f"Low alignment ({round(score * 100)}%) with recorded verification facts."
        return score, rec, summary


gemini_service = GeminiService()
