// 游戏常量
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const COLORS = [
    null,
    '#00f0f0', // I - 青色
    '#0000f0', // J - 蓝色
    '#f0a000', // L - 橙色
    '#f0f000', // O - 黄色
    '#00f000', // S - 绿色
    '#a000f0', // T - 紫色
    '#f00000'  // Z - 红色
];

// 方块形状定义
const SHAPES = [
    [],
    [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]], // I
    [[2,0,0], [2,2,2], [0,0,0]],                   // J
    [[0,0,3], [3,3,3], [0,0,0]],                   // L
    [[4,4], [4,4]],                                // O
    [[0,5,5], [5,5,0], [0,0,0]],                   // S
    [[0,6,0], [6,6,6], [0,0,0]],                   // T
    [[7,7,0], [0,7,7], [0,0,0]]                    // Z
];

// 游戏变量
let canvas, ctx, nextCanvas, nextCtx;
let board = [];
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let paused = false;
let dropCounter = 0;
let dropInterval = 1000; // 初始下落间隔（毫秒）
let lastTime = 0;
let player = {
    pos: {x: 0, y: 0},
    matrix: null,
    score: 0
};

// DOM元素
const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const linesElement = document.getElementById('lines');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');

// 初始化游戏
function init() {
    canvas = document.getElementById('board');
    ctx = canvas.getContext('2d');
    nextCanvas = document.getElementById('nextPiece');
    nextCtx = nextCanvas.getContext('2d');

    // 设置画布尺寸
    canvas.width = COLS * BLOCK_SIZE;
    canvas.height = ROWS * BLOCK_SIZE;
    
    // 设置下一个方块预览画布尺寸
    nextCanvas.width = 4 * BLOCK_SIZE;
    nextCanvas.height = 4 * BLOCK_SIZE;

    // 创建空白游戏板
    createBoard();

    // 生成第一个方块
    resetPlayer();

    // 绑定事件
    document.addEventListener('keydown', handleKeyPress);
    startBtn.addEventListener('click', togglePause);
    resetBtn.addEventListener('click', resetGame);

    // 开始游戏循环
    requestAnimationFrame(update);
}

// 创建游戏板
function createBoard() {
    board = [];
    for (let y = 0; y < ROWS; y++) {
        board.push(Array(COLS).fill(0));
    }
}

// 重置玩家状态
function resetPlayer() {
    const pieces = 'IJLOSTZ';
    player.matrix = createPiece(pieces[pieces.length * Math.random() | 0]);
    player.pos.y = 0;
    player.pos.x = (COLS / 2 | 0) - (player.matrix[0].length / 2 | 0);
    
    // 如果新方块与现有方块冲突，游戏结束
    if (collide()) {
        gameOver = true;
    }
}

// 创建方块
function createPiece(type) {
    if (type === 'I') return SHAPES[1];
    if (type === 'J') return SHAPES[2];
    if (type === 'L') return SHAPES[3];
    if (type === 'O') return SHAPES[4];
    if (type === 'S') return SHAPES[5];
    if (type === 'T') return SHAPES[6];
    if (type === 'Z') return SHAPES[7];
}

// 检测碰撞
function collide() {
    const [m, o] = [player.matrix, player.pos];
    for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m[y].length; x++) {
            if (m[y][x] !== 0 &&
               (board[y + o.y] &&
                board[y + o.y][x + o.x]) !== 0) {
                return true;
            }
        }
    }
    return false;
}

// 合并方块到游戏板
function merge() {
    player.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                board[y + player.pos.y][x + player.pos.x] = value;
            }
        });
    });
}

// 旋转方块
function rotate(matrix) {
    const N = matrix.length;
    const result = [];
    for (let i = 0; i < N; i++) {
        result.push([]);
        for (let j = 0; j < N; j++) {
            result[i][j] = matrix[N - j - 1][i];
        }
    }
    return result;
}

// 旋转玩家方块
function playerRotate(dir) {
    const pos = player.pos.x;
    let offset = 1;
    const originalMatrix = player.matrix;
    player.matrix = rotate(player.matrix);
    
    while (collide()) {
        player.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > player.matrix[0].length) {
            player.matrix = originalMatrix;
            player.pos.x = pos;
            return;
        }
    }
}

// 移动玩家
function playerMove(dir) {
    player.pos.x += dir;
    if (collide()) {
        player.pos.x -= dir;
    }
}

// 玩家下落
function playerDrop() {
    player.pos.y++;
    if (collide()) {
        player.pos.y--;
        merge();
        resetPlayer();
        clearLines();
        updateScore();
    }
    dropCounter = 0;
}

// 玩家瞬降
function playerHardDrop() {
    while (!collide()) {
        player.pos.y++;
    }
    player.pos.y--;
    playerDrop();
}

