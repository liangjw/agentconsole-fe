import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export interface Message {
  role: "user" | "model" | "system";
  content: string;
}

const executeCommandDeclaration: FunctionDeclaration = {
  name: "executeCommand",
  description: "Execute a shell command in the Linux sandbox workspace.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: {
        type: Type.STRING,
        description: "The shell command to execute.",
      },
    },
    required: ["command"],
  },
};

const updateCustomizationDeclaration: FunctionDeclaration = {
  name: "updateCustomization",
  description: "Update the agent's customization files (user.md, soul.md, identity.md, agent.md) to learn and adapt over time.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      file: {
        type: Type.STRING,
        description: "The file to update: 'user.md', 'soul.md', 'identity.md', or 'agent.md'",
        enum: ["user.md", "soul.md", "identity.md", "agent.md"]
      },
      content: {
        type: Type.STRING,
        description: "The new full markdown content for the file."
      }
    },
    required: ["file", "content"]
  }
};

const saveMemoryDeclaration: FunctionDeclaration = {
  name: "saveMemory",
  description: "Save or update a memory file in the Zettelkasten-style memory bank. Use this to record important facts, events, or user preferences.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      filename: {
        type: Type.STRING,
        description: "The name of the memory file (must end in .md, e.g., 'user_preferences.md')."
      },
      content: {
        type: Type.STRING,
        description: "The full markdown content to save."
      }
    },
    required: ["filename", "content"]
  }
};

