import React, { useState, useEffect } from "react";
import { Sidebar } from "./components/Sidebar";
import { Chat } from "./components/Chat";
import { Workspace } from "./components/Workspace";
import { Skills } from "./components/Skills";
import { Memory } from "./components/Memory";
import { Customization } from "./components/Customization";
import { Settings } from "./components/Settings";
import { MessageSquare, Layout, Brain, Zap, Folder, Users, Sliders } from "lucide-react";
import { cn } from "./lib/utils";
import { io, Socket } from "socket.io-client";

export type ViewMode = "studio" | "skills" | "memory" | "customization" | "settings";

let socket: Socket;

export default function App() {
  const [activeAgent, setActiveAgent] = useState<any>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("studio");
  const [agents, setAgents] = useState<any[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [terminalOutput, setTerminalOutput] = useState<string[]>([]);
  const [activeSessions, setActiveSessions] = useState<Record<string, string>>({});
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const activeAgentRef = React.useRef(activeAgent);

  useEffect(() => {
    activeAgentRef.current = activeAgent;
  }, [activeAgent]);

  useEffect(() => {
    socket = io();

    socket.on("connect", () => {
      setSocketConnected(true);
      if (activeAgentRef.current) {
        // Re-join if we reconnect
        socket.emit("join_agent", activeAgentRef.current.id, () => {});
      }
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    socket.on("agent_status_update", (sessions: Record<string, string>) => {
      setActiveSessions(sessions);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const fetchAgents = async () => {
    const res = await fetch("/api/agents");
    const data = await res.json();
    setAgents(data);
    return data;
  };

  useEffect(() => {
    fetchAgents().then(data => {
      if (data.length > 0) handleAgentSelect(data[0]);
    });
  }, []);

  const handleAgentSelect = (agent: any) => {
    if (activeAgent?.id === agent.id) {
      if (viewMode === "settings") setViewMode("studio");
      return;
    }
    
    if (activeAgent) {
      socket.emit("leave_agent", activeAgent.id);
    }

    setSessionError(null);
    setViewMode("studio");
    socket.emit("join_agent", agent.id, (response: { success: boolean, error?: string }) => {
      if (response.success) {
        setActiveAgent(agent);
        setTerminalOutput([]);
      } else {
        setSessionError(response.error || "Failed to join agent session.");
        setActiveAgent(agent); // Still allow viewing, but we'll show an error/disable chat
        setTerminalOutput([]);
      }
    });
  };

  const createAgent = async (name: string, description: string, templateId: string) => {
    await fetch("/api/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, sandbox_template_id: templateId }),
    });
    const data = await fetchAgents();
    handleAgentSelect(data[data.length - 1]);
  };

  const handleCommandsExecuted = (commands: {command: string, output: string}[]) => {
    setTerminalOutput(prev => {
      const newLines = [...prev];
      for (const cmd of commands) {
        newLines.push(`$ ${cmd.command}`);
        newLines.push(cmd.output);
      }
      return newLines;
    });
  };

  const isAgentBusy = socketConnected && activeAgent && activeSessions[activeAgent.id] && activeSessions[activeAgent.id] !== socket?.id;

  return (
    <div className="flex h-screen bg-[#0a0a0a] text-white font-sans overflow-hidden">
      <Sidebar 
        agents={agents} 
        activeAgent={activeAgent} 
        setActiveAgent={handleAgentSelect}
        onCreateAgent={createAgent}
        activeSessions={activeSessions}
        currentSocketId={socket?.id}
        onSettingsClick={() => setViewMode("settings")}
      />
      
      <main className="flex-1 flex flex-col relative min-w-0">
        {viewMode === "settings" ? (
          <Settings />
        ) : activeAgent ? (
          <>
            {/* Agent Header & Tabs */}
            <header className="h-14 border-b border-white/5 bg-[#0f0f0f] px-4 shrink-0 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                  <Brain className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h1 className="text-sm font-medium text-white/90 leading-tight">
                      {activeAgent.name}
                    </h1>
                    {isAgentBusy && (
                      <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-[10px] font-medium border border-amber-500/20">
                        <Users className="w-3 h-3" />
                        Busy
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-white/40 font-mono leading-tight mt-0.5">
                    ws: {activeAgent.workspace_id}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg border border-white/5">
                <TabButton active={viewMode === "studio"} onClick={() => setViewMode("studio")} icon={<Layout className="w-3.5 h-3.5" />} label="Studio" />
                <TabButton active={viewMode === "skills"} onClick={() => setViewMode("skills")} icon={<Zap className="w-3.5 h-3.5" />} label="Skills" />
                <TabButton active={viewMode === "memory"} onClick={() => setViewMode("memory")} icon={<Folder className="w-3.5 h-3.5" />} label="Memory" />
                <TabButton active={viewMode === "customization"} onClick={() => setViewMode("customization")} icon={<Sliders className="w-3.5 h-3.5" />} label="Customization" />
              </div>
            </header>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden bg-[#0a0a0a] relative">
              {isAgentBusy && (
                <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
                  <div className="bg-[#141414] border border-white/10 p-6 rounded-xl max-w-md text-center shadow-2xl">
                    <Users className="w-12 h-12 text-amber-500 mx-auto mb-4 opacity-80" />
                    <h3 className="text-lg font-medium text-white mb-2">Agent is Busy</h3>
                    <p className="text-sm text-white/60">
                      {sessionError || "Another user is currently interacting with this agent. Please wait until they finish or select another agent from the sidebar."}
                    </p>
                  </div>
                </div>
              )}
              
              <div className={cn("h-full flex", viewMode !== "studio" && "hidden")}>
                <div className="w-[360px] border-r border-white/5 flex-shrink-0 flex flex-col">
                  <Chat 
                    agent={activeAgent} 
                    onActionComplete={() => setRefreshTrigger(prev => prev + 1)} 
                    onCommandsExecuted={handleCommandsExecuted}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <Workspace 
                    workspace={{ id: activeAgent.workspace_id }} 
                    refreshTrigger={refreshTrigger} 
                    terminalOutput={terminalOutput}
                  />
                </div>
              </div>
              <div className={cn("h-full", viewMode !== "skills" && "hidden")}>
                <Skills agent={activeAgent} />
              </div>
              <div className={cn("h-full", viewMode !== "memory" && "hidden")}>
                <Memory workspace={{ id: activeAgent.workspace_id }} />
              </div>
              <div className={cn("h-full", viewMode !== "customization" && "hidden")}>
                <Customization workspace={{ id: activeAgent.workspace_id }} />
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <Brain className="w-16 h-16 text-white/10 mb-4" />
            <h2 className="text-xl font-medium text-white/60">No Agent Selected</h2>
            <p className="text-sm text-white/30 max-w-md mt-2">
              Create an agent from the sidebar. Each agent comes with its own isolated sandbox workspace, memory bank, and configurable skills.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
        active ? "bg-white/10 text-white shadow-sm" : "text-white/40 hover:text-white/70 hover:bg-white/5"
      )}
    >
      {icon}
      {label}
    </button>
  );
}
