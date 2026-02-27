// ============================================================================
// UI DASHBOARD & EVENT HANDLING
// ============================================================================

let editingAgentId = null;

function updateUI() {
    const list = document.getElementById('agent-list-ui'); 
    if (!list) return;
    list.innerHTML = '';
    
    teams.forEach(team => {
        let teamAgents = agents.filter(a => a.teamId === team.id);
        if (teamAgents.length > 0 || team.id !== 't_exec') {
            list.innerHTML += `<div class="team-header" style="border-color: ${team.color}; color: ${team.color};"><span>👥 ${team.name}</span> <span>${teamAgents.length}</span></div>`;
            
            teamAgents.forEach(agent => {
                let stateClass = '';
                if (agent.isManager) stateClass = 'boss';
                else if (agent.state === 'TYPING') stateClass = 'busy'; 
                else if (agent.state === 'THINKING') stateClass = 'thinking';
                else if (agent.state === 'CHILLING' || agent.state === 'WALKING_TO_CHILL') stateClass = 'chilling';
                else if (agent.state === 'WORKING_OUT' || agent.state === 'WALKING_TO_GYM') stateClass = 'sport';

                let healthColor = agent.health === 'OK' ? 'var(--accent-green)' : (agent.health === 'WARN' ? 'var(--accent-yellow)' : 'var(--accent-red)');
                
                let customHTML = '';
                for (const [key, value] of Object.entries(agent.customMetrics)) {
                    let color = key === 'Tokens' ? 'var(--accent-yellow)' : 'var(--accent-blue)';
                    customHTML += `<div class="metric-item"><span class="label">${key}:</span> <span class="val" style="color:${color}">${value}</span></div>`;
                }
                
                let bossIcon = agent.isManager ? '👑 ' : '';
                
                // NEU: Zahnrad-Icon für den Edit-Modus hinzugefügt
                list.innerHTML += `
                <div class="agent-card ${stateClass}" style="border-left-color: ${agent.isManager ? '#ffd700' : team.color};">
                    <div>
                        <div class="agent-card-header">
                            <div>
                                <strong style="color: ${agent.color}; cursor:pointer;" onclick="document.getElementById('terminal-input').value = '@${agent.name} '; document.getElementById('terminal-input').focus();">${bossIcon}@${agent.name}</strong>
                                <span style="cursor:pointer; margin-left: 5px; opacity: 0.5;" title="Agent bearbeiten" onclick="openEditAgentModal(${agent.id})">⚙️</span>
                            </div>
                            <span class="agent-status">[${agent.state}]</span>
                        </div>
                        <div class="agent-task">> ${agent.task}</div>
                    </div>
                    <div class="agent-metrics">
                        <div class="metric-item"><span class="label">HLTH:</span> <span class="val" style="color:${healthColor}">${agent.health}</span></div>
                        <div class="metric-item"><span class="label">CONF:</span> <span class="val">${agent.confidence}%</span></div>
                        ${customHTML}
                    </div>
                    <div class="progress-container"><div class="progress-bar" style="width: ${agent.progress}%"></div></div>
                </div>`;
            });
        }
    });
}

