# agents/analyst.py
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

def analyst_agent(state: ResearchState) -> ResearchState:
    print('Analyst: Analyzing research data...')
    state['messages'].append('Analyst: Starting deep analysis')
    state['current_step'] = 'analyzing'

    research_data = '\n'.join(state['search_results'])
    topic = state['topic']

    prompt = f"""You are an expert analyst. Analyze this research about '{topic}'.

    Research Data:
    {research_data}

    Provide:
    1. Top 5 key insights
    2. Important trends or patterns
    3. Critical facts and statistics
    4. Overall summary of findings"""

    import time
    for attempt in range(5):
        try:
            response = llm.invoke(prompt)
            break
        except Exception as e:
            if "rate_limit" in str(e).lower() or "429" in str(e):
                wait_time = 15 + attempt * 5
                print(f"Rate limit hit in Analyst agent. Sleeping for {wait_time}s (Attempt {attempt+1}/5)...")
                time.sleep(wait_time)
            else:
                raise e
    else:
        raise Exception("Analyst agent failed due to persistent rate limits.")
    state['analysis'] = response.content
    state['messages'].append('Analyst: Completed analysis with key insights')

    return state
