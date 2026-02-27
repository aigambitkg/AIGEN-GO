// ============================================================================
// CORE ENGINE (Rendering & Pathfinding)
// ============================================================================

function adjustColor(color, amount) {
    let hex = color.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    let num = parseInt(hex, 16);
    let r = Math.min(255, Math.max(0, (num >> 16) + amount));
    let g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amount));
    let b = Math.min(255, Math.max(0, (num & 0x0000FF) + amount));
    return '#' + (b | (g << 8) | (r << 16)).toString(16).padStart(6, '0');
}

function drawBox(ctx, x, y, z, w, d, h, colorBase) {
    let topColor = adjustColor(colorBase, 15); 
    let frontColor = colorBase;                
    let py = y - z; 
    if (h > 0) {
        ctx.fillStyle = frontColor; ctx.fillRect(x, py + d - h, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x, py + d - 1, w, 1); ctx.fillRect(x + w - 1, py + d - h, 1, h); 
        ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x, py + d - h, 1, h); 
    }
    if (d > 0 && w > 0) {
        ctx.fillStyle = topColor; ctx.fillRect(x, py - h, w, d);
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x, py - h, w, 1); ctx.fillRect(x, py - h, 1, d); 
        if (h > 0) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x, py - h + d - 1, w, 1); }
    }
}

function drawAdvancedBox(ctx, x, y, z, w, d, h, colorBase, material = 'matte') {
    let topColor = adjustColor(colorBase, 15); 
    let frontColor = colorBase;                
    let py = y - z; 
    if (h > 0) {
        if (material === 'metal') {
            let grad = ctx.createLinearGradient(x, py+d-h, x, py+d);
            grad.addColorStop(0, adjustColor(colorBase, 30)); grad.addColorStop(0.5, colorBase); grad.addColorStop(1, adjustColor(colorBase, -30));
            ctx.fillStyle = grad;
        } else if (material === 'glass') {
            ctx.fillStyle = colorBase; ctx.globalAlpha = 0.6;
        } else {
            ctx.fillStyle = frontColor;
        }
        ctx.fillRect(x, py + d - h, w, h);
        ctx.globalAlpha = 1.0;
        if (material === 'glass') {
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.beginPath(); ctx.moveTo(x+w-4, py+d-h); ctx.lineTo(x+w, py+d-h); ctx.lineTo(x, py+d); ctx.lineTo(x-4, py+d); ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, py + d - 1, w, 1); ctx.fillRect(x + w - 1, py + d - h, 1, h); 
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x, py + d - h, 1, h); 
    }
    if (d > 0 && w > 0) {
        ctx.fillStyle = topColor; ctx.fillRect(x, py - h, w, d);
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x, py - h, w, 1); ctx.fillRect(x, py - h, 1, d); 
        if (h > 0) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, py - h + d - 1, w, 1); }
    }
}