//Diese Funktion lädt die Daten eines existierenden Agenten in das Modal
function openEditAgentModal(agentId) {
    const agent = agents.find(a => a.id === agentId);
    if (!agent) return;

    editingAgentId = agentId;
    document.getElementById('agentModalTitle').innerText = `Agent [${agent.name}] bearbeiten`;
    document.getElementById('btnSaveAgent').innerText = "Speichern";

    // Dropdowns füllen (müssen wir auch hier machen, falls Modal vorher nie offen war)
    const teamSelect = document.getElementById('cfgAgentTeam');
    if (teamSelect) {
        teamSelect.innerHTML = '';
        teams.forEach(t => { 
            // Manager dürfen im Exec-Team bleiben
            if(t.id !== 't_exec' || agent.isManager) teamSelect.innerHTML += `<option value="${t.id}">${t.name}</option>`; 
        });
        teamSelect.value = agent.teamId;
    }
    
    const egoSelect = document.getElementById('cfgEgo');
    if (egoSelect && typeof globalEgos !== 'undefined') {
        egoSelect.innerHTML = '';
        for (const egoName in globalEgos) { egoSelect.innerHTML += `<option value="${egoName}">${egoName}</option>`; }
        if (agent.ego) egoSelect.value = agent.ego;
    }

    // Werte eintragen
    document.getElementById('cfgName').value = agent.name;
    document.getElementById('cfgColor').value = agent.color;
    document.getElementById('cfgRole').value = agent.role;
    document.getElementById('cfgSystemPrompt').value = agent.systemPrompt || ""; // <-- NEU: System Prompt laden
    document.getElementById('cfgToolWeb').checked = agent.tools.includes('can_web_search');
    document.getElementById('cfgToolRag').checked = agent.tools.includes('can_read_rag');
    document.getElementById('cfgToolApprove').checked = agent.tools.includes('can_approve');
    document.getElementById('cfgToolNotion').checked = agent.tools.includes('can_use_notion');
    document.getElementById('cfgToolReadDoc').checked = agent.tools.includes('can_read_document');
    document.getElementById('cfgToolDeployDoc').checked = agent.tools.includes('can_deploy_document');

    if (!agent.apiConfig) {
        document.getElementById('cfgType').value = 'simulated';
    } else if (agent.apiConfig.provider === 'gemini') {
        document.getElementById('cfgType').value = 'gemini';
        document.getElementById('cfgGeminiKey').value = agent.apiConfig.apiKey || '';
    } else {
        document.getElementById('cfgType').value = 'api';
        document.getElementById('cfgUrl').value = agent.apiConfig.url || '';
        document.getElementById('cfgModel').value = agent.apiConfig.model || '';
    }
    
    toggleApiConfig();
    document.getElementById('agentModal').style.display = 'flex';
}

function closeAgentModal() { 
    editingAgentId = null;
    const modal = document.getElementById('agentModal');
    if(modal) modal.style.display = 'none'; 
}

function toggleApiConfig() { 
    const type = document.getElementById('cfgType').value;
    const geminiGroup = document.getElementById('apiConfigGemini');
    const customGroup = document.getElementById('apiConfigCustom');
    
    if (type === 'gemini') {
        if(geminiGroup) geminiGroup.style.display = 'block';
        if(customGroup) customGroup.style.display = 'none';
    } else if (type === 'api') {
        if(geminiGroup) geminiGroup.style.display = 'none';
        if(customGroup) customGroup.style.display = 'block';
    } else { 
        if(geminiGroup) geminiGroup.style.display = 'none';
        if(customGroup) customGroup.style.display = 'none';
    }
}