export async function chatWithAgent(
  messages: Message[], 
  workspaceId: string, 
  skills: any[] = [],
  mockFs: { path: string, content: string }[] = []
) {
  const model = "gemini-3-flash-preview";
  const workspacePath = path.join(process.cwd(), "workspaces", workspaceId);
  
  // Load memory context
  let memoryContext = "";
  const memoryPath = path.join(workspacePath, "memory");
  if (fs.existsSync(memoryPath)) {
    const files = fs.readdirSync(memoryPath).filter(f => f.endsWith(".md"));
    for (const file of files) {
      const content = fs.readFileSync(path.join(memoryPath, file), "utf-8");
      memoryContext += `\n--- Memory: ${file} ---\n${content}\n`;
    }
  }

  // Load customization context
  let customContext = "";
  const customPath = path.join(workspacePath, "customization");
  if (fs.existsSync(customPath)) {
    const userMd = fs.existsSync(path.join(customPath, "user.md")) ? fs.readFileSync(path.join(customPath, "user.md"), "utf-8") : "";
    const soulMd = fs.existsSync(path.join(customPath, "soul.md")) ? fs.readFileSync(path.join(customPath, "soul.md"), "utf-8") : "";
    const identityMd = fs.existsSync(path.join(customPath, "identity.md")) ? fs.readFileSync(path.join(customPath, "identity.md"), "utf-8") : "";
    const agentMd = fs.existsSync(path.join(customPath, "agent.md")) ? fs.readFileSync(path.join(customPath, "agent.md"), "utf-8") : "";
    
    customContext = `
--- CUSTOMIZATION CONTEXT ---
[user.md - User Profile]
${userMd}

[soul.md - Agent Soul & Personality]
${soulMd}

[identity.md - Agent Identity]
${identityMd}

[agent.md - Agent Mechanism]
${agentMd}
-----------------------------
`;
  }

  const skillsContext = skills.length > 0 
    ? `\nAVAILABLE SKILLS:\n${skills.map(s => `- ${s.name}: ${s.description}`).join("\n")}`
    : "\nNo special skills currently activated.";
  
  const contents: any[] = messages.map(m => ({
    role: m.role === "system" ? "user" : m.role,
    parts: [{ text: m.content }]
  }));

  let currentMockFs = [...mockFs];

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    let response = await ai.models.generateContent({
      model,
      contents,
      config: {
        tools: [{ functionDeclarations: [executeCommandDeclaration, updateCustomizationDeclaration, saveMemoryDeclaration] }],
        systemInstruction: `You are an Intelligent Agent in a cluster system. 
        You have access to a Linux sandbox (Workspace: ${workspaceId}).
        You can execute commands, manage files, and use skills.
        
        ${customContext}
        
        CURRENT WORKSPACE MEMORY (Zettelkasten):
        ${memoryContext || "No memory files found."}
        ${skillsContext}

        Your task is to help the user within this sandbox. 
        If you need to run a command, use the executeCommand tool.
        If you learn new information about the user, yourself, your identity, or your operational mechanism, use the updateCustomization tool to update the respective markdown files (user.md, soul.md, identity.md, agent.md) to persist this knowledge.
        If you need to record important facts, events, or user preferences during operations, use the saveMemory tool to create or update Zettelkasten-style markdown notes in your memory bank.
        Use the memory context to maintain continuity in your thoughts and the user's ideas.`
      }
    });

    const executedCommands: { command: string, output: string }[] = [];

    if (response.functionCalls && response.functionCalls.length > 0) {
      const call = response.functionCalls[0];
      
      if (call.name === "updateCustomization") {
        const args = call.args as any;
        const { file, content } = args;
        
        if (!fs.existsSync(customPath)) fs.mkdirSync(customPath, { recursive: true });
        fs.writeFileSync(path.join(customPath, file), content);
        
        executedCommands.push({ command: `updateCustomization ${file}`, output: "File updated successfully." });
        
        contents.push({
          role: "model",
          parts: [{ functionCall: call }]
        });
        contents.push({
          role: "user",
          parts: [{
            functionResponse: {
              name: call.name,
              response: { result: "Success" }
            }
          }]
        });

        response = await ai.models.generateContent({
          model,
          contents,
          config: {
            tools: [{ functionDeclarations: [executeCommandDeclaration, updateCustomizationDeclaration, saveMemoryDeclaration] }],
            systemInstruction: `You are an Intelligent Agent in a cluster system.`
          }
        });
      } else if (call.name === "saveMemory") {
        const args = call.args as any;
        const { filename, content } = args;
        
        const memoryPath = path.join(workspacePath, "memory");
        if (!fs.existsSync(memoryPath)) fs.mkdirSync(memoryPath, { recursive: true });
        
        // Ensure filename ends with .md
        const safeFilename = filename.endsWith(".md") ? filename : `${filename}.md`;
        fs.writeFileSync(path.join(memoryPath, safeFilename), content);
        
        executedCommands.push({ command: `saveMemory ${safeFilename}`, output: "Memory saved successfully." });
        
        contents.push({
          role: "model",
          parts: [{ functionCall: call }]
        });
        contents.push({
          role: "user",
          parts: [{
            functionResponse: {
              name: call.name,
              response: { result: "Success" }
            }
          }]
        });

        response = await ai.models.generateContent({
          model,
          contents,
          config: {
            tools: [{ functionDeclarations: [executeCommandDeclaration, updateCustomizationDeclaration, saveMemoryDeclaration] }],
            systemInstruction: `You are an Intelligent Agent in a cluster system.`
          }
        });
      } else if (call.name === "executeCommand") {
        const args = call.args as any;
        const command = args.command;
        
        let output = "";
        try {
          const simulatePrompt = `
You are a Linux terminal simulator.
Current file system state (JSON array of {path, content}):
${JSON.stringify(currentMockFs)}

Note: The 'memory' directory is managed separately. Its contents are:
${memoryContext || "empty"}

The user executed the command: \`${command}\`

Simulate the execution of this command.
Return a JSON object with two properties:
1. "output": The console output (stdout/stderr) of the command.
2. "newFs": The updated file system state (JSON array of {path, content}) after the command executes.

Make sure to handle common commands like ls, cat, echo, touch, mkdir, rm, mv, cp, nano, vi, etc.
Do NOT include files in the 'memory' directory in newFs, as they are managed separately.
Respond ONLY with the raw JSON object, no markdown formatting.
`;
          
          const simResponse = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: [{ role: "user", parts: [{ text: simulatePrompt }] }],
            config: {
              responseMimeType: "application/json",
            }
          });
          
          const simResult = JSON.parse(simResponse.text || "{}");
          output = simResult.output || "";
          if (simResult.newFs) {
            currentMockFs = simResult.newFs;
          }
        } catch (error: any) {
          output = `Simulation failed:\n${error.message}`;
        }

        executedCommands.push({ command, output });

        // Append the function call and response to contents to get the final text response
        contents.push({
          role: "model",
          parts: [{ functionCall: call }]
        });
        contents.push({
          role: "user",
          parts: [{
            functionResponse: {
              name: call.name,
              response: { output }
            }
          }]
        });

        response = await ai.models.generateContent({
          model,
          contents,
          config: {
            tools: [{ functionDeclarations: [executeCommandDeclaration, updateCustomizationDeclaration, saveMemoryDeclaration] }],
            systemInstruction: `You are an Intelligent Agent in a cluster system.`
          }
        });
      }
    }

    return { text: response.text, executedCommands, newMockFs: currentMockFs };
  } catch (error: any) {
    if (error.message?.includes("API key not valid") || error.message?.includes("API key is required")) {
      return { 
        text: "Error: Your Gemini API key is invalid or missing. Please open the Settings menu and either delete the GEMINI_API_KEY secret (to use the default free key) or provide a valid API key.", 
        executedCommands: [], 
        newMockFs: currentMockFs 
      };
    }
    throw error;
  }
}
