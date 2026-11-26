# graph/workflow.py
from langgraph.graph import StateGraph, END
from graph.state import ResearchState
from agents.researcher import researcher_agent
from agents.analyst import analyst_agent
from agents.writer import writer_agent
from agents.critic import critic_agent

def create_research_graph():
    graph = StateGraph(ResearchState)

    # Add all 4 agents as nodes
    graph.add_node('researcher', researcher_agent)
    graph.add_node('analyst', analyst_agent)
    graph.add_node('writer', writer_agent)
    graph.add_node('critic', critic_agent)

    # Define the flow
    graph.set_entry_point('researcher')
    graph.add_edge('researcher', 'analyst')
    graph.add_edge('analyst', 'writer')
    graph.add_edge('writer', 'critic')

    # Add conditional edge from critic
    def should_continue(state: ResearchState):
        if state['current_step'] == 'revision_needed' and state.get('revision_count', 0) < 3:
            return 'writer'
        return END

    graph.add_conditional_edges(
        'critic',
        should_continue,
        {
            'writer': 'writer',
            END: END
        }
    )

    return graph.compile()

def run_research(topic: str) -> dict:
    initial_state = ResearchState(
        topic=topic,
        search_results=[],
        analysis='',
        draft_report='',
        final_report='',
        messages=[],
        current_step='starting',
        feedback='',
        revision_count=0
    )

    graph = create_research_graph()
    final_state = graph.invoke(initial_state)

    if not final_state.get('final_report') and final_state.get('draft_report'):
        final_state['final_report'] = final_state['draft_report']
        final_state['current_step'] = 'completed'

    return final_state