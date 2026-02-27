// ============================================================================
// AGENT ENTITY (Gehirn, Bewegung & Rendering)
// ============================================================================

class Agent {
    constructor(id, name, color, apiConfig = null, isManager = false, teamId = 't_core', role = "Generalist", ego = "Normal", tools = [], systemPrompt = "") {
        this.id = id; 
        this.name = name; 
        this.color = color;
        this.x = 12 * TILE_SIZE; 
        this.y = 10 * TILE_SIZE;
        this.path = []; 
        this.isManager = isManager;
        this.teamId = isManager ? 't_exec' : teamId; 
        
        this.role = role; 
        this.ego = ego;   
        this.tools = tools; 
        this.systemPrompt = systemPrompt; // <-- NEU gespeichert
        
        // NEU: Kurzzeitgedächtnis des Agenten
        this.memory = []; 
        
        if (this.isManager) this.desk = {x: 20, y: 4}; 
        else {
            const currentWorkers = agents.filter(a => !a.isManager).length;
            this.desk = workstations[currentWorkers % workstations.length];
        }
        this.setTarget(this.desk.x * TILE_SIZE, this.desk.y * TILE_SIZE);
        this.state = 'WALKING_TO_DESK'; 
        this.task = 'Geht zum Platz';
        this.speechBubble = ""; 
        this.bubbleTimer = 0; 
        this.frame = 0; 
        this.idleFrames = 0;
        this.progress = 0; 
        this.health = "OK"; 
        this.confidence = 100; 
        this.tokens = 0;
        
        this.customMetrics = { 
            "Type": this.isManager ? "BOSS" : (apiConfig ? "API" : "SIM"), 
            "Ego": this.ego,
            "Tokens": this.tokens 
        }; 
        this.apiConfig = apiConfig;
        
        updateUI(); 
        logMessage(`hat das Büro betreten.`, 'agent', this.name);
    }

    // NEU: Methode zum Aktualisieren der Agenten-Daten nach dem Bearbeiten
    updateConfig(data) {
        this.name = data.name;
        this.color = data.color;
        this.teamId = data.teamId;
        this.role = data.role;
        this.ego = data.ego;
        this.tools = data.tools;
        this.apiConfig = data.apiConfig;
        this.systemPrompt = data.systemPrompt;
        
        this.customMetrics["Ego"] = this.ego;
        this.customMetrics["Type"] = this.isManager ? "BOSS" : (this.apiConfig ? "API" : "SIM");
    }
    
    setTarget(tx, ty) { 
        let startX = Math.round(this.x / TILE_SIZE); let startY = Math.round(this.y / TILE_SIZE);
        this.x = startX * TILE_SIZE; this.y = startY * TILE_SIZE;
        let endX = Math.round(tx / TILE_SIZE); let endY = Math.round(ty / TILE_SIZE);
        this.path = findPath(startX, startY, endX, endY);
    }

    async startTask(prompt) {
        this.pendingTaskPrompt = prompt;
        if (this.x !== this.desk.x * TILE_SIZE || this.y !== this.desk.y * TILE_SIZE) {
            this.task = "Rückkehr zum Platz"; this.state = 'WALKING_TO_DESK';
            this.setTarget(this.desk.x * TILE_SIZE, this.desk.y * TILE_SIZE);
            this.speechBubble = "Bin auf dem Weg!"; this.bubbleTimer = 80; updateUI();
        } else { this.executeTask(prompt); }
    }

