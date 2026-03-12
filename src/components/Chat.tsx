import React, { useState, useRef, useEffect } from "react";
import { Send, User, Bot, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";
import ReactMarkdown from "react-markdown";

interface ChatProps {
  agent: any;
  onActionComplete?: () => void;
  onCommandsExecuted?: (commands: {command: string, output: string}[]) => void;
}

export function Chat({ agent, onActionComplete, onCommandsExecuted }: ChatProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          messages: [...messages, userMessage],
          workspaceId: agent.workspace_id,
          agentId: agent.id
        }),
      });
      const data = await response.json();
      setMessages((prev) => [...prev, { role: "model", content: data.text }]);
      if (data.executedCommands && data.executedCommands.length > 0 && onCommandsExecuted) {
        onCommandsExecuted(data.executedCommands);
      }
      if (onActionComplete) onActionComplete();
    } catch (error) {
      console.error(error);
      setMessages((prev) => [...prev, { role: "model", content: "Error communicating with agent." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-20 px-4">
            <Bot className="w-10 h-10 mb-3" />
            <p className="text-xs max-w-[250px]">
              Agent <span className="text-emerald-400 font-medium">{agent.name}</span> is ready in sandbox <span className="font-mono text-emerald-400">{agent.workspace_id}</span>.
              Ask it to execute commands, write code, or manage your workspace.
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cn(
            "flex gap-3 max-w-3xl mx-auto",
            m.role === "user" ? "flex-row-reverse" : "flex-row"
          )}>
            <div className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border",
              m.role === "user" ? "bg-white/5 border-white/10" : "bg-emerald-500/10 border-emerald-500/20"
            )}>
              {m.role === "user" ? <User className="w-4 h-4 text-white/60" /> : <Bot className="w-4 h-4 text-emerald-400" />}
            </div>
            <div className={cn(
              "flex-1 px-4 py-2 rounded-2xl text-sm leading-relaxed",
              m.role === "user" ? "bg-white/5 text-white/90" : "text-white/80"
            )}>
              <div className="markdown-body prose prose-invert max-w-none">
                <ReactMarkdown>
                  {m.content}
                </ReactMarkdown>
              </div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-4 max-w-3xl mx-auto">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
            </div>
            <div className="flex-1 flex items-center gap-2 text-white/20 text-xs italic">
              Agent is thinking...
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/5 bg-[#0f0f0f]">
        <form onSubmit={handleSend} className="max-w-3xl mx-auto relative">
          <input
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 pr-10 text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
            placeholder="Send a task..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button 
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-emerald-500 text-black rounded-lg hover:bg-emerald-400 disabled:opacity-50 disabled:hover:bg-emerald-500 transition-all"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