// NEU: Umbenannt zu saveAgent. Prüft, ob wir bearbeiten oder neu erstellen.
function saveAgent() {
    const name = document.getElementById('cfgName').value.trim(); 
    const color = document.getElementById('cfgColor').value;
    const type = document.getElementById('cfgType').value;
    const teamId = document.getElementById('cfgAgentTeam').value;
    const role = document.getElementById('cfgRole') ? document.getElementById('cfgRole').value.trim() : "Generalist";
    const systemPrompt = document.getElementById('cfgSystemPrompt') ? document.getElementById('cfgSystemPrompt').value.trim() : ""; // <-- NEU
    const ego = document.getElementById('cfgEgo') ? document.getElementById('cfgEgo').value : "Workaholic";
    
    let tools = [];
    if (document.getElementById('cfgToolWeb') && document.getElementById('cfgToolWeb').checked) tools.push('can_web_search');
    if (document.getElementById('cfgToolRag') && document.getElementById('cfgToolRag').checked) tools.push('can_read_rag');
    if (document.getElementById('cfgToolApprove') && document.getElementById('cfgToolApprove').checked) tools.push('can_approve');
    if (document.getElementById('cfgToolNotion') && document.getElementById('cfgToolNotion').checked) tools.push('can_use_notion');
    if (document.getElementById('cfgToolReadDoc') && document.getElementById('cfgToolReadDoc').checked) tools.push('can_read_document');
    if (document.getElementById('cfgToolDeployDoc') && document.getElementById('cfgToolDeployDoc').checked) tools.push('can_deploy_document');
    if(!name) return alert("Bitte einen Namen vergeben.");

    let apiConfig = null;
    if (type === 'api') {
        const url = document.getElementById('cfgUrl').value.trim(); 
        const model = document.getElementById('cfgModel').value.trim();
        if(!url || !model) return alert("Bitte API URL und Modell-Namen angeben.");
        apiConfig = { provider: 'custom', url: url, model: model };
    } else if (type === 'gemini') { 
        const apiKey = document.getElementById('cfgGeminiKey').value.trim();
        if(!apiKey) return alert("Bitte gib deinen Gemini API Key ein.");
        apiConfig = { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: apiKey }; 
    }

    if (editingAgentId !== null) {
        // Bearbeiten-Modus: Finde den Agenten und aktualisiere ihn
        const agent = agents.find(a => a.id === editingAgentId);
        if (agent) {
            agent.updateConfig({
                name: name, color: color, teamId: teamId, role: role, ego: ego, tools: tools, apiConfig: apiConfig, systemPrompt: systemPrompt
            });
            logMessage(`Konfiguration aktualisiert.`, 'system', agent.name);
        }
    } else {
        // Beim Erstellen (Neu):
        if(agents.find(a => a.name.toLowerCase() === name.toLowerCase())) return alert("Name existiert bereits!");
        // systemPrompt am Ende hinzugefügt
        agents.push(new Agent(agents.length, name, color, apiConfig, false, teamId, role, ego, tools, systemPrompt)); 
        document.getElementById('active-count').innerText = agents.filter(a => !a.isManager).length;
    }

    updateUI();
    closeAgentModal();
}

function logMessage(msg, type='system', agentName='') {
    const logs = document.getElementById('system-logs'); 
    if(!logs) return;
    const timeStr = new Date().toLocaleTimeString('de-DE');
    const div = document.createElement('div'); div.className = 'log-entry';
    let prefix = "[SYSTEM]"; 
    if(type === 'user') prefix = "[USER]"; 
    if(type === 'agent' || agentName !== '') prefix = `[${agentName || 'AGENT'}]`;
    div.innerHTML = `<span class="time">[${timeStr}]</span><span class="${type}">${prefix} ${msg}</span>`;
    logs.appendChild(div); logs.scrollTop = logs.scrollHeight;
}

function openTeamModal() { document.getElementById('teamModal').style.display = 'flex'; }
function closeTeamModal() { document.getElementById('teamModal').style.display = 'none'; }
function submitNewTeam() {
    const name = document.getElementById('cfgTeamName').value.trim();
    const color = document.getElementById('cfgTeamColor').value;
    if(!name) return alert("Bitte einen Team-Namen vergeben.");
    if(teams.find(t => t.name.toLowerCase() === name.toLowerCase())) return alert("Team existiert bereits!");
    
    teams.push({ id: 't_' + Math.floor(Math.random()*9999), name: name, color: color });
    closeTeamModal();
    logMessage(`Neues Team gegründet: ${name}`, 'system');
}

// Öffnet das Modal und füllt die Dropdowns
function openAgentModal() {
    const workerCount = agents.filter(a => !a.isManager).length;
    if (workerCount >= workstations.length) return alert("Büro ist voll! Keine Plätze mehr frei.");
    
    const teamSelect = document.getElementById('cfgAgentTeam');
    if (teamSelect) {
        teamSelect.innerHTML = '';
        teams.forEach(t => {
            if(t.id !== 't_exec') teamSelect.innerHTML += `<option value="${t.id}">${t.name}</option>`;
        });
    }

    const egoSelect = document.getElementById('cfgEgo');
    if (egoSelect && typeof globalEgos !== 'undefined') {
        egoSelect.innerHTML = '';
        for (const egoName in globalEgos) {
            egoSelect.innerHTML += `<option value="${egoName}">${egoName}</option>`;
        }
    }

    const names = ["Claude", "Llama", "GPT-4", "Ollama", "Dev_Bot"];
    document.getElementById('cfgName').value = names[Math.floor(Math.random() * names.length)] + "_" + Math.floor(Math.random() * 99);
    const avColors = ["#f85149", "#58a6ff", "#2ea043", "#d2a8ff", "#e3b341", "#ff7b72"];
    document.getElementById('cfgColor').value = avColors[Math.floor(Math.random() * avColors.length)];
    
    // Setzt das Dropdown beim Öffnen auf Standard zurück
    document.getElementById('cfgType').value = 'simulated';
    toggleApiConfig();
    
    document.getElementById('agentModal').style.display = 'flex';
    document.getElementById('cfgRole').value = "Data Analyst";
    document.getElementById('cfgSystemPrompt').value = ""; // <-- NEU: Feld leeren
}

