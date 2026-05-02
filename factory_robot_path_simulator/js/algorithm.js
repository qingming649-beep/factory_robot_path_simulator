class Node {
    constructor(x, y, walkable = true) {
        this.x = x;
        this.y = y;
        this.walkable = walkable;
        this.g = 0;
        this.h = 0;
        this.f = 0;
        this.parent = null;
    }
}

class PathFinder {
    constructor(cols, rows) {
        this.cols = cols;
        this.rows = rows;
        this.grid = [];
        this.exploredNodes = [];
    }

    initGrid() {
        this.grid = [];
        for (let y = 0; y < this.rows; y++) {
            this.grid[y] = [];
            for (let x = 0; x < this.cols; x++) {
                this.grid[y][x] = new Node(x, y, true);
            }
        }

        for (let x = 0; x < this.cols; x++) {
            this.grid[0][x].walkable = false;
            this.grid[this.rows - 1][x].walkable = false;
        }
        for (let y = 0; y < this.rows; y++) {
            this.grid[y][0].walkable = false;
            this.grid[y][this.cols - 1].walkable = false;
        }
    }

    setWalkable(x, y, walkable) {
        if (x >= 0 && x < this.cols && y >= 0 && y < this.rows) {
            this.grid[y][x].walkable = walkable;
            return true;
        }
        return false;
    }

    isWalkable(x, y) {
        if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) {
            return false;
        }
        return this.grid[y][x].walkable;
    }

    isObstacle(x, y) {
        return !this.isWalkable(x, y);
    }

    heuristic(a, b) {
        return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    }

    getNeighbors(node) {
        const neighbors = [];
        const dirs = [
            { x: 0, y: -1 },
            { x: 1, y: 0 },
            { x: 0, y: 1 },
            { x: -1, y: 0 }
        ];

        for (const dir of dirs) {
            const nx = node.x + dir.x;
            const ny = node.y + dir.y;

            if (nx >= 0 && nx < this.cols && ny >= 0 && ny < this.rows) {
                if (this.grid[ny][nx].walkable) {
                    neighbors.push(this.grid[ny][nx]);
                }
            }
        }

        return neighbors;
    }

    validatePath(path) {
        if (!path || path.length === 0) {
            return false;
        }

        for (const point of path) {
            if (!this.isWalkable(point.x, point.y)) {
                console.error(`路径验证失败: (${point.x}, ${point.y}) 是障碍物`);
                return false;
            }
        }

        for (let i = 1; i < path.length; i++) {
            const prev = path[i - 1];
            const curr = path[i];
            const dx = Math.abs(curr.x - prev.x);
            const dy = Math.abs(curr.y - prev.y);
            if (dx + dy !== 1) {
                console.error(`路径验证失败: 从 (${prev.x}, ${prev.y}) 到 (${curr.x}, ${curr.y}) 不是相邻移动`);
                return false;
            }
        }

        return true;
    }

    findPath(startX, startY, endX, endY) {
        const startTime = performance.now();
        this.exploredNodes = [];

        if (!this.isWalkable(startX, startY)) {
            console.error(`起点 (${startX}, ${startY}) 不可通行！`);
            return {
                path: [],
                explored: [],
                time: 0,
                error: '起点被障碍物阻挡'
            };
        }

        if (!this.isWalkable(endX, endY)) {
            console.error(`终点 (${endX}, ${endY}) 不可通行！`);
            return {
                path: [],
                explored: [],
                time: 0,
                error: '终点被障碍物阻挡'
            };
        }

        if (startX === endX && startY === endY) {
            return {
                path: [{ x: startX, y: startY }],
                explored: [],
                time: 0,
                error: null
            };
        }

        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                this.grid[y][x].g = 0;
                this.grid[y][x].h = 0;
                this.grid[y][x].f = 0;
                this.grid[y][x].parent = null;
            }
        }

        const openSet = [];
        const closedSet = new Set();

        const startNode = this.grid[startY][startX];
        const endNode = this.grid[endY][endX];

        openSet.push(startNode);

        while (openSet.length > 0) {
            openSet.sort((a, b) => a.f - b.f);
            const current = openSet.shift();

            if (current === endNode) {
                const pathResult = [];
                let node = current;
                while (node) {
                    pathResult.unshift({ x: node.x, y: node.y });
                    node = node.parent;
                }

                const isValid = this.validatePath(pathResult);
                if (!isValid) {
                    console.error('生成的路径无效！');
                    return {
                        path: [],
                        explored: this.exploredNodes,
                        time: performance.now() - startTime,
                        error: '生成的路径无效'
                    };
                }

                return {
                    path: pathResult,
                    explored: this.exploredNodes,
                    time: performance.now() - startTime,
                    error: null
                };
            }

            closedSet.add(`${current.x},${current.y}`);
            this.exploredNodes.push({ x: current.x, y: current.y });

            const neighbors = this.getNeighbors(current);

            for (const neighbor of neighbors) {
                if (closedSet.has(`${neighbor.x},${neighbor.y}`)) {
                    continue;
                }

                const tentativeG = current.g + 1;

                if (!openSet.includes(neighbor)) {
                    openSet.push(neighbor);
                } else if (tentativeG >= neighbor.g) {
                    continue;
                }

                neighbor.g = tentativeG;
                neighbor.h = this.heuristic(neighbor, endNode);
                neighbor.f = neighbor.g + neighbor.h;
                neighbor.parent = current;
            }
        }

        return {
            path: [],
            explored: this.exploredNodes,
            time: performance.now() - startTime,
            error: '无可达路径'
        };
    }
}

window.PathFinder = PathFinder;
