# agents/writer.py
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

def writer_agent(state: ResearchState) -> ResearchState:
    print('Writer: Writing research report...')
    state['messages'].append('Writer: Drafting research report')
    state['current_step'] = 'writing'

    topic = state['topic']
    analysis = state['analysis']
    research = '\n'.join(state['search_results'])

    prompt = f"""You are a professional report writer. Write a comprehensive
    research report about '{topic}'.

    Analysis: {analysis}
    Research Data: {research}
"""
    if state.get('feedback'):
        prompt += f"""
    This is a REVISION. 
    Previous draft: {state['draft_report']}
    Feedback from Critic: {state['feedback']}
    Please address the feedback and improve the report.
"""
    
    prompt += """
    Format the report with these sections:
    # Executive Summary
    # Introduction
    # Key Findings
    # Detailed Analysis
    # Conclusions
    # Recommendations"""

    import time
    for attempt in range(5):
        try:
            response = llm.invoke(prompt)
            break
        except Exception as e:
            if "rate_limit" in str(e).lower() or "429" in str(e):
                wait_time = 15 + attempt * 5
                print(f"Rate limit hit in Writer agent. Sleeping for {wait_time}s (Attempt {attempt+1}/5)...")
                time.sleep(wait_time)
            else:
                raise e
    else:
        raise Exception("Writer agent failed due to persistent rate limits.")
    state['draft_report'] = response.content
    state['messages'].append('Writer: Completed draft report')

    return state
