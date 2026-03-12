import React, { useState, useEffect, useRef } from "react";
import { Zap, Check, Plus, Code, Github, Upload, X } from "lucide-react";
import { cn } from "../lib/utils";

interface SkillsProps {
  agent: any;
}

export function Skills({ agent }: SkillsProps) {
  const [allSkills, setAllSkills] = useState<any[]>([]);
  const [agentSkills, setAgentSkills] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  
  // Form state
  const [sourceType, setSourceType] = useState<"zip" | "github">("github");
  const [githubUrl, setGithubUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = async () => {
    const [allRes, agentRes] = await Promise.all([
      fetch("/api/skills"),
      fetch(`/api/agents/${agent.id}/skills`)
    ]);
    const allData = await allRes.json();
    const agentData = await agentRes.json();
    setAllSkills(allData);
    setAgentSkills(agentData);
  };

  useEffect(() => {
    fetchData();
  }, [agent.id]);

  const toggleSkill = async (skillId: string) => {
    const isActive = agentSkills.some(s => s.id === skillId);
    await fetch(`/api/agents/${agent.id}/skills`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skillId, active: !isActive }),
    });
    fetchData();
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceType === "zip" && !file) return;
    if (sourceType === "github" && !githubUrl) return;

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("sourceType", sourceType);
      
      if (sourceType === "zip" && file) {
        formData.append("file", file);
      } else if (sourceType === "github") {
        formData.append("githubUrl", githubUrl);
      }

      const res = await fetch("/api/skills", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        setIsAdding(false);
        setGithubUrl("");
        setFile(null);
        fetchData();
      } else {
        const err = await res.json();
        alert("Failed to add skill: " + err.error);
      }
    } catch (error) {
      console.error(error);
      alert("An error occurred while adding the skill.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto relative h-full overflow-y-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-medium mb-2">Agent Skills</h2>
          <p className="text-white/40 text-sm">
            Configure capabilities for <span className="text-emerald-400 font-medium">{agent.name}</span>.
          </p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-black rounded-lg text-sm font-medium hover:bg-emerald-400 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Skill
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {allSkills.map((skill) => {
          const isActive = agentSkills.some(s => s.id === skill.id);
          return (
            <div 
              key={skill.id}
              className={cn(
                "bg-[#0f0f0f] border p-6 rounded-2xl transition-all group",
                isActive ? "border-emerald-500/30" : "border-white/5"
              )}
            >
              <div className="flex items-start justify-between mb-4">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center border transition-colors",
                  isActive ? "bg-emerald-500/10 border-emerald-500/20" : "bg-white/5 border-white/5"
                )}>
                  <Zap className={cn("w-5 h-5", isActive ? "text-emerald-400" : "text-white/20")} />
                </div>
                <button 
                  onClick={() => toggleSkill(skill.id)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                    isActive 
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                      : "bg-white/5 text-white/40 border border-white/5 hover:bg-white/10"
                  )}
                >
                  {isActive ? <><Check className="w-3 h-3" /> Active</> : "Activate"}
                </button>
              </div>
              <h3 className="text-lg font-medium mb-2 flex items-center gap-2">
                {skill.name}
                {skill.source_type === 'github' && <Github className="w-3 h-3 text-white/30" />}
                {skill.source_type === 'zip' && <Upload className="w-3 h-3 text-white/30" />}
              </h3>
              <p className="text-sm text-white/40 mb-6 leading-relaxed">
                {skill.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Add Skill Modal */}
      {isAdding && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-white/5">
              <h3 className="font-medium text-white/90">Add New Skill</h3>
              <button onClick={() => setIsAdding(false)} className="p-1 text-white/40 hover:text-white/90 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleAddSkill} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-medium text-white/60 mb-2">Source Type</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSourceType("github")}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm border transition-all",
                      sourceType === "github" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-white/5 border-white/5 text-white/40 hover:text-white/70"
                    )}
                  >
                    <Github className="w-4 h-4" /> GitHub
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceType("zip")}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm border transition-all",
                      sourceType === "zip" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-white/5 border-white/5 text-white/40 hover:text-white/70"
                    )}
                  >
                    <Upload className="w-4 h-4" /> ZIP Upload
                  </button>
                </div>
              </div>

              {sourceType === "github" ? (
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1.5">Repository URL</label>
                  <input 
                    type="url" 
                    value={githubUrl}
                    onChange={e => setGithubUrl(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500/50"
                    placeholder="https://github.com/user/repo.git"
                    required={sourceType === "github"}
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1.5">Upload ZIP File</label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-white/10 rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all"
                  >
                    <Upload className="w-6 h-6 text-white/20 mb-2" />
                    <span className="text-sm text-white/60">
                      {file ? file.name : "Click to select a .zip file"}
                    </span>
                    <input 
                      type="file" 
                      accept=".zip"
                      ref={fileInputRef}
                      onChange={e => setFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="w-full py-2.5 bg-emerald-500 text-black rounded-lg text-sm font-medium hover:bg-emerald-400 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <><div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" /> Adding...</>
                  ) : (
                    "Add Skill"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
