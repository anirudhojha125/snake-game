const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const TILE_COUNT_X = 24;
const TILE_COUNT_Y = 18;
const GRID_SIZE = 25;
canvas.width = GRID_SIZE * TILE_COUNT_X;
canvas.height = GRID_SIZE * TILE_COUNT_Y;

let snake = [];
let food = { x: 0, y: 0 };
let powerUp = null;
let direction = { x: 0, y: 0 };
let nextDirection = { x: 0, y: 0 };
let score = 0;
let highScore = localStorage.getItem('snakeHighScore') || 0;
let level = 1;
let gameLoop = null;
let lastTime = 0;
let accumulator = 0;
const GAME_SPEED = 120;
let isGameRunning = false;
let isPaused = false;

let particles = [];
let activePowerUp = null;
let powerUpTimer = 0;
let shieldActive = false;
let doublePointsActive = false;

const POWER_UP_TYPES = [
    { type: 'shield', color: '#03a9f4', duration: 8000 },
    { type: 'double', color: '#e91e63', duration: 10000 },
    { type: 'shrink', color: '#4caf50', duration: 0 }
];

document.getElementById('highScore').textContent = highScore;

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);

document.addEventListener('keydown', handleKeyPress);

function handleKeyPress(e) {
    if (!isGameRunning) return;
    
    switch(e.key) {
        case 'ArrowUp':
            if (direction.y !== 1) nextDirection = { x: 0, y: -1 };
            break;
        case 'ArrowDown':
            if (direction.y !== -1) nextDirection = { x: 0, y: 1 };
            break;
        case 'ArrowLeft':
            if (direction.x !== 1) nextDirection = { x: -1, y: 0 };
            break;
        case 'ArrowRight':
            if (direction.x !== -1) nextDirection = { x: 1, y: 0 };
            break;
        case ' ':
            togglePause();
            break;
    }
    e.preventDefault();
}

function togglePause() {
    isPaused = !isPaused;
}

function startGame() {
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    
    snake = [
        { x: 10, y: 10 },
        { x: 10, y: 11 },
        { x: 10, y: 12 }
    ];
    
    direction = { x: 0, y: -1 };
    nextDirection = { x: 0, y: -1 };
    score = 0;
    level = 1;
    gameSpeed = 150;
    activePowerUp = null;
    powerUpTimer = 0;
    shieldActive = false;
    doublePointsActive = false;
    particles = [];
    powerUp = null;
    
    updateUI();
    spawnFood();
    
    if (gameLoop) cancelAnimationFrame(gameLoop);
    isGameRunning = true;
    isPaused = false;
    lastTime = performance.now();
    accumulator = 0;
    gameLoop = requestAnimationFrame(gameLoopFn);
}

function gameLoopFn(timestamp) {
    if (!isGameRunning) return;
    
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;
    
    if (!isPaused) {
        accumulator += deltaTime;
        const step = GAME_SPEED;
        while (accumulator >= step) {
            update();
            accumulator -= step;
        }
    }
    
    draw();
    gameLoop = requestAnimationFrame(gameLoopFn);
}

function update() {
    if (isPaused || !isGameRunning) return;
    
    direction = nextDirection;
    
    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    
    if (head.x < 0 || head.x >= TILE_COUNT_X || head.y < 0 || head.y >= TILE_COUNT_Y) {
        if (shieldActive) {
            head.x = (head.x + TILE_COUNT_X) % TILE_COUNT_X;
            head.y = (head.y + TILE_COUNT_Y) % TILE_COUNT_Y;
        } else {
            gameOver();
            return;
        }
    }
    
    for (let i = 0; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            if (shieldActive) {
                continue;
            } else {
                gameOver();
                return;
            }
        }
    }
    
    snake.unshift(head);
    
    if (head.x === food.x && head.y === food.y) {
        let points = doublePointsActive ? 20 : 10;
        score += points;
        createParticles(head.x * GRID_SIZE + GRID_SIZE/2, head.y * GRID_SIZE + GRID_SIZE/2, '#ff00de');
        
        if (score >= level * 100) {
            level++;
        }
        
        spawnFood();
        updateUI();
    } else {
        snake.pop();
    }
    
    if (powerUp && head.x === powerUp.x && head.y === powerUp.y) {
        activatePowerUp(powerUp.type);
        powerUp = null;
        createParticles(head.x * GRID_SIZE + GRID_SIZE/2, head.y * GRID_SIZE + GRID_SIZE/2, POWER_UP_TYPES.find(p => p.type === powerUp.type).color);
    }
    
    if (activePowerUp) {
        powerUpTimer -= gameSpeed;
        if (powerUpTimer <= 0) {
            deactivatePowerUp();
        }
    }
    
    if (!powerUp && Math.random() < 0.005) {
        spawnPowerUp();
    }
    
    updateParticles();
    draw();
}

