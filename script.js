const gameBoard = document.getElementById('game-board');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');

const rows = 8;
const cols = 8;
const gemSize = 45;
const gemTypes = ['red', 'green', 'blue', 'yellow', 'purple', 'orange'];
const BOMB_TYPE = 'bomb';

let board = [];
let score = 0;
let timer = 60;
let timerInterval = null;
let isAnimating = false;

// Drag and Drop state
let draggedGem = null;
let startX = 0;
let startY = 0;

// #region 초기화 및 게임 시작
function createGem(row, col, type) {
    const gem = document.createElement('div');
    gem.classList.add('gem');
    gem.dataset.row = row;
    gem.dataset.col = col;
    gem.style.top = `${row * gemSize}px`;
    gem.style.left = `${col * gemSize}px`;
    setGemType(gem, type || getRandomType());
    gem.addEventListener('mousedown', onGemMouseDown);
    return gem;
}

function initializeBoard() {
    gameBoard.innerHTML = '';
    board = [];
    for (let row = 0; row < rows; row++) {
        board[row] = [];
        for (let col = 0; col < cols; col++) {
            const gem = createGem(row, col);
            board[row][col] = gem;
            gameBoard.appendChild(gem);
        }
    }
    checkInitialMatches();
    renderGemTypes();
}

function checkInitialMatches() {
    let matchesExist = true;
    while (matchesExist) {
        matchesExist = false;
        const initialMatches = checkForAllMatches(false);
        if (initialMatches.length > 0) {
            matchesExist = true;
            initialMatches.forEach(gem => {
                setGemType(gem, getRandomType());
            });
        }
    }
}

function startGame() {
    score = 0;
    timer = 60;
    scoreEl.textContent = score;
    timerEl.textContent = timer;
    isAnimating = false;
    initializeBoard();

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        timer--;
        timerEl.textContent = timer;
        if (timer <= 0) {
            clearInterval(timerInterval);
            alert('게임 종료! 최종 점수: ' + score);
            isAnimating = true; // Stop further moves
        }
    }, 1000);
}
// #endregion

// #region 드래그 앤 드롭 이벤트 핸들러
function onGemMouseDown(event) {
    if (isAnimating) return;
    draggedGem = event.target;
    
    if (getGemType(draggedGem) === BOMB_TYPE) {
        draggedGem = null;
        explodeBomb(parseInt(event.target.dataset.row), parseInt(event.target.dataset.col));
        return;
    }

    startX = event.clientX;
    startY = event.clientY;

    document.addEventListener('mousemove', onGemMouseMove);
    document.addEventListener('mouseup', onGemMouseUp);
}

function onGemMouseMove(event) {
    if (!draggedGem) return;

    const deltaX = event.clientX - startX;
    const deltaY = event.clientY - startY;
    let swapGem = null;

    if (Math.abs(deltaX) > gemSize * 0.4 || Math.abs(deltaY) > gemSize * 0.4) {
        const r = parseInt(draggedGem.dataset.row);
        const c = parseInt(draggedGem.dataset.col);

        if (Math.abs(deltaX) > Math.abs(deltaY)) { // Horizontal swap
            if (deltaX > 0 && c < cols - 1) swapGem = board[r][c + 1];
            else if (deltaX < 0 && c > 0) swapGem = board[r][c - 1];
        } else { // Vertical swap
            if (deltaY > 0 && r < rows - 1) swapGem = board[r + 1][c];
            else if (deltaY < 0 && r > 0) swapGem = board[r - 1][c];
        }
        
        // Clean up listeners immediately after identifying a valid swap direction
        document.removeEventListener('mousemove', onGemMouseMove);
        document.removeEventListener('mouseup', onGemMouseUp);

        if (swapGem) {
            swapAndCheck(draggedGem, swapGem);
        }
        draggedGem = null;
    }
}

function onGemMouseUp() {
    document.removeEventListener('mousemove', onGemMouseMove);
    document.removeEventListener('mouseup', onGemMouseUp);
    draggedGem = null;
}

