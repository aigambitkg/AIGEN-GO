class Particle {
    constructor(x, y, color, text = null) {
        this.x = x + (Math.random() * 10 - 5); 
        this.y = y;
        this.color = color; 
        this.life = 30 + Math.random() * 20;
        this.text = text ? text : (Math.random() > 0.5 ? '1' : '0');
    }
    update() { 
        this.y -= 1; 
        this.life--; 
    }
    draw(ctx) {
        ctx.fillStyle = this.text === '1' || this.text === '0' ? `rgba(0, 255, 170, ${this.life / 50})` : this.color;
        ctx.font = '10px Courier'; 
        ctx.globalAlpha = this.life / 50;
        ctx.fillText(this.text, this.x, this.y - 20);
        ctx.globalAlpha = 1.0;
    }
}