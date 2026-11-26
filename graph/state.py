# graph/state.py
from typing import TypedDict, List

class ResearchState(TypedDict):
    topic: str
    search_results: List[str]
    analysis: str
    draft_report: str
    final_report: str
    messages: List[str]
    current_step: str
    feedback: str
    revision_count: int