async function swapAndCheck(gem1, gem2) {
    if (isAnimating) return;
    isAnimating = true;

    await swapGems(gem1, gem2);

    const matches = checkForAllMatches(true);
    if (matches.length > 0) {
        await handleMatches(matches);
    } else {
        await swapGems(gem1, gem2); // Swap back
    }
    isAnimating = false;
}

async function swapGems(gem1, gem2) {
    const r1 = parseInt(gem1.dataset.row), c1 = parseInt(gem1.dataset.col);
    const r2 = parseInt(gem2.dataset.row), c2 = parseInt(gem2.dataset.col);

    [board[r1][c1], board[r2][c2]] = [board[r2][c2], board[r1][c1]];
    [gem1.dataset.row, gem2.dataset.row] = [r2, r1];
    [gem1.dataset.col, gem2.dataset.col] = [c2, c1];

    renderBoardPositions();
    return new Promise(resolve => setTimeout(resolve, 300)); // Wait for CSS transition
}
// #endregion

// #region 매치 확인 및 처리
function checkForAllMatches(createBombs) {
    const allMatches = new Set();
    const bombCandidates = [];

    // Find horizontal matches
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols - 2; c++) {
            const gem = board[r][c];
            const type = getGemType(gem);
            if (type) {
                let match = [gem];
                for (let i = 1; c + i < cols; i++) {
                    const nextGem = board[r][c + i];
                    if (getGemType(nextGem) === type) {
                        match.push(nextGem);
                    } else {
                        break;
                    }
                }
                if (match.length >= 3) {
                    match.forEach(m => allMatches.add(m));
                    if (createBombs && match.length >= 4) bombCandidates.push({ gems: match, len: match.length });
                    c += match.length - 1;
                }
            }
        }
    }

    // Find vertical matches
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows - 2; r++) {
            const gem = board[r][c];
            const type = getGemType(gem);
            if (type) {
                let match = [gem];
                for (let i = 1; r + i < rows; i++) {
                    const nextGem = board[r + i][c];
                    if (getGemType(nextGem) === type) {
                        match.push(nextGem);
                    } else {
                        break;
                    }
                }
                if (match.length >= 3) {
                    match.forEach(m => allMatches.add(m));
                    if (createBombs && match.length >= 4) bombCandidates.push({ gems: match, len: match.length });
                    r += match.length - 1;
                }
            }
        }
    }
    
    // Find 2x2 matches
    for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
            const square = [board[r][c], board[r+1][c], board[r][c+1], board[r+1][c+1]];
            const type = getGemType(square[0]);
            if (type && square.every(g => getGemType(g) === type)) {
                square.forEach(g => allMatches.add(g));
                if (createBombs) bombCandidates.push({ gems: square, len: 4, special: 'square' });
            }
        }
    }

    // Find cross matches
    for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
            const cross = [board[r][c], board[r-1][c], board[r+1][c], board[r][c-1], board[r][c+1]];
            const type = getGemType(cross[0]);
            if (type && cross.every(g => getGemType(g) === type)) {
                cross.forEach(g => allMatches.add(g));
                if (createBombs) bombCandidates.push({ gems: cross, len: 5, special: 'cross' });
            }
        }
    }

    if (createBombs && bombCandidates.length > 0) {
        const bestCandidate = bombCandidates.sort((a, b) => b.len - a.len)[0];
        const centerGem = bestCandidate.special ? bestCandidate.gems[0] : bestCandidate.gems[Math.floor(bestCandidate.len / 2)];
        if (!allMatches.has(centerGem)) {
            // This can happen if the center gem is part of a different match that was cleared
        } else {
             setGemType(centerGem, BOMB_TYPE);
        }
    }

    return Array.from(allMatches);
}

