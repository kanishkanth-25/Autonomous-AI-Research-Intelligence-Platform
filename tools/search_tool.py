# tools/search_tool.py
from tavily import TavilyClient
import os
from dotenv import load_dotenv

load_dotenv()

def search_web(query: str, num_results: int = 5) -> list:
    client = TavilyClient(api_key=os.getenv('TAVILY_API_KEY'))
    
    results = client.search(
        query=query,
        max_results=num_results,
        search_depth="advanced"
    )
    
    extracted = []
    for r in results['results']:
        extracted.append({
            'title': r['title'],
            'content': r['content'],
            'url': r['url']
        })
    
    return extracted