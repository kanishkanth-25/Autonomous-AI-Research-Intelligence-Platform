# agents/researcher.py
from langchain_groq import ChatGroq
from tools.search_tool import search_web
from graph.state import ResearchState
import os
from dotenv import load_dotenv

load_dotenv(override=True)

llm = ChatGroq(
    api_key=os.getenv('GROQ_API_KEY'),
    model_name="openai/gpt-oss-20b",
    max_retries=3
)

def researcher_agent(state: ResearchState) -> ResearchState:
    topic = state['topic']
    print(f'Researcher: Searching for {topic}...')
    state['messages'].append(f'Researcher: Starting research on {topic}')
    state['current_step'] = 'researching'

    results = search_web(topic, num_results=5)

    search_text = '\n\n'.join([
        f"Title: {r['title']}\nContent: {r['content'][:1200]}..." # Truncate each result to 1200 chars to avoid rate limits
        for r in results
    ])

    prompt = f"""You are a research agent. Organize this raw web search data
    about '{topic}' into clear structured research notes.

    Raw search results:
    {search_text}

    Provide organized research notes with key facts."""

    import time
    for attempt in range(5):
        try:
            response = llm.invoke(prompt)
            break
        except Exception as e:
            if "rate_limit" in str(e).lower() or "429" in str(e):
                wait_time = 15 + attempt * 5
                print(f"Rate limit hit in Researcher agent. Sleeping for {wait_time}s (Attempt {attempt+1}/5)...")
                time.sleep(wait_time)
            else:
                raise e
    else:
        raise Exception("Researcher agent failed due to persistent rate limits.")
    state['search_results'] = [response.content]
    state['messages'].append('Researcher: Completed web research')

    return state