    async executeTask(prompt) {
        this.task = prompt; 
        this.state = 'THINKING'; 
        this.speechBubble = "Analysiere...";
        this.bubbleTimer = 100; 
        this.progress = 0; 
        this.tokens = 0; 
        this.customMetrics["Tokens"] = this.tokens; 
        this.confidence = Math.floor(Math.random() * 20) + 80; 
        this.health = "SYNC"; 
        updateUI();

        if (this.apiConfig) {
            try {
                await new Promise(r => setTimeout(r, 800)); 
                if(this.state !== 'THINKING') return; 
                
                this.state = 'TYPING'; 
                this.speechBubble = "Generiere..."; 
                updateUI();
                
                let egoConfig = typeof globalEgos !== 'undefined' ? globalEgos[this.ego] : null;
                let speedMod = egoConfig ? egoConfig.speed_modifier : 1.0;
                
                let loadInterval = setInterval(() => { 
                    if (this.progress < 90) { 
                        this.progress += (5 * speedMod); 
                        updateUI(); 
                    } 
                }, 200);

                const egoPromptInjection = egoConfig ? egoConfig.prompt_injection : "";
                
                // NEU: Gedächtnis in den Prompt integrieren
                let memoryContext = "";
                if (this.memory.length > 0) {
                    memoryContext = "\nBisheriger Verlauf:\n" + this.memory.map(m => `Aufgabe: ${m.q}\nDeine Antwort: ${m.a}`).join("\n");
                }
                
                let systemPromptContext = this.systemPrompt ? `\nVerantwortungsbereich (System Prompt):\n${this.systemPrompt}` : "";
                let toolContext = "\nVerfügbare Berechtigungen/Tools: Keine";
                if (this.tools && this.tools.length > 0) {
                    toolContext = "\nVerfügbare Berechtigungen/Tools:\n- " + this.tools.join("\n- ");
                    toolContext += "\n(Nutze diese Tools, falls es für die Erfüllung der Aufgabe nötig ist.)";
                }

                const masterPrompt = `Rolle: ${this.role}${systemPromptContext}\nPersönlichkeit: ${this.ego} (${egoPromptInjection})${toolContext}${memoryContext}\nAktuelle Aufgabe: ${prompt}`;
                
                const text = await LLMClient.generateText(masterPrompt, this.apiConfig);
                
                clearInterval(loadInterval);

                // NEU: Aufgabe und Antwort im Gedächtnis speichern (max. 3 Elemente um Tokens zu sparen)
                this.memory.push({ q: prompt, a: text });
                if (this.memory.length > 3) this.memory.shift(); 

                this.tokens = text.split(' ').length; 
                this.customMetrics["Tokens"] = this.tokens;
                this.progress = 100; 
                this.state = 'IDLE'; 
                this.task = 'Wartet auf Befehle';
                this.speechBubble = "Fertig!"; 
                this.bubbleTimer = 100; 
                this.health = "OK"; 
                this.idleFrames = 0;
                
                logMessage(`${text}`, 'agent', this.name); 
                updateUI();
                
            } catch (error) {
                this.progress = 0; this.health = "ERR"; this.state = 'IDLE'; this.idleFrames = 0;
                this.speechBubble = "Fehler!"; this.bubbleTimer = 100;
                logMessage(`API Verbindung fehlgeschlagen: ${error.message}`, 'system', this.name); updateUI();
            }
        } else {
            setTimeout(() => { if(this.state === 'THINKING') { this.state = 'TYPING'; this.speechBubble = "Arbeitet..."; this.bubbleTimer = 200; } }, 1000);
        }
    }