async function handleMatches(matches) {
    isAnimating = true;
    score += matches.length;
    scoreEl.textContent = score;

    const gemsToRemove = new Set();
    matches.forEach(gem => {
        if (getGemType(gem) !== BOMB_TYPE) {
            gemsToRemove.add(gem);
        }
    });

    gemsToRemove.forEach(gem => gem.classList.add('removing'));
    renderGemTypes(); // Update bomb visuals

    await new Promise(resolve => setTimeout(resolve, 300));

    gemsToRemove.forEach(gem => {
        const r = parseInt(gem.dataset.row);
        const c = parseInt(gem.dataset.col);
        gem.remove();
        board[r][c] = null;
    });

    await refillBoard();
    
    const newMatches = checkForAllMatches(true);
    if (newMatches.length > 0) {
        await handleMatches(newMatches);
    }

    isAnimating = false;
}

async function explodeBomb(row, col) {
    if (isAnimating) return;
    isAnimating = true;

    const gemsToExplode = new Set();
    for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
        for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
            if(board[r][c]) gemsToExplode.add(board[r][c]);
        }
    }
    await handleMatches(Array.from(gemsToExplode));
    isAnimating = false;
}
// #endregion

// #region 보드 리필 및 렌더링
async function refillBoard() {
    for (let c = 0; c < cols; c++) {
        let emptyCount = 0;
        for (let r = rows - 1; r >= 0; r--) {
            if (board[r][c] === null) {
                emptyCount++;
            } else if (emptyCount > 0) {
                const gem = board[r][c];
                board[r + emptyCount][c] = gem;
                gem.dataset.row = r + emptyCount;
                board[r][c] = null;
            }
        }

        for (let r = 0; r < emptyCount; r++) {
            const newGem = createGem(r, c);
            board[r][c] = newGem;
            newGem.style.top = `-${(emptyCount - r) * gemSize}px`;
            gameBoard.appendChild(newGem);
        }
    }
    
    await new Promise(resolve => setTimeout(resolve, 50));
    renderBoardPositions();
    renderGemTypes();
    await new Promise(resolve => setTimeout(resolve, 300));
}

function renderBoardPositions() {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (board[r][c]) {
                const gem = board[r][c];
                gem.style.top = `${r * gemSize}px`;
                gem.style.left = `${c * gemSize}px`;
            }
        }
    }
}

function renderGemTypes() {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (board[r][c]) {
                const gem = board[r][c];
                const type = getGemType(gem);
                gem.classList.remove('removing');

                if (type === BOMB_TYPE) {
                    gem.style.background = 'black';
                    gem.innerHTML = '💣';
                    gem.style.fontSize = '30px';
                    gem.style.textAlign = 'center';
                    gem.style.lineHeight = `${gemSize}px`;
                } else if (type) {
                    gem.style.background = `radial-gradient(circle, ${getGemColor(type, 0.7)} 0%, ${getGemColor(type, 1)} 100%)`;
                    gem.innerHTML = '';
                } else {
                    // This case should ideally not happen if null board entries are handled correctly
                    gem.style.background = 'transparent';
                    gem.innerHTML = '';
                }
            }
        }
    }
}
// #endregion

// #region 유틸리티 함수
function getRandomType() {
    return gemTypes[Math.floor(Math.random() * gemTypes.length)];
}

function getGemType(gem) {
    return gem ? gem.dataset.type : null;
}

function setGemType(gem, type) {
    if (gem) {
        gem.dataset.type = type;
    }
}

function getGemColor(type, opacity = 1) {
    const colors = {
        red: `rgba(255, 77, 77, ${opacity})`,
        green: `rgba(77, 255, 77, ${opacity})`,
        blue: `rgba(77, 77, 255, ${opacity})`,
        yellow: `rgba(255, 255, 77, ${opacity})`,
        purple: `rgba(178, 77, 255, ${opacity})`,
        orange: `rgba(255, 153, 77, ${opacity})`,
    };
    return colors[type] || 'transparent';
}
// #endregion

startGame();