function spawnFood() {
    let validPosition = false;
    while (!validPosition) {
        food.x = Math.floor(Math.random() * TILE_COUNT_X);
        food.y = Math.floor(Math.random() * TILE_COUNT_Y);
        validPosition = !snake.some(seg => seg.x === food.x && seg.y === food.y);
    }
}

function spawnPowerUp() {
    let validPosition = false;
    while (!validPosition) {
        powerUp = {
            x: Math.floor(Math.random() * TILE_COUNT_X),
            y: Math.floor(Math.random() * TILE_COUNT_Y),
            type: POWER_UP_TYPES[Math.floor(Math.random() * POWER_UP_TYPES.length)].type
        };
        validPosition = !snake.some(seg => seg.x === powerUp.x && seg.y === powerUp.y) &&
                       !(food.x === powerUp.x && food.y === powerUp.y);
    }
    
    setTimeout(() => {
        if (powerUp && isGameRunning) {
            powerUp = null;
        }
    }, 8000);
}

function activatePowerUp(type) {
    const powerUpData = POWER_UP_TYPES.find(p => p.type === type);
    
    activePowerUp = type;
    powerUpTimer = powerUpData.duration;
    
    if (type === 'shield') {
        shieldActive = true;
    } else if (type === 'double') {
        doublePointsActive = true;
    } else if (type === 'shrink') {
        if (snake.length > 3) {
            const removeCount = Math.min(5, snake.length - 3);
            for (let i = 0; i < removeCount; i++) {
                const tail = snake.pop();
                createParticles(tail.x * GRID_SIZE + GRID_SIZE/2, tail.y * GRID_SIZE + GRID_SIZE/2, '#4caf50');
            }
        }
    }
}

function deactivatePowerUp() {
    activePowerUp = null;
    shieldActive = false;
    doublePointsActive = false;
}

function createParticles(x, y, color) {
    const maxParticles = 30;
    if (particles.length > maxParticles) return;
    
    for (let i = 0; i < 6; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            life: 1,
            color: color,
            size: Math.random() * 3 + 1
        });
    }
}

function updateParticles() {
    particles = particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.03;
        p.size *= 0.95;
        return p.life > 0;
    });
}

function draw() {
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    drawGrid();
    drawFood();
    if (powerUp) drawPowerUp();
    drawSnake();
    drawParticles();
    drawActivePowerUpIndicator();
}

function drawGrid() {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= TILE_COUNT_X; i++) {
        ctx.beginPath();
        ctx.moveTo(i * GRID_SIZE, 0);
        ctx.lineTo(i * GRID_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i <= TILE_COUNT_Y; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * GRID_SIZE);
        ctx.lineTo(canvas.width, i * GRID_SIZE);
        ctx.stroke();
    }
}

function drawFood() {
    const x = food.x * GRID_SIZE + GRID_SIZE / 2;
    const y = food.y * GRID_SIZE + GRID_SIZE / 2;
    const radius = GRID_SIZE / 2 - 2;
    
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, '#ff00de');
    gradient.addColorStop(1, '#ff6b6b');
    
    ctx.shadowColor = '#ff00de';
    ctx.shadowBlur = 20;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
}

