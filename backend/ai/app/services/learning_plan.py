"""AI learning plan for one skill and target level. Only the skill name goes to the model (no personal data)."""
from __future__ import annotations

from ..adapters.llm_gateway import LEARNING_PLAN, LlmGateway, LlmOutputInvalid
from ..schemas.learning_plan import LearningPlan

MODEL_TAG = f"{LEARNING_PLAN.id}@{LEARNING_PLAN.version}"


async def generate_plan(gateway: LlmGateway, skill_name: str, category: str | None, target_level: int) -> LearningPlan:
    """One more try when the model's answer does not fit the plan shape."""
    skill = f"{skill_name} ({category})" if category else skill_name
    for attempt in range(2):
        try:
            return await gateway.complete(LEARNING_PLAN, {"skill": skill, "target_level": str(target_level)}, LearningPlan,
                                          request_type="LEARNING_PLAN", timeout=60.0)
        except LlmOutputInvalid:
            if attempt == 1:
                raise
    raise LlmOutputInvalid("no attempt made")
