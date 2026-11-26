# agents/critic.py
from langchain_groq import ChatGroq
from graph.state import ResearchState
import os
from dotenv import load_dotenv

load_dotenv(override=True)

llm = ChatGroq(
    api_key=os.getenv('GROQ_API_KEY'),
    model_name="openai/gpt-oss-20b",
    max_retries=3
)

def critic_agent(state: ResearchState) -> ResearchState:
    print('Critic: Reviewing and improving report...')
    state['messages'].append('Critic: Reviewing draft report')
    state['current_step'] = 'reviewing'

    draft = state['draft_report']
    topic = state['topic']

    rev_count = state.get('revision_count', 0)
    prompt = (
        f"You are a strict editor. Review the research report "
        f"about '{topic}'.\n\n"
        f"Draft Report:\n{draft}\n\n"
        f"Respond EXACTLY in one of these two formats:\n"
        f"- If the report is good enough (even with minor flaws), start with 'APPROVE' then give the final polished version.\n"
        f"- If the report needs major changes, start with 'REVISION' then list specific, actionable feedback.\n\n"
        f"Revision {rev_count + 1} of 3. If this is the last chance, you MUST approve."
    )

    import time
    for attempt in range(5):
        try:
            response = llm.invoke(prompt)
            break
        except Exception as e:
            if "rate_limit" in str(e).lower() or "429" in str(e):
                wait_time = 15 + attempt * 5
                print(f"Rate limit hit in Critic agent. Sleeping for {wait_time}s (Attempt {attempt+1}/5)...")
                time.sleep(wait_time)
            else:
                raise e
    else:
        raise Exception("Critic agent failed due to persistent rate limits.")
    content = response.content

    import re
    clean = content.strip()
    if re.match(r'^\s*APPROVE', clean, re.IGNORECASE):
        state['final_report'] = re.sub(r'^\s*APPROVE\s*:?\s*', '', clean, flags=re.IGNORECASE)
        state['messages'].append('Critic: Report approved!')
        state['current_step'] = 'completed'
        state['feedback'] = ''
    else:
        if rev_count >= 2:
            # Do not finish the graph without a report if the critic still
            # requests changes after the final allowed review.
            state['final_report'] = draft
            state['messages'].append('Critic: Maximum revisions reached; returning the latest draft.')
            state['current_step'] = 'completed'
            state['feedback'] = ''
            return state

        state['feedback'] = re.sub(r'^\s*REVISION\s*:?\s*', '', clean, flags=re.IGNORECASE) if re.match(r'^\s*REVISION', clean, re.IGNORECASE) else clean
        state['messages'].append(f"Critic: Revision requested. Feedback: {state['feedback'][:100]}...")
        state['current_step'] = 'revision_needed'
        state['revision_count'] = state.get('revision_count', 0) + 1

    return state
