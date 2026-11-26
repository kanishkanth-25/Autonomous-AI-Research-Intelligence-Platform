import { useState, useEffect, useRef } from "react";
import axios from "axios";
import ReactMarkdown from "react-markdown";
import { motion, AnimatePresence } from "framer-motion";

const AGENTS = [
  { id: "researcher", label: "Researcher", icon: "🔍", desc: "Searches web & collects data", color: "cyan" },
  { id: "analyst", label: "Analyst", icon: "🧠", desc: "Finds patterns & insights", color: "violet" },
  { id: "writer", label: "Writer", icon: "✍️", desc: "Drafts the research report", color: "emerald" },
  { id: "critic", label: "Critic", icon: "🎯", desc: "Reviews & improves report", color: "amber" },
];

const colorMap = {
  cyan: { border: "border-cyan-500", bg: "bg-cyan-900/30", text: "text-cyan-400", dot: "bg-cyan-400" },
  violet: { border: "border-violet-500", bg: "bg-violet-900/30", text: "text-violet-400", dot: "bg-violet-400" },
  emerald: { border: "border-emerald-500", bg: "bg-emerald-900/30", text: "text-emerald-400", dot: "bg-emerald-400" },
  amber: { border: "border-amber-500", bg: "bg-amber-900/30", text: "text-amber-400", dot: "bg-amber-400" },
};

