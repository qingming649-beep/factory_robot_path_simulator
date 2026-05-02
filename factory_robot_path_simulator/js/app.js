const COLS = 20;
const ROWS = 15;
const CELL_SIZE = 40;

class RobotSimulator {
    constructor() {
        this.canvas = document.getElementById('gridCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.speedSlider = document.getElementById('speed-slider');
        this.speedValue = document.getElementById('speed-value');
        this.statusMessage = document.getElementById('status-message');

        this.pathFinder = new PathFinder(COLS, ROWS);
        
        this.start = { x: 2, y: 2 };
        this.end = { x: COLS - 3, y: ROWS - 3 };
        
        this.currentMode = 'obstacle';
        this.isMouseDown = false;
        
        this.path = [];
        this.exploredNodes = [];
        this.robotPosition = null;
        this.pathIndex = 0;
        this.isAnimating = false;
        this.animationSpeed = 10;

        this.speedMap = { 1: 20, 2: 15, 3: 10, 4: 5, 5: 2 };
        this.speedLabels = { 1: '慢速', 2: '较慢', 3: '中速', 4: '较快', 5: '快速' };

        this.init();
    }

    init() {
        this.pathFinder.initGrid();
        this.bindEvents();
        this.draw();
        this.showStatus('欢迎使用工厂机器人路径规划模拟器！', 'info');
    }

    bindEvents() {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', () => this.handleMouseUp());
        this.canvas.addEventListener('mouseleave', () => this.handleMouseUp());

        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => this.handleModeChange(btn));
        });

        document.getElementById('btn-plan').addEventListener('click', () => this.planPath());
        document.getElementById('btn-animate').addEventListener('click', () => this.startAnimation());
        document.getElementById('btn-stop').addEventListener('click', () => this.stopAnimation());
        document.getElementById('btn-clear').addEventListener('click', () => this.clearObstacles());
        document.getElementById('btn-reset').addEventListener('click', () => this.resetMap());
        document.getElementById('btn-preset1').addEventListener('click', () => this.loadPreset1());
        document.getElementById('btn-preset2').addEventListener('click', () => this.loadPreset2());

        this.speedSlider.addEventListener('input', () => this.handleSpeedChange());
    }

    isStartPosition(x, y) {
        return x === this.start.x && y === this.start.y;
    }

    isEndPosition(x, y) {
        return x === this.end.x && y === this.end.y;
    }

    isProtectedPosition(x, y) {
        return this.isStartPosition(x, y) || this.isEndPosition(x, y);
    }

    isValidPosition(x, y) {
        return x >= 0 && x < COLS && y >= 0 && y < ROWS;
    }

    isBoundaryPosition(x, y) {
        return x === 0 || x === COLS - 1 || y === 0 || y === ROWS - 1;
    }

    canPlaceObstacle(x, y) {
        return this.isValidPosition(x, y) && 
               !this.isBoundaryPosition(x, y) && 
               !this.isProtectedPosition(x, y);
    }

    clearPathData() {
        this.path = [];
        this.exploredNodes = [];
        this.robotPosition = null;
        this.pathIndex = 0;
        this.updateInfoDisplay();
    }

    handleMouseDown(e) {
        this.isMouseDown = true;
        const pos = this.getGridPos(e);
        this.handleCellInteraction(pos.x, pos.y);
    }

    handleMouseMove(e) {
        if (this.isMouseDown && (this.currentMode === 'obstacle' || this.currentMode === 'eraser')) {
            const pos = this.getGridPos(e);
            this.handleCellInteraction(pos.x, pos.y);
        }
    }

    handleMouseUp() {
        this.isMouseDown = false;
    }

    handleModeChange(btn) {
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentMode = btn.dataset.mode;
        this.showStatus('已切换到: ' + btn.textContent.trim(), 'info');
    }

    handleSpeedChange() {
        const value = parseInt(this.speedSlider.value);
        this.animationSpeed = this.speedMap[value];
        this.speedValue.textContent = this.speedLabels[value];
    }

    getGridPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = Math.floor((e.clientX - rect.left) / CELL_SIZE);
        const y = Math.floor((e.clientY - rect.top) / CELL_SIZE);
        return { x, y };
    }

    handleCellInteraction(x, y) {
        if (!this.isValidPosition(x, y)) return;
        
        if (this.isBoundaryPosition(x, y)) {
            return;
        }

        if (this.isAnimating) {
            this.stopAnimation();
        }

        switch (this.currentMode) {
            case 'obstacle':
                if (this.canPlaceObstacle(x, y)) {
                    this.pathFinder.setWalkable(x, y, false);
                } else if (this.isProtectedPosition(x, y)) {
                    this.showStatus('不能在起点或终点位置放置障碍物！', 'error');
                    return;
                }
                break;
                
            case 'start':
                if (this.pathFinder.isWalkable(x, y)) {
                    this.start = { x, y };
                } else if (this.isEndPosition(x, y)) {
                    this.showStatus('起点不能与终点重合！', 'error');
                    return;
                } else {
                    this.showStatus('不能在障碍物位置设置起点！', 'error');
                    return;
                }
                break;
                
            case 'end':
                if (this.pathFinder.isWalkable(x, y)) {
                    this.end = { x, y };
                } else if (this.isStartPosition(x, y)) {
                    this.showStatus('终点不能与起点重合！', 'error');
                    return;
                } else {
                    this.showStatus('不能在障碍物位置设置终点！', 'error');
                    return;
                }
                break;
                
            case 'eraser':
                if (!this.isBoundaryPosition(x, y) && !this.isProtectedPosition(x, y)) {
                    this.pathFinder.setWalkable(x, y, true);
                }
                break;
        }

        this.clearPathData();
        this.draw();
    }

    planPath() {
        if (this.isAnimating) {
            this.stopAnimation();
        }

        this.clearPathData();

        if (!this.pathFinder.isWalkable(this.start.x, this.start.y)) {
            this.showStatus('错误：起点被障碍物阻挡！请重新设置起点。', 'error');
            return;
        }

        if (!this.pathFinder.isWalkable(this.end.x, this.end.y)) {
            this.showStatus('错误：终点被障碍物阻挡！请重新设置终点。', 'error');
            return;
        }

        this.showStatus('正在规划路径...', 'info');

        setTimeout(() => {
            const result = this.pathFinder.findPath(
                this.start.x, 
                this.start.y, 
                this.end.x, 
                this.end.y
            );
            
            this.path = result.path;
            this.exploredNodes = result.explored;

            if (result.error) {
                document.getElementById('path-length').textContent = '无';
                document.getElementById('explored-nodes').textContent = result.explored.length + ' 个';
                document.getElementById('compute-time').textContent = result.time.toFixed(2) + ' ms';
                this.showStatus(result.error + '！请调整障碍物位置', 'error');
            } else if (this.path.length > 0) {
                document.getElementById('path-length').textContent = this.path.length + ' 步';
                document.getElementById('explored-nodes').textContent = result.explored.length + ' 个';
                document.getElementById('compute-time').textContent = result.time.toFixed(2) + ' ms';
                this.showStatus('路径规划成功！找到 ' + this.path.length + ' 步路径', 'success');
            }

            this.draw();
        }, 100);
    }

    startAnimation() {
        if (this.path.length === 0) {
            this.showStatus('请先规划路径！', 'error');
            return;
        }

        if (!this.pathFinder.validatePath(this.path)) {
            this.showStatus('路径已无效！障碍物可能已更改，请重新规划路径。', 'error');
            this.clearPathData();
            this.draw();
            return;
        }

        if (this.isAnimating) {
            return;
        }

        this.isAnimating = true;
        this.pathIndex = 0;
        this.robotPosition = { x: this.path[0].x, y: this.path[0].y };
        
        this.showStatus('机器人正在移动...', 'info');
        
        this.animationStep();
    }

    animationStep() {
        if (!this.isAnimating || this.pathIndex >= this.path.length) {
            this.isAnimating = false;
            if (this.pathIndex >= this.path.length) {
                this.showStatus('机器人已到达终点！', 'success');
            }
            return;
        }

        this.robotPosition = {
            x: this.path[this.pathIndex].x,
            y: this.path[this.pathIndex].y
        };
        
        this.pathIndex++;
        this.draw();

        setTimeout(() => this.animationStep(), this.animationSpeed * 50);
    }

    stopAnimation() {
        this.isAnimating = false;
        this.showStatus('动画已停止', 'info');
    }

    clearObstacles() {
        if (this.isAnimating) {
            this.stopAnimation();
        }

        for (let y = 1; y < ROWS - 1; y++) {
            for (let x = 1; x < COLS - 1; x++) {
                if (!this.isProtectedPosition(x, y)) {
                    this.pathFinder.setWalkable(x, y, true);
                }
            }
        }

        this.clearPathData();
        this.showStatus('障碍物已清除', 'info');
        this.draw();
    }

    resetMap() {
        if (this.isAnimating) {
            this.stopAnimation();
        }

        this.pathFinder.initGrid();
        this.start = { x: 2, y: 2 };
        this.end = { x: COLS - 3, y: ROWS - 3 };
        this.clearPathData();
        this.showStatus('地图已重置', 'info');
        this.draw();
    }

    addObstacleSafely(x, y) {
        if (this.canPlaceObstacle(x, y)) {
            this.pathFinder.setWalkable(x, y, false);
            return true;
        }
        return false;
    }

    loadPreset1() {
        this.resetMap();

        const obstacles = [
            { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 5, y: 4 },
            { x: 5, y: 5 }, { x: 5, y: 6 },
            { x: 10, y: 4 }, { x: 10, y: 5 }, { x: 10, y: 6 },
            { x: 10, y: 7 }, { x: 10, y: 8 }, { x: 10, y: 9 },
            { x: 14, y: 2 }, { x: 14, y: 3 }, { x: 14, y: 4 },
            { x: 14, y: 5 },
            { x: 3, y: 8 }, { x: 4, y: 8 }, { x: 5, y: 8 },
            { x: 6, y: 8 }, { x: 7, y: 8 },
            { x: 15, y: 10 }, { x: 15, y: 11 }, { x: 15, y: 12 }
        ];

        let skipped = 0;
        for (const obs of obstacles) {
            if (!this.addObstacleSafely(obs.x, obs.y)) {
                skipped++;
            }
        }

        if (skipped > 0) {
            this.showStatus(`已加载工厂布局 1（跳过了 ${skipped} 个受保护位置）`, 'info');
        } else {
            this.showStatus('已加载工厂布局 1', 'info');
        }
        this.draw();
    }

    loadPreset2() {
        this.resetMap();

        const obstacles = [
            { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 3 },
            { x: 4, y: 4 }, { x: 4, y: 5 },
            { x: 8, y: 3 }, { x: 8, y: 4 }, { x: 8, y: 5 },
            { x: 8, y: 6 }, { x: 8, y: 7 }, { x: 8, y: 8 },
            { x: 8, y: 9 }, { x: 8, y: 10 },
            { x: 12, y: 1 }, { x: 12, y: 2 }, { x: 12, y: 3 },
            { x: 12, y: 4 },
            { x: 12, y: 6 }, { x: 12, y: 7 }, { x: 12, y: 8 },
            { x: 16, y: 4 }, { x: 16, y: 5 }, { x: 16, y: 6 },
            { x: 16, y: 7 }, { x: 16, y: 8 }, { x: 16, y: 9 },
            { x: 16, y: 10 }, { x: 16, y: 11 }
        ];

        let skipped = 0;
        for (const obs of obstacles) {
            if (!this.addObstacleSafely(obs.x, obs.y)) {
                skipped++;
            }
        }

        if (skipped > 0) {
            this.showStatus(`已加载工厂布局 2（跳过了 ${skipped} 个受保护位置）`, 'info');
        } else {
            this.showStatus('已加载工厂布局 2', 'info');
        }
        this.draw();
    }

    updateInfoDisplay() {
        document.getElementById('path-length').textContent = '-';
        document.getElementById('explored-nodes').textContent = '-';
        document.getElementById('compute-time').textContent = '-';
    }

    showStatus(message, type) {
        this.statusMessage.textContent = message;
        this.statusMessage.className = 'status-message status-' + type;
        
        setTimeout(() => {
            this.statusMessage.className = 'status-message';
        }, 3000);
    }

    draw() {
        const ctx = this.ctx;
        
        ctx.fillStyle = '#0f0f23';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        
        for (let x = 0; x <= COLS; x++) {
            ctx.beginPath();
            ctx.moveTo(x * CELL_SIZE, 0);
            ctx.lineTo(x * CELL_SIZE, ROWS * CELL_SIZE);
            ctx.stroke();
        }
        
        for (let y = 0; y <= ROWS; y++) {
            ctx.beginPath();
            ctx.moveTo(0, y * CELL_SIZE);
            ctx.lineTo(COLS * CELL_SIZE, y * CELL_SIZE);
            ctx.stroke();
        }

        for (const node of this.exploredNodes) {
            ctx.fillStyle = 'rgba(255, 165, 0, 0.3)';
            ctx.fillRect(
                node.x * CELL_SIZE + 1,
                node.y * CELL_SIZE + 1,
                CELL_SIZE - 2,
                CELL_SIZE - 2
            );
        }

        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                const cell = this.pathFinder.grid[y][x];
                if (!cell.walkable) {
                    ctx.fillStyle = '#444';
                    ctx.fillRect(
                        x * CELL_SIZE + 1,
                        y * CELL_SIZE + 1,
                        CELL_SIZE - 2,
                        CELL_SIZE - 2
                    );
                    
                    ctx.strokeStyle = '#666';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(
                        x * CELL_SIZE + 2,
                        y * CELL_SIZE + 2,
                        CELL_SIZE - 4,
                        CELL_SIZE - 4
                    );
                }
            }
        }

        if (this.path.length > 0) {
            ctx.strokeStyle = '#00d2ff';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(
                this.path[0].x * CELL_SIZE + CELL_SIZE / 2,
                this.path[0].y * CELL_SIZE + CELL_SIZE / 2
            );
            
            for (let i = 1; i < this.path.length; i++) {
                ctx.lineTo(
                    this.path[i].x * CELL_SIZE + CELL_SIZE / 2,
                    this.path[i].y * CELL_SIZE + CELL_SIZE / 2
                );
            }
            ctx.stroke();

            for (const p of this.path) {
                ctx.fillStyle = 'rgba(0, 210, 255, 0.3)';
                ctx.fillRect(
                    p.x * CELL_SIZE + 4,
                    p.y * CELL_SIZE + 4,
                    CELL_SIZE - 8,
                    CELL_SIZE - 8
                );
            }
        }

        ctx.fillStyle = '#00ff88';
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(
            this.start.x * CELL_SIZE + CELL_SIZE / 2,
            this.start.y * CELL_SIZE + CELL_SIZE / 2,
            CELL_SIZE / 3,
            0,
            Math.PI * 2
        );
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#ff4444';
        ctx.shadowColor = '#ff4444';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(
            this.end.x * CELL_SIZE + CELL_SIZE / 2,
            this.end.y * CELL_SIZE + CELL_SIZE / 2,
            CELL_SIZE / 3,
            0,
            Math.PI * 2
        );
        ctx.fill();
        ctx.shadowBlur = 0;

        if (this.robotPosition) {
            ctx.fillStyle = '#00ffff';
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 15;
            
            const rx = this.robotPosition.x * CELL_SIZE + CELL_SIZE / 2;
            const ry = this.robotPosition.y * CELL_SIZE + CELL_SIZE / 2;
            
            ctx.beginPath();
            ctx.arc(rx, ry, CELL_SIZE / 2.5, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#003366';
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(rx, ry, CELL_SIZE / 4, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#00ffff';
            ctx.beginPath();
            ctx.arc(rx, ry, CELL_SIZE / 6, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.simulator = new RobotSimulator();
});