// Schließt das Modal 
function closeAgentModal() { 
    const modal = document.getElementById('agentModal');
    if(modal) modal.style.display = 'none'; 
}

// Schaltet die Ansicht der API-Eingabefelder um
function toggleApiConfig() { 
    const type = document.getElementById('cfgType').value;
    const geminiGroup = document.getElementById('apiConfigGemini');
    const customGroup = document.getElementById('apiConfigCustom');
    
    if (type === 'gemini') {
        if(geminiGroup) geminiGroup.style.display = 'block';
        if(customGroup) customGroup.style.display = 'none';
    } else if (type === 'api') {
        if(geminiGroup) geminiGroup.style.display = 'none';
        if(customGroup) customGroup.style.display = 'block';
    } else { // simulated
        if(geminiGroup) geminiGroup.style.display = 'none';
        if(customGroup) customGroup.style.display = 'none';
    }
}

// Speichert den Agenten samt eingetippten API-Keys
function submitNewAgent() {
    const name = document.getElementById('cfgName').value.trim(); 
    const color = document.getElementById('cfgColor').value;
    const type = document.getElementById('cfgType').value;
    const teamId = document.getElementById('cfgAgentTeam').value;
    
    const role = document.getElementById('cfgRole') ? document.getElementById('cfgRole').value.trim() : "Generalist";
    const ego = document.getElementById('cfgEgo') ? document.getElementById('cfgEgo').value : "Workaholic";
    
    let tools = [];
    if (document.getElementById('cfgToolWeb') && document.getElementById('cfgToolWeb').checked) tools.push('can_web_search');
    if (document.getElementById('cfgToolRag') && document.getElementById('cfgToolRag').checked) tools.push('can_read_rag');

    if(!name) return alert("Bitte einen Namen vergeben.");
    if(agents.find(a => a.name.toLowerCase() === name.toLowerCase())) return alert("Name existiert bereits!");

    // LLM Zuweisung basierend auf UI Eingabe
    let apiConfig = null;
    
    if (type === 'api') {
        const url = document.getElementById('cfgUrl').value.trim(); 
        const model = document.getElementById('cfgModel').value.trim();
        if(!url || !model) return alert("Bitte API URL und Modell-Namen angeben.");
        apiConfig = { provider: 'custom', url: url, model: model };
        
    } else if (type === 'gemini') { 
        const apiKey = document.getElementById('cfgGeminiKey').value.trim();
        if(!apiKey) return alert("Bitte gib deinen Gemini API Key ein.");
        apiConfig = { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: apiKey }; 
    }

    agents.push(new Agent(agents.length, name, color, apiConfig, false, teamId, role, ego, tools));
    document.getElementById('active-count').innerText = agents.filter(a => !a.isManager).length;
    closeAgentModal();
}

function feedRAG() {
    ragKnowledgeLevel = Math.min(100, ragKnowledgeLevel + 25);
    document.getElementById('rag-level-ui').innerText = ragKnowledgeLevel;
    logMessage("📚 RAG-Datenbank aktualisiert. Vector-Index erweitert.", "system");
    for(let x=2; x<=6; x++) {
        for(let i=0; i<3; i++) particles.push(new Particle(x*TILE_SIZE + 16, 2*TILE_SIZE, '#ffd700', '✨'));
    }
}