function AgentCard({ agent, status }) {
  const c = colorMap[agent.color];
  const isActive = status === "active";
  const isDone   = status === "done";
  const isIdle   = status === "idle";

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02, translateX: 5 }}
      transition={{ duration: 0.3 }}
      className={`
        rounded-2xl border p-4 transition-all duration-300
        ${c.border}/30 ${c.bg} backdrop-blur-md
        ${isActive ? "ring-2 ring-cyan-500/50 shadow-lg shadow-cyan-500/20" : ""}
        ${isIdle   ? "opacity-50 grayscale" : ""}
      `}
    >
      <div className="flex items-center gap-3">
        <div className="text-2xl drop-shadow-md">{agent.icon}</div>
        <div className="flex-1">
          <div className={`font-bold text-sm tracking-tight ${c.text}`}>{agent.label}</div>
          <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{agent.desc}</div>
        </div>
        <div className="flex items-center justify-center w-8 h-8">
          {isDone   && (
            <motion.span 
              initial={{ scale: 0 }} 
              animate={{ scale: 1 }} 
              className="text-emerald-400 text-xl font-bold"
            >
              ✓
            </motion.span>
          )}
          {isIdle   && <span className="text-slate-700/50 text-xl">○</span>}
          {isActive && (
            <div className="flex gap-1 items-center">
              {[0,1,2].map(i => (
                <motion.div
                  key={i}
                  animate={{ 
                    scale: [1, 1.5, 1],
                    opacity: [0.5, 1, 0.5]
                  }}
                  transition={{ 
                    repeat: Infinity, 
                    duration: 1, 
                    delay: i * 0.2 
                  }}
                  className={`w-1.5 h-1.5 rounded-full ${c.dot}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function LogItem({ msg }) {
  const agent = AGENTS.find(a => msg.toLowerCase().includes(a.label.toLowerCase()));
  const c = agent ? colorMap[agent.color] : { text: "text-slate-500" };
  return (
    <motion.div 
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex items-start gap-3 py-2 border-b border-white/5 last:border-0 group"
    >
      <span className={`text-[10px] font-mono mt-1 ${c.text} opacity-50`}>[{new Date().toLocaleTimeString([], {hour12:false, hour:'2-digit', minute:'2-digit', second:'2-digit'})}]</span>
      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/5 ${c.text} border border-white/5`}>
        {agent ? agent.label.toUpperCase() : "SYSTEM"}
      </span>
      <span className="text-xs text-slate-300 leading-relaxed font-medium">{msg}</span>
    </motion.div>
  );
}

export default function App() {
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [agentStatuses, setAgentStatuses] = useState({
    researcher: "idle",
    analyst: "idle",
    writer: "idle",
    critic: "idle",
  });

  const logEndRef = useRef(null);

  useEffect(() => {
    fetchHistory();
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [result?.messages]);

  const fetchHistory = async () => {
    try {
      const res = await axios.get("http://127.0.0.1:8000/history");
      setHistory(res.data);
    } catch (err) {
      console.error("Failed to fetch history:", err);
    }
  };

  const handleResearch = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setResult({ topic, messages: [], final_report: "", current_step: "starting" });
    setError("");
    setAgentStatuses({ researcher: "idle", analyst: "idle", writer: "idle", critic: "idle" });

    try {
      const response = await fetch("http://127.0.0.1:8000/research/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.done) {
                setLoading(false);
                fetchHistory();
                continue;
              }

              setResult(prev => ({
                ...prev,
                ...data,
                messages: data.messages || prev.messages
              }));

              // Update agent statuses based on current_step
              setAgentStatuses(prev => {
                const step = data.current_step;
                const newStatuses = { ...prev };
                if (step === 'researching') newStatuses.researcher = 'active';
                if (step === 'analyzing') { newStatuses.researcher = 'done'; newStatuses.analyst = 'active'; }
                if (step === 'writing') { newStatuses.analyst = 'done'; newStatuses.writer = 'active'; }
                if (step === 'reviewing' || step === 'revision_needed') { newStatuses.writer = 'done'; newStatuses.critic = 'active'; }
                if (step === 'completed') { newStatuses.critic = 'done'; }
                return newStatuses;
              });
            } catch (e) {
              console.error("Error parsing SSE data:", e);
            }
          }
        }
      }
    } catch (err) {
      setError("Failed to connect to research agent. Please ensure the backend is running.");
      setLoading(false);
    }
  };

  const handleDownload = (reportContent) => {
    if (!reportContent) return;
    const blob = new Blob([reportContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeTopic = topic.slice(0, 30).replace(/[^a-z0-9_-]+/gi, "_").replace(/^_+|_+$/g, "") || "report";
    a.download = `research_${safeTopic}.md`;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="min-h-screen bg-[#05060f] text-white font-sans selection:bg-cyan-500/30">

      {/* Decorative Gradients */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-cyan-500/10 blur-[120px] rounded-full"></div>
        <div className="absolute top-[20%] -right-[10%] w-[35%] h-[35%] bg-violet-600/10 blur-[120px] rounded-full"></div>
        <div className="absolute -bottom-[10%] left-[20%] w-[30%] h-[30%] bg-blue-600/10 blur-[120px] rounded-full"></div>
      </div>

      {/* Header */}
      <header className="border-b border-white/5 bg-slate-900/40 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-xl shadow-lg shadow-cyan-500/20">🚀</div>
            <div>
              <h1 className="font-black text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">AutoResearch <span className="text-cyan-400">Agent</span></h1>
              <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500">Agentic Intelligence System</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="text-xs font-bold text-slate-400 hover:text-white transition-colors flex items-center gap-2"
            >
              <span className="text-lg">🕗</span> History
            </button>
            <div className="h-4 w-px bg-white/10"></div>
            <div className="flex items-center gap-2.5 text-[10px] font-bold text-emerald-400 bg-emerald-400/10 px-3 py-1.5 rounded-full border border-emerald-400/20">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
              SYSTEM ACTIVE
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10">

        {/* Left Column (Input & Agents) */}
        <div className="lg:col-span-4 space-y-6">

          {/* Search Box */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-md shadow-2xl relative overflow-hidden group"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-6 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]"></span>
              Research Objective
            </h2>
            <textarea
              className="w-full bg-black/20 border border-white/5 rounded-2xl px-5 py-4 text-sm text-white placeholder-slate-600 resize-none focus:outline-none focus:ring-2 focus:ring-cyan-500/30 transition-all min-h-[120px]"
              placeholder="Enter your research query..."
              value={topic}
              onChange={e => setTopic(e.target.value)}
            />
            <motion.button
              whileHover={{ scale: 1.02, backgroundColor: "#fff", color: "#000" }}
              whileTap={{ scale: 0.98 }}
              onClick={handleResearch}
              disabled={loading || !topic.trim()}
              className={`
                mt-6 w-full py-4 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all duration-300
                ${loading || !topic.trim()
                  ? "bg-white/5 text-slate-600 cursor-not-allowed border border-white/5"
                  : "bg-white/10 text-white border border-white/10 hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]"
                }
              `}
            >
              {loading ? (
                <div className="flex items-center justify-center gap-3">
                  <div className="w-3 h-3 border-2 border-slate-600 border-t-white rounded-full animate-spin"></div>
                  <span>Uplinking...</span>
                </div>
              ) : "Initialize Search"}
            </motion.button>
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }}
                className="text-red-400 text-[9px] font-black mt-4 px-3 py-2 bg-red-400/10 border border-red-400/20 rounded-lg uppercase tracking-wider flex items-center gap-2"
              >
                <span>⚠️</span> {error}
              </motion.div>
            )}
          </motion.div>

          {/* Pipeline */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white/5 border border-white/10 rounded-[32px] p-8 backdrop-blur-md"
          >
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-8 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.5)]"></span>
              Agent Pipeline
            </h2>
            <div className="space-y-4">
              {AGENTS.map(agent => (
                <AgentCard
                  key={agent.id}
                  agent={agent}
                  status={agentStatuses[agent.id]}
                />
              ))}
            </div>
          </motion.div>
        </div>

        {/* Right Column (Output) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* History Overlay */}
          <AnimatePresence>
            {showHistory && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-xl overflow-hidden shadow-2xl shadow-black/50"
              >
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                    <motion.span animate={{ rotate: 360 }} transition={{ duration: 10, repeat: Infinity, ease: "linear" }} className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]"></motion.span>
                    Research Archive
                  </h2>
                  <button 
                    onClick={() => setShowHistory(false)} 
                    className="text-slate-400 hover:text-white transition-all text-[10px] font-black uppercase tracking-widest px-5 py-2.5 bg-white/5 hover:bg-white/10 rounded-full border border-white/10"
                  >
                    Close Archive
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[400px] overflow-y-auto custom-scrollbar pr-2">
                  {history.map((item, idx) => (
                    <motion.div 
                      key={idx} 
                      whileHover={{ scale: 1.02, backgroundColor: "rgba(255,255,255,0.08)" }}
                      className="bg-white/5 border border-white/5 rounded-2xl p-6 cursor-pointer transition-all group relative overflow-hidden"
                      onClick={() => {
                        setResult(item);
                        setTopic(item.topic);
                        setShowHistory(false);
                      }}
                    >
                      <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 blur-3xl rounded-full"></div>
                      <div className="text-[10px] text-slate-500 mb-2 font-bold flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-slate-700"></span>
                        {new Date(item.created_at).toLocaleDateString()}
                      </div>
                      <h3 className="text-sm font-black mb-4 line-clamp-1 group-hover:text-cyan-400 transition-colors uppercase tracking-tight">{item.topic}</h3>
                      <div className="text-[10px] font-black uppercase tracking-widest text-cyan-400 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        Detail Report <span className="translate-x-0 group-hover:translate-x-1 transition-transform">→</span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Display Area */}
          <AnimatePresence mode="wait">
            {result ? (
              <motion.div 
                key="result"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -30 }}
                className="space-y-6"
              >
                {/* Progress Log */}
                <div className="bg-white/5 border border-white/10 rounded-[32px] p-8 backdrop-blur-md shadow-xl border-l-4 border-l-cyan-500/30">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(6,182,212,0.5)]"></div>
                      Intelligence Feed
                    </h2>
                    <div className="text-[10px] font-mono text-cyan-500/50">LINK_STABLE // STREAM_ACTIVE</div>
                  </div>
                  <div className="bg-black/60 rounded-2xl p-6 max-h-[220px] overflow-y-auto border border-white/5 custom-scrollbar font-mono">
                    {result.messages.length === 0 && (
                      <div className="text-slate-600 text-[10px] italic py-2">Awaiting telemetry data...</div>
                    )}
                    {result.messages.map((msg, i) => (
                      <LogItem key={i} msg={msg} />
                    ))}
                    <div ref={logEndRef} />
                  </div>
                </div>

                {/* Major Content */}
                <div className="bg-white/5 border border-white/10 rounded-[48px] p-10 md:p-14 backdrop-blur-xl shadow-2xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 blur-[120px] rounded-full -mr-48 -mt-48"></div>
                  <div className="absolute bottom-0 left-0 w-96 h-96 bg-violet-500/5 blur-[120px] rounded-full -ml-48 -mb-48"></div>
                  
                  <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 pb-10 border-b border-white/10 gap-8">
                    <div>
                      <h2 className="text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-white to-white/30 mb-4 uppercase">{result.topic}</h2>
                      <div className="flex items-center gap-4">
                        <span className="px-3 py-1 rounded bg-cyan-500/10 border border-cyan-500/20 text-[10px] font-black text-cyan-400 uppercase tracking-widest">SECURE_ASSET</span>
                        <div className="h-4 w-px bg-white/10"></div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Synthesis Mode: Deep Web Analysis</span>
                      </div>
                    </div>
                    {result.final_report && (
                      <motion.button
                        whileHover={{ scale: 1.05, backgroundColor: "#06b6d4" }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleDownload(result.final_report)}
                        className="bg-white text-black px-10 py-5 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all shadow-2xl shadow-cyan-500/20 flex items-center gap-3 self-start"
                      >
                        <span>⬇</span> Export Intelligence
                      </motion.button>
                    )}
                  </div>
                  
                  {loading && !result.final_report ? (
                    <div className="flex flex-col items-center justify-center py-40 space-y-10">
                      <div className="relative">
                        <motion.div 
                          animate={{ rotate: 360 }}
                          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                          className="w-24 h-24 border-[4px] border-cyan-500/5 border-t-cyan-500 rounded-full"
                        />
                        <div className="absolute inset-0 flex items-center justify-center text-3xl">🧠</div>
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-black text-white uppercase tracking-[0.4em] mb-3 animate-pulse">Processing Insights</p>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Synchronizing agent nodes for final synthesis...</p>
                      </div>
                    </div>
                  ) : (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.4 }}
                      className="prose prose-invert prose-cyan max-w-none prose-p:text-slate-300 prose-p:leading-loose prose-h3:text-cyan-400 prose-strong:text-white prose-blockquote:border-l-cyan-500 prose-blockquote:bg-white/5 prose-blockquote:py-2 prose-blockquote:px-6 prose-blockquote:rounded-r-xl"
                    >
                      <ReactMarkdown>{result.final_report}</ReactMarkdown>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="empty"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex-1 flex flex-col items-center justify-center border border-white/10 bg-white/[0.01] rounded-[64px] p-24 text-center backdrop-blur-sm group relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 via-transparent to-violet-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-1000"></div>
                <motion.div 
                  animate={{ 
                    y: [0, -15, 0],
                    rotate: [0, 8, -8, 0]
                  }}
                  transition={{ 
                    duration: 6, 
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  className="w-32 h-32 rounded-[40px] bg-gradient-to-br from-white/10 via-white/5 to-transparent flex items-center justify-center text-6xl mb-12 shadow-2xl border border-white/10 z-10"
                >
                  📡
                </motion.div>
                <h3 className="text-3xl font-black mb-6 tracking-tight z-10">Intelligence Node <span className="text-cyan-500">Standby</span></h3>
                <p className="text-slate-400 text-sm max-w-sm mx-auto leading-loose z-10">
                  The agent constellation is fully synchronized and awaiting research coordinates. Initiate uplink via the objective panel.
                </p>
                <div className="mt-16 flex items-center gap-8 opacity-20 group-hover:opacity-50 transition-all duration-700 z-10">
                  <div className="h-px w-16 bg-gradient-to-r from-transparent to-white/40"></div>
                  <div className="text-[10px] font-black uppercase tracking-[0.6em]">Awaiting Instruction</div>
                  <div className="h-px w-16 bg-gradient-to-l from-transparent to-white/40"></div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255,255,255,0.02);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.2);
        }
      `}</style>
    </div>
  );
}