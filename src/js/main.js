/**
 * AI AGENT ARCADE ENGINE v16.0
 * Entry Point / Main Controller
 */

// Globale Status-Variablen für die Welt
let teams = [
    { id: 't_exec', name: 'Executive Board', color: '#ffd700' },
    { id: 't_core', name: 'Core Engine', color: '#58a6ff' }
];

let agents = [];
let particles = [];
let lights = []; 
let cityEntities = []; 
let gameTime = 0;
let isNight = false;
let officeDog = null;
let waterBowlLevel = 100;
let ragKnowledgeLevel = 10;
let globalWorldRules = {};
let globalEgos = {}; 

// Initialisiere Canvas
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false; 

// Initialisiere Noise-Overlay
const noiseCanvas = document.createElement('canvas');
noiseCanvas.width = 960; noiseCanvas.height = 640;
const noiseCtx = noiseCanvas.getContext('2d');
for (let i = 0; i < 960; i += 2) {
    for (let j = 0; j < 640; j += 2) {
        if(Math.random() > 0.8) {
            noiseCtx.fillStyle = `rgba(0, 0, 0, ${Math.random() * 0.15})`;
            noiseCtx.fillRect(i, j, 2, 2);
        }
    }
}

// Der Render- und Logik-Loop
function gameLoop() {
    gameTime++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    lights = [];
    
    // Hintergrund-Aktivitäten
    if (Math.random() < 0.015) cityEntities.push(new CityEntity());
    for (let i = cityEntities.length - 1; i >= 0; i--) {
        cityEntities[i].update();
        if (!cityEntities[i].active) cityEntities.splice(i, 1);
    }

    // Wasser-Management
    if (waterBowlLevel < 30) {
        let refillers = agents.filter(a => a.task === 'Füllt Wasser auf');
        if (refillers.length === 0) {
            let idleAgents = agents.filter(a => ['IDLE', 'CHILLING', 'PATROLLING'].includes(a.state) && !a.isManager);
            if (idleAgents.length > 0) {
                let a = idleAgents[Math.floor(Math.random() * idleAgents.length)];
                a.task = 'Füllt Wasser auf'; a.state = 'WALKING_TO_REFILL';
                a.setTarget(DOG_STATION.x * TILE_SIZE, DOG_STATION.y * TILE_SIZE);
                a.speechBubble = "Oh, Pixel hat Durst!"; a.bubbleTimer = 100; updateUI();
            }
        }
    }

    // Update Entitäten
    if (officeDog) officeDog.update();
    agents.forEach(agent => agent.update());
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update(); if (particles[i].life <= 0) particles.splice(i, 1);
    }
    
    // 1. Draw Flat Floor
    for (let y = 0; y < MAP_ROWS; y++) {
        for (let x = 0; x < MAP_COLS; x++) {
            const px = x * TILE_SIZE; const py = y * TILE_SIZE;
            const tile = map[y][x];

            if (y < 16) {
                let colorMod = (x*y*7) % 3;
                let fColor = colorMod === 0 ? colors.floorBase : (colorMod === 1 ? colors.floorHighlight : '#21140e');
                ctx.fillStyle = fColor; ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                ctx.fillStyle = colors.floorGrout;
                ctx.fillRect(px, py + 8, TILE_SIZE, 1); ctx.fillRect(px, py + 24, TILE_SIZE, 1);
                if(y % 2 === 0) ctx.fillRect(px + 16, py, 1, TILE_SIZE); 
                
                ctx.fillStyle = 'rgba(0,0,0,0.15)';
                for(let g=0; g<5; g++) { ctx.fillRect(px + Math.random()*TILE_SIZE, py, 1, TILE_SIZE); }

                if (tile === 8) { drawAdvancedBox(ctx, px, py, 1, TILE_SIZE, TILE_SIZE, 1, colors.rugInner); } 
                else if (tile === 15) { drawAdvancedBox(ctx, px, py, 1, TILE_SIZE, TILE_SIZE, 1, colors.deskRug); }
                else if (tile === 19) { 
                    drawAdvancedBox(ctx, px, py, 1, TILE_SIZE, TILE_SIZE, 1, colors.gymMat); 
                    ctx.fillStyle = colors.gymMatHighlight; ctx.fillRect(px+4, py+4, TILE_SIZE-8, TILE_SIZE-8);
                }
                else if (tile === 24) {
                    drawAdvancedBox(ctx, px, py, 1, TILE_SIZE, TILE_SIZE, 1, colors.libRug);
                    drawAdvancedBox(ctx, px+2, py+2, 2, TILE_SIZE-4, TILE_SIZE-4, 1, colors.libRugInner);
                }
            } else {
                ctx.fillStyle = '#0a0a0a'; ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE); 
            }
        }
    }

    // 2. Shadows & Reflections
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    for (let y = 0; y < MAP_ROWS; y++) {
        for (let x = 0; x < MAP_COLS; x++) {
            const tile = map[y][x]; const px = x * TILE_SIZE; const py = y * TILE_SIZE;
            const tileO = mapOverlays[y][x];
            
            if (tile === 1 || tile === 13 || tile === 18 || tile === 25 || tile === 26 || tile === 27) ctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 8); 
            if (tileO === 3 || tile === 9) ctx.fillRect(px - 4, py + 8, TILE_SIZE + 8, TILE_SIZE); 
            if (tile === 5) ctx.fillRect(px - 2, py + 12, TILE_SIZE + 4, 20); 
            if (tile === 6) ctx.fillRect(px, py + 12, TILE_SIZE, 16); 
            if (tile === 7) ctx.fillRect(px + 2, py + 26, 28, 8); 
            if (tile === 4) { ctx.beginPath(); ctx.ellipse(px + 16, py + 26, 12, 6, 0, 0, Math.PI*2); ctx.fill(); }
            if (tile === 16) ctx.fillRect(px, py + 10, TILE_SIZE + 2, 20); 
            if (tile === 17) ctx.fillRect(px, py + 12, TILE_SIZE, 12); 
            if (tile === 20) ctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 4); 

            if (y < 16 && (tileO > 0 && tileO !== 8 && tileO !== 15 && tileO !== 19 && tileO !== 24)) {
                drawTileVoxelWrapper(ctx, x, y, tileO, true);
            }
        }
    }
    agents.forEach(a => { 
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(a.x + 16, a.y + 28, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); 
        a.drawVoxel(ctx, true); 
    });
    if(officeDog) officeDog.drawVoxel(ctx, true);

    // 3. Build Z-Buffer Render Queue
    let renderQueue = [];
    for (let y = 0; y < MAP_ROWS; y++) {
        for (let x = 0; x < MAP_COLS; x++) {
            if (mapOverlays[y][x] > 0 && mapOverlays[y][x] !== 8 && mapOverlays[y][x] !== 15 && mapOverlays[y][x] !== 19 && mapOverlays[y][x] !== 24) {
                renderQueue.push({ type: 'tile', id: mapOverlays[y][x], x: x, y: y, depth: y * TILE_SIZE + TILE_SIZE });
            }
        }
    }
    if (officeDog) renderQueue.push({ type: 'dog', obj: officeDog, depth: officeDog.y + 20 });
    agents.forEach(a => renderQueue.push({ type: 'agent', obj: a, depth: a.y + 28 })); 
    cityEntities.forEach(ce => renderQueue.push({ type: 'cityEntity', obj: ce, depth: ce.y + 28 }));
    particles.forEach(p => renderQueue.push({ type: 'particle', obj: p, depth: p.y + TILE_SIZE }));

    renderQueue.sort((a, b) => a.depth - b.depth);

    // 4. Render Queue (Solid Objects)
    renderQueue.forEach(item => {
        if (item.type === 'tile') drawTileVoxelWrapper(ctx, item.x, item.y, item.id);
        else if (item.type === 'agent' || item.type === 'dog' || item.type === 'cityEntity') item.obj.drawVoxel(ctx);
        else if (item.type === 'particle') item.obj.draw(ctx);
    });

    // 5. Post Processing & Shaders
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(noiseCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    let vignette = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 100, canvas.width/2, canvas.height/2, 600);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0,0,canvas.width,canvas.height);

    if (isNight) {
        ctx.fillStyle = 'rgba(5, 10, 25, 0.7)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = 'rgba(255, 150, 50, 0.05)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.globalCompositeOperation = 'color-dodge';
    lights.forEach(light => {
        let grad = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.radius);
        grad.addColorStop(0, light.color); grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad; ctx.fillRect(light.x - light.radius, light.y - light.radius, light.radius * 2, light.radius * 2);
    });
    ctx.globalCompositeOperation = 'source-over';

    requestAnimationFrame(gameLoop);
}

