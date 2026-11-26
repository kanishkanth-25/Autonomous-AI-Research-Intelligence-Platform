# AutoResearch Agent

AutoResearch Agent is a local full-stack research assistant. A LangGraph workflow coordinates four LangChain agents to search the web, analyze findings, write a report, and review it. The React interface shows agent progress, displays the final report, and lets you export it as Markdown.

## Stack

- **Backend:** Python, FastAPI, LangGraph, LangChain, Groq API, Tavily
- **Frontend:** React, Create React App
- **Persistence:** SQLite through SQLAlchemy
- **Progress updates:** Server-Sent Events (SSE)

## Configure API keys

Create a `.env` file in the workspace root (the folder containing `api/`, `agents/`, and `frontend/`):

```env
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
```

Keep real keys private. The project uses Groq model `openai/gpt-oss-20b`.

## Run locally

Start the backend in one terminal from the workspace root:

```powershell
.\venv\Scripts\python.exe -m uvicorn api.main:app --reload
```

Start the React frontend in a second terminal:

```powershell
cd frontend
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). The backend health endpoint is [http://127.0.0.1:8000/](http://127.0.0.1:8000/), and its interactive API docs are at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

The Python virtual environment and its packages must already be installed for the backend command to work. This workspace does not currently include a Python dependency lock or requirements file.

## Workflow

1. **Researcher** searches Tavily and turns the results into research notes.
2. **Analyst** summarizes insights, trends, and facts.
3. **Writer** produces a structured report.
4. **Critic** approves the report or requests a revision. The workflow allows up to three review cycles and returns the latest draft if it still needs changes at the limit.

The backend streams workflow state from `POST /research/stream`. Completed reports are saved in `research_history.db` and can be revisited through the History panel. The non-streaming endpoint is `POST /research`; saved records are listed by `GET /history`.

## Project layout

```text
agents/       Researcher, analyst, writer, and critic agents
api/          FastAPI application and SSE endpoint
graph/        LangGraph workflow and shared state
tools/        Tavily search and SQLite history helpers
frontend/     React application
```