// 清除完整行
function clearLines() {
    let linesCleared = 0;
    outer: for (let y = ROWS - 1; y >= 0; y--) {
        for (let x = 0; x < COLS; x++) {
            if (board[y][x] === 0) {
                continue outer;
            }
        }

        // 移除完整行
        const row = board.splice(y, 1)[0].fill(0);
        board.unshift(row);
        linesCleared++;
        y++; // 因为数组长度变了，需要重新检查这一行
    }
    
    if (linesCleared > 0) {
        lines += linesCleared;
        score += linesCleared * 100 * level;
        
        // 每清除10行提升一级
        level = Math.floor(lines / 10) + 1;
        
        // 根据等级调整下落速度
        dropInterval = Math.max(100, 1000 - (level - 1) * 100);
    }
}

// 更新分数显示
function updateScore() {
    scoreElement.textContent = score;
    levelElement.textContent = level;
    linesElement.textContent = lines;
}

// 键盘事件处理
function handleKeyPress(event) {
    if (gameOver || paused) return;
    
    switch (event.keyCode) {
        case 37: // 左箭头
            playerMove(-1);
            break;
        case 39: // 右箭头
            playerMove(1);
            break;
        case 40: // 下箭头
            playerDrop();
            break;
        case 38: // 上箭头
            playerRotate(1);
            break;
        case 32: // 空格键
            playerHardDrop();
            break;
    }
}

// 绘制游戏板
function drawBoard() {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawMatrix(board, {x: 0, y: 0});
}

// 绘制矩阵（方块）
function drawMatrix(matrix, offset) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                ctx.fillStyle = COLORS[value];
                ctx.fillRect((x + offset.x) * BLOCK_SIZE, 
                             (y + offset.y) * BLOCK_SIZE, 
                             BLOCK_SIZE, BLOCK_SIZE);
                
                // 添加方块边框
                ctx.strokeStyle = '#000';
                ctx.strokeRect((x + offset.x) * BLOCK_SIZE, 
                               (y + offset.y) * BLOCK_SIZE, 
                               BLOCK_SIZE, BLOCK_SIZE);
            }
        });
    });
}

// 绘制玩家方块
function drawPlayer() {
    drawMatrix(player.matrix, player.pos);
}

// 绘制下一个方块
function drawNextPiece() {
    // 清空预览画布
    nextCtx.fillStyle = '#111';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    
    // 获取下一个方块类型
    const pieces = 'IJLOSTZ';
    const nextType = pieces[pieces.length * Math.random() | 0];
    const nextMatrix = createPiece(nextType);
    
    // 计算居中位置
    const offsetX = (4 - nextMatrix[0].length) / 2;
    const offsetY = (4 - nextMatrix.length) / 2;
    
    // 绘制下一个方块
    nextMatrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                nextCtx.fillStyle = COLORS[value];
                nextCtx.fillRect((x + offsetX) * BLOCK_SIZE, 
                                 (y + offsetY) * BLOCK_SIZE, 
                                 BLOCK_SIZE, BLOCK_SIZE);
                
                // 添加方块边框
                nextCtx.strokeStyle = '#000';
                nextCtx.strokeRect((x + offsetX) * BLOCK_SIZE, 
                                   (y + offsetY) * BLOCK_SIZE, 
                                   BLOCK_SIZE, BLOCK_SIZE);
            }
        });
    });
}

// 主绘制函数
function draw() {
    drawBoard();
    drawPlayer();
}

// 游戏更新循环
function update(time = 0) {
    const deltaTime = time - lastTime;
    lastTime = time;

    if (!paused && !gameOver) {
        dropCounter += deltaTime;
        if (dropCounter > dropInterval) {
            playerDrop();
        }
    }

    draw();
    
    if (!gameOver) {
        requestAnimationFrame(update);
    } else {
        // 显示游戏结束信息
        ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
        ctx.fillRect(0, canvas.height / 2 - 30, canvas.width, 60);
        
        ctx.font = '24px Arial';
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.fillText('游戏结束!', canvas.width / 2, canvas.height / 2 + 10);
    }
}

// 暂停/继续游戏
function togglePause() {
    if (gameOver) return;
    paused = !paused;
    startBtn.textContent = paused ? '继续' : '暂停';
}

// 重置游戏
function resetGame() {
    // 重置游戏状态
    createBoard();
    score = 0;
    level = 1;
    lines = 0;
    gameOver = false;
    paused = false;
    dropInterval = 1000;
    
    // 更新UI
    updateScore();
    startBtn.textContent = '暂停';
    
    // 重置玩家
    resetPlayer();
}

// 启动游戏
window.onload = init;