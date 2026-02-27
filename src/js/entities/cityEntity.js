class CityEntity {
    constructor() {
        this.isCyclist = Math.random() > 0.6;
        this.direction = Math.random() > 0.5 ? 1 : -1;
        this.x = this.direction === 1 ? -2 * TILE_SIZE : MAP_COLS * TILE_SIZE;
        this.y = this.isCyclist ? 18 * TILE_SIZE + Math.random()*16 : 17 * TILE_SIZE + Math.random()*8; 
        this.speed = this.isCyclist ? (3 + Math.random()) : (1 + Math.random()*0.5);
        this.color = ['#ff5555', '#55ff55', '#5555ff', '#ffff55', '#ff55ff', '#55ffff', '#aaaaaa'][Math.floor(Math.random()*7)];
        this.frame = Math.floor(Math.random() * 100);
        this.active = true;
    }
    update() {
        this.x += this.speed * this.direction;
        this.frame++;
        if (this.x < -100 || this.x > MAP_COLS * TILE_SIZE + 100) this.active = false;
    }
    drawVoxel(ctx, isReflection = false) {
        const px = this.x; const py = this.y;
        if(isReflection) return; 
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(px + 8, py + 14, 8, 3, 0, 0, Math.PI * 2); ctx.fill();

        if (this.isCyclist) {
            drawAdvancedBox(ctx, px, py + 8, 4, 16, 2, 8, '#222', 'metal');
            drawAdvancedBox(ctx, px - 4, py + 8, 0, 8, 2, 8, '#111');
            drawAdvancedBox(ctx, px + 12, py + 8, 0, 8, 2, 8, '#111');
            drawAdvancedBox(ctx, px + 4, py + 8, 12, 8, 4, 10, this.color);
            drawAdvancedBox(ctx, px + 6, py + 6, 22, 6, 6, 6, '#ffcc99'); 
            if(isNight) {
                lights.push({x: this.direction === 1 ? px + 20 : px - 10, y: py, color: 'rgba(255, 255, 200, 0.6)', radius: 50});
                lights.push({x: this.direction === 1 ? px - 10 : px + 20, y: py, color: 'rgba(255, 0, 0, 0.4)', radius: 30});
            }
        } else {
            const swing = (this.frame % 20 < 10);
            drawAdvancedBox(ctx, px + 4, py + 8, swing?0:2, 3, 4, 6, '#111'); 
            drawAdvancedBox(ctx, px + 10, py + 8, swing?2:0, 3, 4, 6, '#111'); 
            drawAdvancedBox(ctx, px + 4, py + 6, 6, 10, 6, 12, this.color);
            drawAdvancedBox(ctx, px + 5, py + 4, 18, 8, 8, 8, '#ffcc99');
        }
    }
}