// Initialisierung bei Programmstart
window.onload = async function() {
    // 1. Lade die JSON-Konfigurationen (Phase 1)
    try {
        const rulesResponse = await fetch('src/js/config/worldRules.json');
        globalWorldRules = await rulesResponse.json();
        
        const egosResponse = await fetch('src/js/config/egos.json');
        globalEgos = await egosResponse.json();
        
        logMessage("Weltenregelwerk und Egos erfolgreich geladen.", "system");
    } catch (error) {
        logMessage("Fehler beim Laden der Konfigurationen: " + error.message, "system");
    }

    // 2. UI Event-Listener (Terminal Dropdown)
    const termInput = document.getElementById('terminal-input');
    const dropdown = document.getElementById('mentionDropdown');

    termInput.addEventListener('input', function() {
        const match = termInput.value.match(/@([\w-]*)$/); 
        if (match) {
            const query = match[1].toLowerCase();
            const matchAgents = agents.filter(a => a.name.toLowerCase().includes(query)).map(a => ({name: a.name, color: a.color, isTeam: false, isManager: a.isManager}));
            const matchTeams = teams.filter(t => t.name.toLowerCase().includes(query)).map(t => ({name: t.name, color: t.color, isTeam: true}));
            const matches = [...matchTeams, ...matchAgents];

            if (matches.length > 0) {
                dropdown.innerHTML = '';
                matches.forEach(item => {
                    const div = document.createElement('div'); div.className = 'mention-item';
                    let icon = item.isTeam ? '👥 ' : (item.isManager ? '👑 ' : '');
                    div.innerHTML = `<span style="color:${item.color}">${icon}@${item.name}</span>`;
                    div.onclick = function() {
                        termInput.value = termInput.value.replace(/@[\w-]*$/, `@${item.name} `);
                        dropdown.style.display = 'none'; termInput.focus();
                    };
                    dropdown.appendChild(div);
                });
                dropdown.style.display = 'flex';
            } else { dropdown.style.display = 'none'; }
        } else { dropdown.style.display = 'none'; }
    });
    
    document.addEventListener('click', (e) => { if(e.target !== termInput && e.target !== dropdown) dropdown.style.display = 'none'; });
    termInput.addEventListener('keypress', function (e) { if (e.key === 'Enter') { dropdown.style.display = 'none'; handleTerminalSubmit(); }});

    // 3. Base System Setup
    document.getElementById('rag-level-ui').innerText = ragKnowledgeLevel;
    officeDog = new Dog();
    
    // Create Manager
    const boss = new Agent(0, 'Manager_Bot', '#ffd700', null, true);
    agents.push(boss);

    // Create Initial Worker in Core Team (Jetzt mit Ego "Workaholic" als Beispiel)
    agents.push(new Agent(1, "Demo_Agent", "#58a6ff", null, false, 't_core', "Generalist", "Workaholic", []));
    document.getElementById('active-count').innerText = 1;
    
    updateUI();
    gameLoop();
};