    update() {
        this.frame++; 
        
        // Lade Ego-Eigenschaften
        let egoConfig = typeof globalEgos !== 'undefined' && globalEgos[this.ego] ? globalEgos[this.ego] : null;
        let speedMod = egoConfig ? egoConfig.speed_modifier : 1.0;
        let breakProb = egoConfig ? egoConfig.break_probability : 0.5;
        
        const speed = 2 * speedMod; 
        let moving = false;
        
        // Pfadfindung & Bewegung
        if (this.path && this.path.length > 0) {
            let nextPoint = this.path[0]; let dx = nextPoint.x - this.x; let dy = nextPoint.y - this.y;
            if (Math.abs(dx) > 0) { this.x += Math.sign(dx) * speed; if (Math.abs(this.x - nextPoint.x) < speed) this.x = nextPoint.x; moving = true; } 
            else if (Math.abs(dy) > 0) { this.y += Math.sign(dy) * speed; if (Math.abs(this.y - nextPoint.y) < speed) this.y = nextPoint.y; moving = true; }
            if (this.x === nextPoint.x && this.y === nextPoint.y) { this.path.shift(); if(this.path.length > 0) moving = true; }
        }

        if (!moving) {
            if (this.state === 'WALKING_TO_DESK') {
                if(this.pendingTaskPrompt) { this.executeTask(this.pendingTaskPrompt); this.pendingTaskPrompt = null; } 
                else { this.state = 'IDLE'; this.task = this.isManager ? 'Überwacht das Büro' : 'Bereit für Aufgaben'; this.idleFrames = 0; updateUI(); }
            } else if (this.state === 'WALKING_TO_CHILL') {
                this.state = 'CHILLING'; this.task = 'Entspannt sich';
                let spot = chillSpots.find(s => s.x * TILE_SIZE === this.x && s.y * TILE_SIZE === this.y);
                if(spot) {
                    if(spot.type === 'arcade') this.speechBubble = "🎮 Highscore!";
                    else if(spot.type === 'coffee') this.speechBubble = "☕ Pause...";
                    else if(spot.type === 'couch') this.speechBubble = "Zzz...";
                    else if(spot.type === 'vending') this.speechBubble = "🍫 Snack!";
                }
                this.bubbleTimer = 150; updateUI();
            } else if (this.state === 'WALKING_TO_GYM') {
                this.state = 'WORKING_OUT'; this.task = 'Trainiert (Pumpt Eisen/Läuft)';
                this.speechBubble = "💦 No Pain No Gain!"; this.bubbleTimer = 250; updateUI();
            } else if (this.state === 'WALKING_TO_LIBRARY') {
                this.state = 'READING'; this.task = 'Denkt nach / RAG';
                this.speechBubble = "💡 Interessant..."; this.bubbleTimer = 200; updateUI();
            } else if (this.state === 'WALKING_TO_PATROL') {
                this.state = 'PATROLLING'; this.task = 'Patrouilliert';
                this.speechBubble = "Alles klar hier?"; this.bubbleTimer = 100; updateUI();
            } else if (this.state === 'WALKING_TO_REFILL') {
                this.state = 'REFILLING_WATER'; this.task = 'Füllt Wasser auf';
                this.speechBubble = "Hier, frisches Wasser!"; this.bubbleTimer = 80; updateUI();
            }
        }

        if (this.bubbleTimer > 0) { this.bubbleTimer--; if (this.bubbleTimer <= 0) this.speechBubble = ""; }

        if (this.state === 'REFILLING_WATER') {
            if (this.frame % 10 === 0) particles.push(new Particle(this.x + 16, this.y, '#48cae4', '💧'));
            if (this.bubbleTimer <= 0) { waterBowlLevel = 100; this.state = 'IDLE'; updateUI(); }
        }

        // Hund füttern
        if (officeDog && officeDog.state === 'BEGGING' && officeDog.targetAgentId === this.id && ['IDLE', 'CHILLING', 'PATROLLING', 'READING'].includes(this.state)) {
            if (Math.abs(this.x - officeDog.x) <= TILE_SIZE*1.5 && Math.abs(this.y - officeDog.y) <= TILE_SIZE*1.5) {
                this.state = 'FEEDING_DOG'; this.task = 'Füttert den Hund';
                this.speechBubble = "Guter Hund! 🍖"; this.bubbleTimer = 80; updateUI();
            }
        }
        if (this.state === 'FEEDING_DOG') { if(this.bubbleTimer <= 0) this.state = 'IDLE'; }

        // Idle Logik & Ego-gesteuerte Pausen
        if (this.state === 'IDLE' || this.state === 'CHILLING' || this.state === 'PATROLLING' || this.state === 'WORKING_OUT' || this.state === 'READING') {
            this.idleFrames++;
            
            // Rückkehr zum Desk
            if ((this.state === 'CHILLING' || this.state === 'PATROLLING' || this.state === 'WORKING_OUT' || this.state === 'READING') && this.idleFrames > (600 + Math.random() * 400)) {
                this.setTarget(this.desk.x * TILE_SIZE, this.desk.y * TILE_SIZE); this.state = 'WALKING_TO_DESK'; this.task = 'Geht ans Pult';
            }
            
            // Pausen-Entscheidung
            if (this.state === 'IDLE' && this.idleFrames > (300 + Math.random() * 300)) {
                if (this.isManager) {
                    let randomWorker = workstations[Math.floor(Math.random() * workstations.length)];
                    this.setTarget(randomWorker.x * TILE_SIZE, (randomWorker.y + 1) * TILE_SIZE);
                    this.state = 'WALKING_TO_PATROL'; this.task = 'Geht auf Patrouille';
                    this.speechBubble = "Mal nach dem Rechten sehen."; this.bubbleTimer = 80; updateUI();
                } else {
                    // Ego Check: Macht er überhaupt Pause?
                    if (Math.random() > breakProb) {
                        this.idleFrames -= 150; // Verschiebt die nächste Prüfung
                    } else {
                        let r = Math.random();
                        
                        // Ego Spezifische Ziele
                        if (this.ego === 'Slacker' && r < 0.6) {
                            // Slacker liebt die Couch
                            let couchSpots = chillSpots.filter(s => s.type === 'couch');
                            let spot = couchSpots[Math.floor(Math.random() * couchSpots.length)];
                            this.setTarget(spot.x * TILE_SIZE, spot.y * TILE_SIZE); this.state = 'WALKING_TO_CHILL'; this.task = 'Geht auf die Couch'; this.speechBubble = "Viel zu anstrengend hier...";
                        } else if (this.ego === 'Kreatives Chaos' && r < 0.5) {
                            // Kreatives Chaos liebt das Whiteboard/Bibliothek
                            let spot = libSpots[Math.floor(Math.random() * libSpots.length)];
                            this.setTarget(spot.x * TILE_SIZE, spot.y * TILE_SIZE); this.state = 'WALKING_TO_LIBRARY'; this.task = 'Denkt nach'; this.speechBubble = "Ich brauche ein Whiteboard!";
                        } else {
                            // Standard Verteilung
                            if (r < 0.25) {
                                let spot = gymSpots[Math.floor(Math.random() * gymSpots.length)];
                                this.setTarget(spot.x * TILE_SIZE, spot.y * TILE_SIZE); this.state = 'WALKING_TO_GYM'; this.task = 'Geht zum Sport'; this.speechBubble = "Brauche Bewegung!";
                            } else if (r < 0.55 && ragKnowledgeLevel > 5) {
                                let spot = libSpots[Math.floor(Math.random() * libSpots.length)];
                                this.setTarget(spot.x * TILE_SIZE, spot.y * TILE_SIZE); this.state = 'WALKING_TO_LIBRARY'; this.task = 'Geht recherchieren'; this.speechBubble = "Mal ins RAG schauen.";
                            } else {
                                let spot = chillSpots[Math.floor(Math.random() * chillSpots.length)];
                                this.setTarget(spot.x * TILE_SIZE, spot.y * TILE_SIZE); this.state = 'WALKING_TO_CHILL'; this.task = 'Geht in die Pause'; this.speechBubble = "Kurze Pause!";
                            }
                        }
                        this.bubbleTimer = 60; updateUI();
                    }
                }
            }

            // Entspannungs-Partikel
            if (this.state === 'CHILLING' && this.frame % 60 === 0 && Math.random() > 0.4) {
                let spot = chillSpots.find(s => s.x * TILE_SIZE === this.x && s.y * TILE_SIZE === this.y);
                if(spot) {
                    if(spot.type === 'arcade') particles.push(new Particle(this.x + TILE_SIZE/2, this.y, '#ff00aa'));
                    else if(spot.type === 'coffee') particles.push(new Particle(this.x + TILE_SIZE/2, this.y, '#ffffff', '☕'));
                    else particles.push(new Particle(this.x + TILE_SIZE/2, this.y, '#ffffff', 'Z'));
                }
            }
            if (this.state === 'WORKING_OUT' && this.frame % 30 === 0) particles.push(new Particle(this.x + 16, this.y, '#48cae4', '💦'));
            if (this.state === 'READING' && this.frame % 40 === 0) particles.push(new Particle(this.x + 16, this.y, '#ffd700', '💡'));
        }
        
        // Task / Tastenanschlag Simulation
        if (this.state === 'TYPING') {
            // Workaholics tippen rot und aggressiv
            let pColor = this.ego === 'Workaholic' ? '#ff5555' : '#00ffaa';
            if (this.frame % 10 === 0) particles.push(new Particle(this.x + TILE_SIZE/2, this.y, pColor));
            
            if (!this.apiConfig && this.frame % 5 === 0 && this.progress < 100) {
                // Task Geschwindigkeit wird im Demo Modus auch vom Ego beeinflusst
                this.progress += (Math.random() * 2) * speedMod; 
                if(this.progress > 100) this.progress = 100;
                
                this.tokens += Math.floor(Math.random() * 5); 
                this.customMetrics["Tokens"] = this.tokens; 
                updateUI();
            }
            if (!this.apiConfig && this.progress >= 100) {
                this.state = 'IDLE'; 
                this.task = this.isManager ? 'Überwacht das Büro' : 'Wartet auf Befehle'; 
                this.speechBubble = "Fertig!"; this.bubbleTimer = 100; this.health = "OK"; this.idleFrames = 0;
                logMessage(`hat Aufgabe beendet (Simulation).`, 'system', this.name); updateUI();
            }
        }
    }

