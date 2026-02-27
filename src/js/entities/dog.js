class Dog {
    constructor() {
        this.x = DOG_STATION.x * TILE_SIZE; this.y = DOG_STATION.y * TILE_SIZE;
        this.targetX = this.x; this.targetY = this.y;
        this.path = []; this.state = 'SLEEPING'; 
        this.thirst = 0; this.hunger = 0;
        this.frame = 0; this.direction = 1; 
        this.speechBubble = ""; this.bubbleTimer = 0;
        this.targetAgentId = null;
    }
    setTarget(tx, ty) {
        let startX = Math.round(this.x / TILE_SIZE); let startY = Math.round(this.y / TILE_SIZE);
        this.x = startX * TILE_SIZE; this.y = startY * TILE_SIZE;
        let endX = Math.round(tx / TILE_SIZE); let endY = Math.round(ty / TILE_SIZE);
        this.path = findPath(startX, startY, endX, endY);
    }
    update() {
        this.frame++; const speed = 2; let moving = false;
        if(this.frame % 30 === 0) { this.thirst += 0.5; this.hunger += 0.3; }
        if (this.path && this.path.length > 0) {
            let nextPoint = this.path[0];
            let dx = nextPoint.x - this.x; let dy = nextPoint.y - this.y;
            if (dx > 0) this.direction = 1; else if (dx < 0) this.direction = -1;
            if (Math.abs(dx) > 0) { this.x += Math.sign(dx) * speed; if (Math.abs(this.x - nextPoint.x) < speed) this.x = nextPoint.x; moving = true; } 
            else if (Math.abs(dy) > 0) { this.y += Math.sign(dy) * speed; if (Math.abs(this.y - nextPoint.y) < speed) this.y = nextPoint.y; moving = true; }
            if (this.x === nextPoint.x && this.y === nextPoint.y) { this.path.shift(); if(this.path.length > 0) moving = true; }
        }
        if (!moving) {
            if (this.state === 'WALKING_TO_DRINK') { this.state = 'DRINKING'; this.bubbleTimer = 100; } 
            else if (this.state === 'WALKING_TO_BEG') { this.state = 'BEGGING'; this.speechBubble = "Wuff! 🍖"; this.bubbleTimer = 150; } 
            else if (this.state === 'WANDERING') { this.state = 'IDLE'; }
        }
        if (this.bubbleTimer > 0) { this.bubbleTimer--; if(this.bubbleTimer <= 0) this.speechBubble = ""; }
        if (this.state === 'IDLE' || this.state === 'SLEEPING') {
            if (this.thirst > 80 && waterBowlLevel > 0) {
                this.setTarget(DOG_STATION.x * TILE_SIZE, DOG_STATION.y * TILE_SIZE); this.state = 'WALKING_TO_DRINK';
            } else if (this.hunger > 80) {
                let idleAgents = agents.filter(a => ['IDLE', 'CHILLING', 'PATROLLING', 'READING'].includes(a.state));
                if (idleAgents.length > 0) {
                    let target = idleAgents[Math.floor(Math.random() * idleAgents.length)];
                    this.targetAgentId = target.id;
                    this.setTarget(target.x, target.y); this.state = 'WALKING_TO_BEG';
                }
            } else if (this.state === 'IDLE' && Math.random() < 0.01) {
                if(Math.random() > 0.5) { this.setTarget(DOG_STATION.x * TILE_SIZE, DOG_STATION.y * TILE_SIZE); this.state = 'SLEEPING'; } 
                else {
                    let rx = Math.floor(Math.random() * 10) + 2; let ry = Math.floor(Math.random() * 10) + 4;
                    if(mapOverlays[ry][rx] === 0 || mapOverlays[ry][rx] === 8 || mapOverlays[ry][rx] === 19 || mapOverlays[ry][rx] === 24) {
                        this.setTarget(rx * TILE_SIZE, ry * TILE_SIZE); this.state = 'WANDERING';
                    }
                }
            }
            if (this.state === 'SLEEPING' && this.frame % 100 === 0 && Math.random() > 0.5) particles.push(new Particle(this.x + 16, this.y, '#ffffff', 'Z'));
        }
        if (this.state === 'DRINKING') {
            if (this.frame % 10 === 0) { this.thirst -= 5; waterBowlLevel -= 2; if (waterBowlLevel < 0) waterBowlLevel = 0; }
            if (this.thirst <= 0 || waterBowlLevel <= 0) { this.thirst = 0; this.state = 'IDLE'; }
        }
        if (this.state === 'BEGGING') {
            let tAgent = agents.find(a => a.id === this.targetAgentId);
            if(tAgent) { if(tAgent.state === 'FEEDING_DOG') { this.state = 'EATING'; this.bubbleTimer = 60; } } 
            else { this.state = 'IDLE'; }
        }
        if (this.state === 'EATING') {
            this.hunger = 0;
            if(this.frame % 20 === 0) particles.push(new Particle(this.x + 16, this.y, '#ff4081', '❤️'));
            if(this.bubbleTimer <= 0) { this.state = 'IDLE'; }
        }
    }
    drawVoxel(ctx, isReflection = false) {
        const px = this.x; const py = this.y;
        const isWalking = (this.state === 'WANDERING' || this.state === 'WALKING_TO_DRINK' || this.state === 'WALKING_TO_BEG');
        const zBounce = (isWalking && (this.frame % 10 < 5)) ? 1 : 0;
        let baseZ = zBounce; let dogColor = '#e5a545'; 
        
        if(isReflection) {
            drawReflection(ctx, px + 8, py + 14, baseZ + 4, 16, 10, 6, dogColor);
            return;
        }

        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(px + 16, py + 26, 8, 3, 0, 0, Math.PI * 2); ctx.fill();

        if (this.state === 'SLEEPING') {
            drawAdvancedBox(ctx, px + 8, py + 24, 0, 16, 12, 5, dogColor); drawAdvancedBox(ctx, px + 10, py + 26, 3, 6, 6, 4, '#c98a34'); 
        } else {
            const swing = (this.frame % 10 < 5);
            drawAdvancedBox(ctx, px + 10, py + 22, baseZ + (swing?0:1), 2, 3, 4, '#bc6c25'); drawAdvancedBox(ctx, px + 20, py + 22, baseZ + (swing?1:0), 2, 3, 4, '#bc6c25');
            drawAdvancedBox(ctx, px + 10, py + 14, baseZ + (swing?1:0), 2, 3, 4, '#bc6c25'); drawAdvancedBox(ctx, px + 20, py + 14, baseZ + (swing?0:1), 2, 3, 4, '#bc6c25');

            drawAdvancedBox(ctx, px + 8, py + 14, baseZ + 4, 16, 9, 6, dogColor);
            let collarX = this.direction === 1 ? px + 19 : px + 11; drawAdvancedBox(ctx, collarX, py + 14, baseZ + 4, 2, 9, 7, '#d62828');
            
            const tailWag = (this.frame % 8 < 4) ? 1 : -1; drawAdvancedBox(ctx, this.direction === 1 ? px + 4 : px + 24, py + 18, baseZ + 8 + tailWag, 4, 2, 2, dogColor);

            let headX = this.direction === 1 ? px + 20 : px + 4; let headZ = baseZ + 10;
            if(this.state === 'DRINKING' || this.state === 'EATING') headZ = baseZ + 2; 
            if(this.state === 'BEGGING' && (this.frame % 20 < 10)) headZ += 1; 
            
            drawAdvancedBox(ctx, headX, py + 12, headZ, 8, 7, 7, dogColor); drawAdvancedBox(ctx, headX + 2, py + 10, headZ + 7, 4, 1, 4, '#c98a34');
            let snoutX = this.direction === 1 ? headX + 8 : headX - 3; drawAdvancedBox(ctx, snoutX, py + 14, headZ + 1, 3, 4, 4, '#fefae0');
            ctx.fillStyle = '#111'; ctx.fillRect(snoutX + (this.direction===1?2:0), py + 14 - (headZ+1), 1, 2); 
        }

        if (this.speechBubble !== "") {
            let bubbleY = py - baseZ - 30; ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(px, bubbleY, 60, 20, 5); else ctx.fillRect(px, bubbleY, 60, 20); ctx.fill();
            ctx.fillStyle = '#000'; ctx.font = 'bold 10px Arial'; ctx.fillText(this.speechBubble, px + 5, bubbleY + 13);
        }
    }
}