function drawPowerUp() {
    if (!powerUp) return;
    
    const powerUpData = POWER_UP_TYPES.find(p => p.type === powerUp.type);
    const x = powerUp.x * GRID_SIZE + GRID_SIZE / 2;
    const y = powerUp.y * GRID_SIZE + GRID_SIZE / 2;
    const radius = GRID_SIZE / 2;
    
    ctx.shadowColor = powerUpData.color;
    ctx.shadowBlur = 25;
    ctx.fillStyle = powerUpData.color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(powerUp.type[0].toUpperCase(), x, y);
    
    ctx.shadowBlur = 0;
}

function drawSnake() {
    snake.forEach((segment, index) => {
        const x = segment.x * GRID_SIZE;
        const y = segment.y * GRID_SIZE;
        const size = GRID_SIZE - 2;
        
        const headGlow = index === 0;
        const tailAlpha = 1 - (index / snake.length) * 0.5;
        
        if (index === 0) {
            ctx.shadowColor = shieldActive ? '#03a9f4' : '#00ffff';
            ctx.shadowBlur = 25;
        }
        
        const gradient = ctx.createLinearGradient(x, y, x + size, y + size);
        
        if (shieldActive) {
            gradient.addColorStop(0, '#03a9f4');
            gradient.addColorStop(1, '#00bcd4');
        } else if (doublePointsActive) {
            gradient.addColorStop(0, '#e91e63');
            gradient.addColorStop(1, '#9c27b0');
        } else {
            const hue = 180 + (index * 5) % 60;
            gradient.addColorStop(0, `hsl(${hue}, 100%, 60%)`);
            gradient.addColorStop(1, `hsl(${hue + 30}, 100%, 50%)`);
        }
        
        ctx.fillStyle = gradient;
        ctx.globalAlpha = tailAlpha;
        
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, size, size, 5);
        ctx.fill();
        
        if (index === 0) {
            ctx.fillStyle = '#fff';
            const eyeSize = 3;
            const eyeOffset = 4;
            
            let eye1X, eye1Y, eye2X, eye2Y;
            
            if (direction.x === 1) {
                eye1X = x + size - eyeOffset; eye1Y = y + eyeOffset;
                eye2X = x + size - eyeOffset; eye2Y = y + size - eyeOffset;
            } else if (direction.x === -1) {
                eye1X = x + eyeOffset; eye1Y = y + eyeOffset;
                eye2X = x + eyeOffset; eye2Y = y + size - eyeOffset;
            } else if (direction.y === -1) {
                eye1X = x + eyeOffset; eye1Y = y + eyeOffset;
                eye2X = x + size - eyeOffset; eye2Y = y + eyeOffset;
            } else {
                eye1X = x + eyeOffset; eye1Y = y + size - eyeOffset;
                eye2X = x + size - eyeOffset; eye2Y = y + size - eyeOffset;
            }
            
            ctx.beginPath();
            ctx.arc(eye1X, eye1Y, eyeSize, 0, Math.PI * 2);
            ctx.arc(eye2X, eye2Y, eyeSize, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
    });
}

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
}

function drawActivePowerUpIndicator() {
    if (!activePowerUp) return;
    
    const powerUpData = POWER_UP_TYPES.find(p => p.type === activePowerUp);
    
    ctx.fillStyle = powerUpData.color;
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`${activePowerUp.toUpperCase()}: ${Math.ceil(powerUpTimer / 1000)}s`, 10, 25);
    
    ctx.strokeStyle = powerUpData.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(30, 60, 15, 0, Math.PI * 2 * (powerUpTimer / powerUpData.duration));
    ctx.stroke();
}

function gameOver() {
    isGameRunning = false;
    if (gameLoop) cancelAnimationFrame(gameLoop);
    gameLoop = null;
    
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('snakeHighScore', highScore);
    }
    
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOverScreen').classList.remove('hidden');
}

function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('highScore').textContent = highScore;
    document.getElementById('level').textContent = level;
}

draw();