async function summarizeOfficeStatus() {
    const theManager = agents.find(a => a.isManager);
    if (!theManager) return logMessage("Kein Manager im Büro gefunden.", "system");

    theManager.state = 'THINKING'; 
    theManager.speechBubble = "Prüfe Status..."; 
    theManager.bubbleTimer = 200; 
    updateUI();

    const activeTasks = agents.filter(a => !a.isManager).map(a => `- ${a.name} (${a.state}): ${a.task}`).join('\n');
    const prompt = `Du bist der humorvolle KI-Büroleiter einer Pixel-Agentur. Status:\n${activeTasks}\nRAG Level ist ${ragKnowledgeLevel}%. Schreibe 2-3 Sätze zum Büro-Chaos oder der Motivation. Erwähne Hund 'Pixel'.`;

    logMessage("✨ Analysiere Büro-Aktivitäten...", 'system');
    
    try {
        const text = await LLMClient.generateText(prompt, theManager.apiConfig);
        
        logMessage(`✨ ${theManager.name}: ${text}`, 'system');
        theManager.state = 'IDLE'; 
        theManager.speechBubble = "Siehe Log!"; 
        theManager.bubbleTimer = 150; 
        theManager.task = 'Überwacht das Büro'; 
        updateUI();
        
    } catch (e) { 
        logMessage(`Fehler: ${e.message}`, 'system'); 
        theManager.state = 'IDLE'; 
        theManager.speechBubble = "Netzwerk Fehler!"; 
        theManager.bubbleTimer = 100; 
        updateUI();
    }
}

function handleTerminalSubmit() {
    const termInput = document.getElementById('terminal-input');
    const text = termInput.value.trim(); if(!text) return;
    logMessage(text, 'user'); termInput.value = '';

    const match = text.match(/^@([\w-]+)\s+(.*)/);
    if (match) {
        const targetName = match[1].toLowerCase();
        const prompt = match[2];
        
        // 1. Check Teams first
        const targetTeam = teams.find(t => t.name.toLowerCase() === targetName);
        if (targetTeam) {
            let tAgents = agents.filter(a => a.teamId === targetTeam.id);
            if(tAgents.length === 0) return logMessage(`Fehler: Team ist leer!`, 'system');
            logMessage(`[Gruppen-Aufgabe] -> ${prompt}`, 'system', targetTeam.name);
            tAgents.forEach(a => {
                if(a.state !== 'THINKING' && a.state !== 'TYPING') a.startTask(prompt);
            });
            return;
        }

        // 2. Check individual Agent
        const targetAgent = agents.find(a => a.name.toLowerCase() === targetName);
        if(targetAgent) {
            if(targetAgent.state === 'THINKING' || targetAgent.state === 'TYPING') return logMessage(`Fehler: Agent ist beschäftigt!`, 'system');
            logMessage(`[Aufgabe gestartet] -> ${prompt}`, 'system', targetAgent.name); targetAgent.startTask(prompt);
        } else { logMessage(`Fehler: Agent/Team nicht gefunden.`, 'system'); }
    } else if (text.toLowerCase() === 'help') { logMessage("Befehle: @[AgentName/TeamName] [Nachricht], help, clear", 'system'); } 
    else if (text.toLowerCase() === 'clear') { document.getElementById('system-logs').innerHTML = ''; } 
    else {
        let idleAgents = agents.filter(a => !['THINKING', 'TYPING', 'WALKING_TO_DESK'].includes(a.state) && !a.isManager);
        if (idleAgents.length > 0) {
            let a = idleAgents[Math.floor(Math.random() * idleAgents.length)];
            logMessage(`Auto-Assign -> Aufgabe übernommen.`, 'system', a.name); a.startTask(text);
        } else { logMessage("Kein normaler Agent ist momentan frei.", "system"); }
    }
}

function triggerSimulatedTask() {
    let idleAgents = agents.filter(a => !['THINKING', 'TYPING', 'WALKING_TO_DESK'].includes(a.state) && !a.isManager);
    if (idleAgents.length === 0) return logMessage("Alle Agenten sind beschäftigt!", "system");
    idleAgents[Math.floor(Math.random() * idleAgents.length)].startTask("Analysiere Datenpaket #42...");
}

function toggleDayNight() {
    isNight = !isNight;
    if(isNight) { document.body.style.setProperty('--bg-color', '#05070a'); } 
    else { document.body.style.setProperty('--bg-color', '#0d1117'); }
}