    drawVoxel(ctx, isReflection = false) {
        const px = this.x; const py = this.y;
        const isWalking = (this.state === 'WALKING' || this.state === 'WALKING_TO_DESK' || this.state === 'WALKING_TO_CHILL' || this.state === 'WALKING_TO_PATROL' || this.state === 'WALKING_TO_REFILL' || this.state === 'WALKING_TO_GYM' || this.state === 'WALKING_TO_LIBRARY');
        
        let zBounce = (isWalking && (this.frame % 20 < 10)) ? 2 : 0;
        let sitOffset = (this.state === 'TYPING' || this.state === 'IDLE' && !isWalking) ? -4 : 0; 
        let isBenchPress = (this.state === 'WORKING_OUT' && this.targetX/TILE_SIZE === 7);
        if (this.state === 'WORKING_OUT' && !isBenchPress) { zBounce = (this.frame % 8 < 4) ? 3 : 0; sitOffset = 0; }

        let baseZ = zBounce + sitOffset;

        if(isReflection) {
            if(!isBenchPress) drawReflection(ctx, px + 8, py + 16, baseZ + 12, 16, 8, 10, this.color);
            return;
        }

        if (isBenchPress) {
            drawAdvancedBox(ctx, px + 8, py + 20, 14, 16, 8, 4, this.color); 
            drawAdvancedBox(ctx, px + 10, py + 22, 14, 12, 10, 8, '#ffcc99'); 
            let lift = (this.frame % 40 < 20) ? 10 : 0;
            drawAdvancedBox(ctx, px + 12, py + 18, 14 + lift, 4, 4, 8, '#ffcc99'); 
            drawAdvancedBox(ctx, px + 16, py + 18, 14 + lift, 4, 4, 8, '#ffcc99'); 
            return; 
        }

        // Draw Team Aura/Ring on floor
        let myTeam = teams.find(t => t.id === this.teamId);
        if(myTeam && !isWalking && sitOffset === 0) {
            ctx.strokeStyle = myTeam.color; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.ellipse(px + 16, py + 26, 12, 4, 0, 0, Math.PI * 2); ctx.stroke();
            // Glow effect for aura
            ctx.fillStyle = myTeam.color; ctx.globalAlpha = 0.1;
            ctx.fill(); ctx.globalAlpha = 1.0;
        }

        if (isWalking || sitOffset === 0) {
             const swing = (this.frame % 20 < 10);
             drawAdvancedBox(ctx, px + 10, py + 22, baseZ + (swing?0:2), 4, 7, 2, '#111'); 
             drawAdvancedBox(ctx, px + 18, py + 22, baseZ + (swing?2:0), 4, 7, 2, '#111'); 
             drawAdvancedBox(ctx, px + 10, py + 22, baseZ + 2 + (swing?0:2), 4, 4, 8, '#1e2430'); 
             drawAdvancedBox(ctx, px + 18, py + 22, baseZ + 2 + (swing?2:0), 4, 4, 8, '#1e2430'); 
        } else {
             drawAdvancedBox(ctx, px + 8, py + 22, baseZ + 2, 16, 8, 4, '#1e2430'); 
        }

        drawAdvancedBox(ctx, px + 8, py + 16, baseZ + 10, 16, 8, 2, '#0a0a0a'); 
        drawAdvancedBox(ctx, px + 14, py + 15, baseZ + 10, 4, 1, 2, '#d4af37'); 
        drawAdvancedBox(ctx, px + 8, py + 16, baseZ + 12, 16, 8, 10, this.color); 
        drawAdvancedBox(ctx, px + 12, py + 15, baseZ + 20, 8, 1, 2, '#fff'); 
        if (this.isManager) drawAdvancedBox(ctx, px + 14, py + 15, baseZ + 14, 4, 1, 6, '#e02424'); 
        else drawAdvancedBox(ctx, px + 15, py + 15, baseZ + 14, 2, 1, 6, '#222'); 

        if(this.state === 'TYPING' || this.state === 'REFILLING_WATER' || this.state === 'FEEDING_DOG') {
            const typeBounce = (this.frame % 10 < 5) ? 1 : 0;
            drawAdvancedBox(ctx, px + 4, py + 18, baseZ + 12 + typeBounce, 4, 8, 4, '#ffcc99');
            drawAdvancedBox(ctx, px + 24, py + 18, baseZ + 12 - typeBounce, 4, 8, 4, '#ffcc99');
        } else if (this.state === 'READING') {
            drawAdvancedBox(ctx, px + 4, py + 18, baseZ + 14, 4, 8, 4, '#ffcc99');
            drawAdvancedBox(ctx, px + 24, py + 18, baseZ + 14, 4, 8, 4, '#ffcc99');
            drawAdvancedBox(ctx, px + 8, py + 22, baseZ + 12, 14, 4, 4, '#c98a34'); 
            drawAdvancedBox(ctx, px + 10, py + 21, baseZ + 12, 10, 2, 5, '#fff'); 
        } else if (this.state === 'WORKING_OUT') {
            let armBounce = (this.frame % 16 < 8) ? 4 : 0;
            drawAdvancedBox(ctx, px + 4, py + 18, baseZ + 10 + armBounce, 4, 6, 10, this.color);
            drawAdvancedBox(ctx, px + 24, py + 18, baseZ + 10 + armBounce, 4, 6, 10, this.color);
        } else {
            drawAdvancedBox(ctx, px + 4, py + 18, baseZ + 10, 4, 6, 10, this.color);
            drawAdvancedBox(ctx, px + 24, py + 18, baseZ + 10, 4, 6, 10, this.color);
        }

        drawAdvancedBox(ctx, px + 10, py + 10, baseZ + 22, 12, 10, 10, '#ffcc99');
        let eyeY = py - baseZ - 8;
        ctx.fillStyle = '#111'; ctx.fillRect(px + 12, eyeY, 2, 2); ctx.fillRect(px + 18, eyeY, 2, 2);
        if (this.isManager) { ctx.fillStyle = '#111'; ctx.fillRect(px + 10, eyeY - 1, 12, 1); }

        drawAdvancedBox(ctx, px + 9, py + 9, baseZ + 32, 14, 12, 3, '#3e2723'); 
        drawAdvancedBox(ctx, px + 9, py + 9, baseZ + 26, 2, 8, 6, '#3e2723'); 
        drawAdvancedBox(ctx, px + 21, py + 9, baseZ + 26, 2, 8, 6, '#3e2723'); 

        if (this.speechBubble !== "") {
            let bubbleY = py - baseZ - 45; ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(px - 10, bubbleY, 80, 25, 5); else ctx.fillRect(px - 10, bubbleY, 80, 25); ctx.fill();
            ctx.beginPath(); ctx.moveTo(px + 16, bubbleY + 25); ctx.lineTo(px + 20, bubbleY + 30); ctx.lineTo(px + 24, bubbleY + 25); ctx.fill();
            ctx.fillStyle = '#000'; ctx.font = 'bold 10px Arial'; ctx.fillText(this.speechBubble.substring(0, 12) + (this.speechBubble.length > 12 ? '...' : ''), px - 5, bubbleY + 16);
        }
    }
}