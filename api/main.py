import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from graph.workflow import run_research, create_research_graph
from graph.state import ResearchState
from tools.history_tool import init_db, save_research, get_history
import json
import asyncio

app = FastAPI(title="AutoResearch Agent API")

# Initialize database
init_db()

# Allow React frontend to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ResearchRequest(BaseModel):
    topic: str

class ResearchResponse(BaseModel):
    id: int = None
    topic: str
    final_report: str
    messages: list
    current_step: str

@app.get("/")
def root():
    return {"message": "AutoResearch Agent API is running!"}

@app.get("/history")
def history():
    return get_history()

@app.post("/research")
async def research(request: ResearchRequest):
    print(f"Research request received: {request.topic}")
    result = run_research(request.topic)
    
    # Save to history
    saved_record = save_research(
        topic=result['topic'],
        final_report=result['final_report'],
        messages=result['messages']
    )
    
    return ResearchResponse(
        id=saved_record.id,
        topic=result['topic'],
        final_report=result['final_report'],
        messages=result['messages'],
        current_step=result['current_step']
    )

@app.post("/research/stream")
async def research_stream(request: ResearchRequest):
    async def event_generator():
        graph = create_research_graph()
        initial_state = ResearchState(
            topic=request.topic,
            search_results=[],
            analysis='',
            draft_report='',
            final_report='',
            messages=[],
            current_step='starting',
            feedback='',
            revision_count=0
        )
        
        # Stream events from the graph
        final_state = None
        async for event in graph.astream(initial_state, stream_mode="values"):
            final_state = event
            # Cleanly handle any non-serializable content if needed
            yield f"data: {json.dumps(event)}\n\n"
            await asyncio.sleep(0.1)
        
        # After completion, save to history (final state) using the last event from the stream
        if final_state:
            save_research(
                topic=final_state.get('topic', request.topic),
                final_report=final_state.get('final_report', ''),
                messages=final_state.get('messages', [])
            )
        yield "data: {\"done\": true}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")