function drawReflection(ctx, x, y, z, w, d, h, colorBase) {
    if(z > 0 || h === 0) return; 
    let py = y + d; 
    let grad = ctx.createLinearGradient(x, py, x, py + h);
    grad.addColorStop(0, 'rgba(0,0,0,0.4)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, py, w, h);
}

function findPath(startX, startY, endX, endY) {
    let openList = []; let closedList = new Set();
    let startNode = {x: startX, y: startY, g: 0, h: 0, f: 0, parent: null};
    openList.push(startNode);
    const dirs = [{x:0,y:-1}, {x:1,y:0}, {x:0,y:1}, {x:-1,y:0}]; 
    let loops = 0;

    while(openList.length > 0 && loops < 2000) {
        loops++; let lowestIdx = 0;
        for(let i=1; i<openList.length; i++) { if(openList[i].f < openList[lowestIdx].f) lowestIdx = i; }
        let currentNode = openList[lowestIdx];

        if(currentNode.x === endX && currentNode.y === endY) {
            let path = []; let curr = currentNode;
            while(curr.parent) { path.push({x: curr.x * TILE_SIZE, y: curr.y * TILE_SIZE}); curr = curr.parent; }
            return path.reverse(); 
        }

        openList.splice(lowestIdx, 1); closedList.add(currentNode.x + "," + currentNode.y);

        for(let d of dirs) {
            let nx = currentNode.x + d.x; let ny = currentNode.y + d.y;
            if(nx > 0 && nx < MAP_COLS-1 && ny > 0 && ny <= 15) {
                if(closedList.has(nx + "," + ny)) continue;
                let tile = mapOverlays[ny][nx]; let baseTile = map[ny][nx];
                let isTarget = (nx === endX && ny === endY);
                if(tile === 0 || tile === 8 || tile === 15 || tile === 19 || tile === 24 || tile === 13 || tile === 14 || isTarget || baseTile === 15 || baseTile === 19 || baseTile === 24) {
                    let gScore = currentNode.g + 1;
                    let existingNode = openList.find(o => o.x === nx && o.y === ny);
                    if(!existingNode) {
                        let hScore = Math.abs(nx - endX) + Math.abs(ny - endY);
                        openList.push({x: nx, y: ny, g: gScore, h: hScore, f: gScore + hScore, parent: currentNode});
                    } else if(gScore < existingNode.g) {
                        existingNode.parent = currentNode; existingNode.g = gScore; existingNode.f = existingNode.g + existingNode.h;
                    }
                }
            }
        }
    }
    return []; 
}

function drawTileVoxelWrapper(ctx, x, y, id, isReflection=false) {
    // Diese Funktion greift auf TILE_SIZE, colors, mapOverlays und agents zu
    // (Inhalt bleibt identisch zur bisherigen Funktion in main.js)
    const px = x * TILE_SIZE; const py = y * TILE_SIZE;
    
    if(isReflection) {
        if(id === 3) drawReflection(ctx, px, py, 14, TILE_SIZE, TILE_SIZE, 3, colors.deskTop);
        if(id === 5) drawReflection(ctx, px, py+4, 0, TILE_SIZE, 24, 6, colors.couchBase);
        if(id === 6) drawReflection(ctx, px, py+8, 0, TILE_SIZE, 16, 10, colors.coffeeTable);
        if(id === 7) drawReflection(ctx, px+4, py+2, 0, 24, 24, 14, colors.arcadeBody);
        if(id === 9) drawReflection(ctx, px-4, py-4, 14, TILE_SIZE+8, TILE_SIZE+8, 5, '#542610');
        if(id === 25) drawReflection(ctx, px, py, 0, TILE_SIZE, 24, 64, colors.serverRack);
        if(id === 26) drawReflection(ctx, px+4, py, 0, 24, 24, 56, colors.vendingBody);
        if(id === 27) drawReflection(ctx, px+2, py+16, 0, 28, 4, 32, '#ddd');
        return;
    }

    if (id === 1) { 
        let wallGrad = ctx.createLinearGradient(px, py, px, py + TILE_SIZE);
        wallGrad.addColorStop(0, colors.wallBase); wallGrad.addColorStop(1, '#0e1522');
        drawAdvancedBox(ctx, px, py, 0, TILE_SIZE, 16, 48, colors.wallBase);
        drawAdvancedBox(ctx, px, py+14, 20, TILE_SIZE, 2, 2, colors.wallTrim, 'metal'); 
        drawAdvancedBox(ctx, px, py+16, 0, TILE_SIZE, 2, 8, '#111'); 
    }
    else if (id === 20) { 
        drawAdvancedBox(ctx, px, py, 0, TILE_SIZE, 8, 12, colors.wallBase); 
        drawAdvancedBox(ctx, px, py+4, 12, TILE_SIZE, 2, 48, 'rgba(100, 180, 255, 0.4)', 'glass');
    }
    else if (id === 21) { 
        drawAdvancedBox(ctx, px, py, 0, TILE_SIZE, TILE_SIZE, 4, colors.sidewalk);
        ctx.fillStyle = '#666'; ctx.fillRect(px + TILE_SIZE - 1, py, 1, TILE_SIZE); 
    }
    else if (id === 22 || id === 23) { 
        drawAdvancedBox(ctx, px, py, 0, TILE_SIZE, TILE_SIZE, 0, colors.road); 
        if (id === 22 && x % 3 !== 0) { drawAdvancedBox(ctx, px + 8, py + 28, 0, 16, 4, 1, colors.roadLine); }
    }
    else if (id === 25) { 
        drawAdvancedBox(ctx, px, py, 0, TILE_SIZE, 24, 64, colors.serverRack, 'metal');
        drawAdvancedBox(ctx, px+2, py+2, 2, TILE_SIZE-4, 20, 60, '#111'); 
        for(let i=0; i<5; i++) {
            drawAdvancedBox(ctx, px+4, py+4, 10 + i*10, 24, 16, 8, '#222', 'metal');
            if(Math.random() > 0.5) {
                ctx.fillStyle = ['#0f0', '#00f', '#f00'][Math.floor(Math.random()*3)];
                ctx.fillRect(px+6 + Math.random()*16, py - (10 + i*10) + 12, 2, 2);
            }
        }
        if(Math.random()>0.8) lights.push({x: px+16, y: py-30, color: 'rgba(0, 150, 255, 0.3)', radius: 40});
    }
    else if (id === 26) { 
        drawAdvancedBox(ctx, px+4, py, 0, 24, 24, 56, colors.vendingBody, 'metal');
        drawAdvancedBox(ctx, px+6, py+2, 10, 20, 2, 36, colors.vendingGlass, 'glass'); 
        for(let i=0; i<3; i++) {
            for(let j=0; j<4; j++) {
                drawAdvancedBox(ctx, px+8+j*4, py+4, 14 + i*10, 3, 4, 4, ['#f00','#0f0','#ff0','#f0f'][Math.floor(Math.random()*4)]);
            }
        }
        drawAdvancedBox(ctx, px+18, py+2, 2, 8, 2, 6, '#111'); 
        lights.push({x: px+16, y: py-20, color: 'rgba(200, 255, 255, 0.5)', radius: 60});
    }
    else if (id === 27) { 
        drawAdvancedBox(ctx, px+4, py+16, 0, 2, 4, 32, '#555', 'metal'); 
        drawAdvancedBox(ctx, px+26, py+16, 0, 2, 4, 32, '#555', 'metal'); 
        drawAdvancedBox(ctx, px+2, py+16, 12, 28, 4, 20, colors.whiteboard); 
        ctx.fillStyle = '#f00'; ctx.fillRect(px+6, py-18, 10, 1);
        ctx.fillStyle = '#00f'; ctx.fillRect(px+8, py-15, 12, 1);
        ctx.fillStyle = '#0a0'; ctx.fillRect(px+6, py-12, 8, 1);
    }
    else if (id === 18) { 
        drawAdvancedBox(ctx, px, py, 0, TILE_SIZE, 12, 48, colors.bookShelf); 
        drawAdvancedBox(ctx, px, py+10, 0, 2, 12, 48, '#331a0c'); 
        drawAdvancedBox(ctx, px+30, py+10, 0, 2, 12, 48, '#331a0c'); 
        drawAdvancedBox(ctx, px+2, py+10, 12, 28, 12, 2, '#3e2723');
        drawAdvancedBox(ctx, px+2, py+10, 26, 28, 12, 2, '#3e2723');
        drawAdvancedBox(ctx, px+2, py+10, 40, 28, 12, 2, '#3e2723');
        const bookColors = ['#ff5555', '#5555ff', '#55ff55', '#ffff55', '#ffaa00'];
        let capacity = ragKnowledgeLevel; 
        if (capacity > 5) { let num = Math.min(6, Math.floor(capacity / 5)); for(let i=0; i<num; i++) drawAdvancedBox(ctx, px+4 + i*4, py+8, 14, 3, 8, 8, bookColors[i%5]); }
        if (capacity > 40) { let num = Math.min(6, Math.floor((capacity - 40) / 5)); for(let i=0; i<num; i++) drawAdvancedBox(ctx, px+4 + i*4, py+8, 28, 3, 8, 8, bookColors[(i+2)%5]); }
        if (capacity > 80) { let num = Math.min(6, Math.floor((capacity - 80) / 3)); for(let i=0; i<num; i++) drawAdvancedBox(ctx, px+4 + i*4, py+8, 42, 3, 8, 8, bookColors[(i+4)%5]); }
    }
    else if (id === 16) { 
        drawAdvancedBox(ctx, px, py+10, 0, TILE_SIZE, 20, 4, '#222'); 
        drawAdvancedBox(ctx, px+2, py+10, 4, TILE_SIZE-4, 20, 1, '#111'); 
        drawAdvancedBox(ctx, px+24, py+10, 0, 4, 18, 24, '#1a1a1a'); 
        drawAdvancedBox(ctx, px+20, py+14, 20, 10, 12, 8, '#333'); 
        ctx.fillStyle = '#00ffaa'; ctx.fillRect(px+22, py-22, 6, 4); 
    }
    else if (id === 17) { 
        drawAdvancedBox(ctx, px+4, py+8, 0, 2, 4, 16, '#333'); 
        drawAdvancedBox(ctx, px+26, py+8, 0, 2, 4, 16, '#333'); 
        drawAdvancedBox(ctx, px+12, py+4, 0, 8, 20, 8, '#b33951'); 
        let isLifting = agents.some(a => a.desk.x === x && a.desk.y === y && a.state === 'WORKING_OUT');
        let barZ = 16;
        if(isLifting) {
            let a = agents.find(a => a.desk.x === x && a.desk.y === y && a.state === 'WORKING_OUT');
            if(a) barZ = 14 + ((a.frame % 40 < 20) ? 10 : 0); 
        }
        drawAdvancedBox(ctx, px+2, py+10, barZ, 28, 2, 2, '#ccc', 'metal'); 
        drawAdvancedBox(ctx, px+2, py+6, barZ-4, 4, 10, 10, '#111'); 
        drawAdvancedBox(ctx, px+26, py+6, barZ-4, 4, 10, 10, '#111'); 
    }
    else if (id === 13) { 
        drawAdvancedBox(ctx, px, py, 0, 4, 16, 48, '#3a2617'); 
        drawAdvancedBox(ctx, px + 28, py, 0, 4, 16, 48, '#3a2617'); 
        drawAdvancedBox(ctx, px, py, 44, TILE_SIZE, 16, 4, '#3a2617'); 
    }
    else if (id === 14) { 
        drawAdvancedBox(ctx, px + 8, py + 8, 0, 20, 20, 4, colors.dogBed); 
        drawAdvancedBox(ctx, px + 10, py + 10, 4, 16, 16, 2, '#f4a261'); 
        drawAdvancedBox(ctx, px + 2, py + 16, 0, 10, 10, 4, colors.dogBowl, 'metal'); 
        drawAdvancedBox(ctx, px + 3, py + 17, 0, 8, 8, 3, '#111'); 
        let wHeight = (waterBowlLevel / 100) * 2;
        if (wHeight > 0) drawAdvancedBox(ctx, px + 3, py + 17, 1, 8, 8, wHeight, colors.dogWater);
    }
    else if (id === 2) { 
        let isOccupied = agents.some(a => a.desk.x === x && a.desk.y === y && (a.state === 'TYPING' || a.state === 'THINKING' || a.state === 'IDLE'));
        if(!isOccupied) {
            drawAdvancedBox(ctx, px + 14, py + 14, 0, 4, 4, 2, '#222'); 
            drawAdvancedBox(ctx, px + 15, py + 10, 0, 2, 4, 1, '#333'); 
            drawAdvancedBox(ctx, px + 15, py + 18, 0, 2, 4, 1, '#333'); 
            drawAdvancedBox(ctx, px + 10, py + 15, 0, 4, 2, 1, '#333'); 
            drawAdvancedBox(ctx, px + 18, py + 15, 0, 4, 2, 1, '#333'); 
            ctx.fillStyle = '#000'; ctx.fillRect(px+15, py+10, 2,2); ctx.fillRect(px+15, py+20, 2,2); ctx.fillRect(px+9, py+15, 2,2); ctx.fillRect(px+21, py+15, 2,2);
            drawAdvancedBox(ctx, px + 15, py + 15, 2, 2, 2, 6, '#555', 'metal'); 
            drawAdvancedBox(ctx, px + 8, py + 8, 10, 16, 14, 3, '#2a2a35'); 
            drawAdvancedBox(ctx, px + 8, py + 4, 13, 16, 3, 14, '#1c1c24'); 
            drawAdvancedBox(ctx, px + 6, py + 10, 10, 2, 8, 8, '#111'); 
            drawAdvancedBox(ctx, px + 24, py + 10, 10, 2, 8, 8, '#111'); 
        }
    }
    else if (id === 12) { 
        let isOccupied = agents.some(a => a.desk.x === x && a.desk.y === y && (a.state === 'TYPING' || a.state === 'THINKING' || a.state === 'IDLE'));
        if(!isOccupied) {
            drawAdvancedBox(ctx, px + 10, py + 10, 0, 12, 12, 2, '#111'); 
            drawAdvancedBox(ctx, px + 14, py + 14, 2, 4, 4, 8, '#555', 'metal'); 
            drawAdvancedBox(ctx, px + 6, py + 6, 10, 20, 20, 4, '#511b1b'); 
            drawAdvancedBox(ctx, px + 6, py + 2, 14, 20, 6, 22, '#3d1212'); 
        }
    }
    else if (id === 3) { 
        drawAdvancedBox(ctx, px + 2, py + 2, 0, 3, 3, 14, colors.deskLegs);
        drawAdvancedBox(ctx, px + 27, py + 2, 0, 3, 3, 14, colors.deskLegs);
        drawAdvancedBox(ctx, px + 2, py + 27, 0, 3, 3, 14, colors.deskLegs);
        drawAdvancedBox(ctx, px + 27, py + 27, 0, 3, 3, 14, colors.deskLegs);
        drawAdvancedBox(ctx, px, py, 14, TILE_SIZE, TILE_SIZE, 3, colors.deskTop); 
        drawAdvancedBox(ctx, px+1, py+1, 17, TILE_SIZE-2, TILE_SIZE-2, 1, '#a66b3e'); 
        drawAdvancedBox(ctx, px + 6, py + 24, 18, 16, 6, 1, '#333');
        ctx.fillStyle = '#999';
        for(let i=7; i<21; i+=2) { for(let j=25; j<29; j+=2) { ctx.fillRect(px+i, py+j-18, 1, 1); } }
        drawAdvancedBox(ctx, px + 24, py + 24, 18, 3, 5, 1, '#ccc');
        ctx.fillStyle = '#f00'; ctx.fillRect(px+25, py+25-18, 1, 1); 
        
        drawAdvancedBox(ctx, px + 12, py + 14, 18, 8, 6, 1, '#222'); 
        drawAdvancedBox(ctx, px + 14, py + 16, 19, 4, 2, 5, '#111'); 
        drawAdvancedBox(ctx, px + 2, py + 12, 24, 28, 3, 16, colors.pcCase); 
        drawAdvancedBox(ctx, px + 3, py + 11, 25, 26, 1, 14, '#111'); 
        
        let isWorking = agents.some(a => a.desk.x === x && a.desk.y === y+1 && (a.state === 'TYPING' || a.state === 'THINKING'));
        ctx.fillStyle = isWorking ? colors.screenOn : colors.screenOff;
        ctx.fillRect(px + 4, py - 25, 24, 12); 
        
        if (isWorking) { 
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(px + 6, py - 24, 14, 1); ctx.fillRect(px + 6, py - 22, 20, 1); ctx.fillRect(px + 6, py - 20, 10, 1);
            lights.push({x: px + 16, y: py - 5, color: 'rgba(0, 255, 170, 0.4)', radius: 40}); 
        }

        drawAdvancedBox(ctx, px + 26, py + 8, 18, 4, 4, 5, '#ffffff');
        drawAdvancedBox(ctx, px + 27, py + 9, 23, 2, 2, 1, '#4a2511'); 
    }
    else if (id === 9) { 
        drawAdvancedBox(ctx, px + 2, py + 2, 0, 4, 4, 14, '#2e1507');
        drawAdvancedBox(ctx, px + 26, py + 2, 0, 4, 4, 14, '#2e1507');
        drawAdvancedBox(ctx, px + 2, py + 26, 0, 4, 4, 14, '#2e1507');
        drawAdvancedBox(ctx, px + 26, py + 26, 0, 4, 4, 14, '#2e1507');
        drawAdvancedBox(ctx, px - 4, py - 4, 14, TILE_SIZE + 8, TILE_SIZE + 8, 5, '#542610'); 
        drawAdvancedBox(ctx, px + 10, py + 30, 19, 12, 2, 4, '#ffd700', 'metal'); 
        drawAdvancedBox(ctx, px + 2, py + 14, 19, 6, 6, 2, '#222'); 
        drawAdvancedBox(ctx, px - 4, py + 12, 25, 18, 3, 14, '#1a1a1a'); 
        drawAdvancedBox(ctx, px + 24, py + 14, 19, 6, 6, 2, '#222'); 
        drawAdvancedBox(ctx, px + 18, py + 12, 25, 18, 3, 14, '#1a1a1a'); 

        let isWorking = agents.some(a => a.desk.x === x && a.desk.y === y+1 && (a.state === 'TYPING' || a.state === 'THINKING'));
        ctx.fillStyle = isWorking ? '#00ffaa' : colors.screenOff;
        ctx.fillRect(px - 2, py - 23, 14, 10); 
        ctx.fillStyle = isWorking ? '#ff00aa' : colors.screenOff;
        ctx.fillRect(px + 20, py - 23, 14, 10); 
        if (isWorking) { lights.push({x: px + 16, y: py - 5, color: 'rgba(255, 200, 100, 0.4)', radius: 50}); }
    }
    else if (id === 4) { 
        drawAdvancedBox(ctx, px + 8, py + 16, 0, 16, 12, 10, colors.plantPot);
        drawAdvancedBox(ctx, px + 7, py + 15, 10, 18, 14, 3, '#a34d26'); 
        drawAdvancedBox(ctx, px + 14, py + 14, 13, 4, 4, 12, '#1b5e20'); 
        drawAdvancedBox(ctx, px + 6, py + 12, 15, 12, 8, 1, colors.plantLeaf1);
        drawAdvancedBox(ctx, px + 14, py + 10, 18, 10, 8, 1, colors.plantLeaf2);
        drawAdvancedBox(ctx, px + 4, py + 16, 21, 14, 8, 1, '#4caf50');
        drawAdvancedBox(ctx, px + 12, py + 14, 25, 8, 6, 1, colors.plantLeaf1);
    }
    else if (id === 5) { 
        drawAdvancedBox(ctx, px, py + 4, 0, TILE_SIZE, 24, 6, colors.couchBase); 
        drawAdvancedBox(ctx, px + 2, py + 6, 6, TILE_SIZE - 4, 18, 5, colors.couchHighlight); 
        ctx.fillStyle = '#5a1523'; ctx.fillRect(px + 10, py + 6 - 11, 2, 18); ctx.fillRect(px + 20, py + 6 - 11, 2, 18);
        drawAdvancedBox(ctx, px, py + 2, 6, TILE_SIZE, 6, 14, colors.couchCushion); 
        drawAdvancedBox(ctx, px, py + 4, 6, 4, 20, 8, colors.couchCushion); 
        drawAdvancedBox(ctx, px + 28, py + 4, 6, 4, 20, 8, colors.couchCushion); 
    }
    else if (id === 6) { 
        drawAdvancedBox(ctx, px, py + 8, 0, TILE_SIZE, 16, 10, colors.coffeeTable);
        drawAdvancedBox(ctx, px + 8, py + 2, 10, 14, 14, 14, colors.coffeeMachine, 'metal');
        drawAdvancedBox(ctx, px + 10, py + 0, 24, 10, 10, 2, '#444'); 
        drawAdvancedBox(ctx, px + 10, py + 10, 10, 8, 6, 6, '#111'); 
        ctx.fillStyle = '#fff'; ctx.fillRect(px+18, py+4-10, 2,2); 
        lights.push({x: px + 19, y: py, color: 'rgba(255, 255, 255, 0.4)', radius: 25});
    }
    else if (id === 7) { 
        drawAdvancedBox(ctx, px + 4, py + 2, 0, 24, 24, 14, colors.arcadeBody); 
        drawAdvancedBox(ctx, px + 4, py + 16, 14, 24, 12, 4, colors.arcadeControl); 
        drawAdvancedBox(ctx, px + 6, py + 4, 14, 20, 12, 18, '#110a18'); 
        drawAdvancedBox(ctx, px + 4, py + 2, 32, 24, 16, 6, colors.arcadeBody); 
        ctx.fillStyle = '#ffcc00'; ctx.fillRect(px + 4, py - 20, 24, 6); 
        lights.push({x: px + 16, y: py - 10, color: 'rgba(255, 200, 0, 0.4)', radius: 30});
        ctx.fillStyle = '#f00'; ctx.fillRect(px+8, py+20-18, 3,2);
        ctx.fillStyle = '#00f'; ctx.fillRect(px+13, py+20-18, 3,2);
        drawAdvancedBox(ctx, px+20, py+18, 18, 2, 2, 4, '#fff', 'metal'); 

        if(Math.random() > 0.2) {
            ctx.fillStyle = colors.arcadeScreen; ctx.fillRect(px + 8, py - 12, 16, 10);
            lights.push({x: px + 16, y: py - 5, color: 'rgba(255, 0, 170, 0.6)', radius: 40});
        }
    }
}