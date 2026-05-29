// --- DOM Elements ---
const boardContainer = document.getElementById('gameBoardContainer');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const winnerMessage = document.getElementById('winnerMessage');
const restartBtn = document.getElementById('restartBtn');
const infoPanel = document.getElementById('infoPanel');
const rulesHint = document.getElementById('rulesHint');

const btnClassic = document.getElementById('btnClassic');
const btnUltimate = document.getElementById('btnUltimate');
const btnPvp = document.getElementById('btnPvp');
const btnPvc = document.getElementById('btnPvc');
const diffSelector = document.getElementById('diffSelector');
const btnEasy = document.getElementById('btnEasy');
const btnHard = document.getElementById('btnHard');

const scoreCardX = document.getElementById('scoreCardX');
const scoreCardO = document.getElementById('scoreCardO');
const scoreCardTies = document.getElementById('scoreCardTies');
const scoreTies = document.getElementById('scoreTies');
const nameO = document.getElementById('nameO');

// --- Global Settings ---
let gameType = 'ultimate'; // 'classic' or 'ultimate'
let isPvC = false;
let isHardMode = false;

// --- Game State (Shared) ---
let currentPlayer = 'X';
let gameActive = true;
let classicScores = { Ties: 0 };

// --- Game State (Classic) ---
let classicBoard = ['', '', '', '', '', '', '', '', ''];

// --- Game State (Ultimate) ---
let macroBoardState = Array(9).fill('');
let microBoardStates = Array(9).fill(null).map(() => Array(9).fill(''));
let requiredMacroIndex = -1;

const WIN_COMBOS = [
    [0,1,2], [3,4,5], [6,7,8], // Rows
    [0,3,6], [1,4,7], [2,5,8], // Cols
    [0,4,8], [2,4,6]           // Diagonals
];

// --- Setup Listeners ---
btnClassic.addEventListener('click', () => setGameType('classic'));
btnUltimate.addEventListener('click', () => setGameType('ultimate'));
btnPvp.addEventListener('click', () => setMode('pvp'));
btnPvc.addEventListener('click', () => setMode('pvc'));
btnEasy.addEventListener('click', () => setDifficulty('easy'));
btnHard.addEventListener('click', () => setDifficulty('hard'));
restartBtn.addEventListener('click', initGame);

function setGameType(type) {
    gameType = type;
    if (type === 'classic') {
        btnClassic.classList.add('active');
        btnUltimate.classList.remove('active');
        rulesHint.innerHTML = "<strong>Classic Rule:</strong> Get 3 in a row to win!";
        scoreCardTies.classList.remove('hidden'); // Show ties in classic
        if (isPvC) diffSelector.classList.remove('hidden');
    } else {
        btnUltimate.classList.add('active');
        btnClassic.classList.remove('active');
        rulesHint.innerHTML = "<strong>Ultimate Rule:</strong> Your move dictates where your opponent must play next!";
        scoreCardTies.classList.add('hidden'); // Hide ties for ultimate for cleaner UI
        diffSelector.classList.add('hidden'); // Ultimate has its own AI
    }
    initGame();
}

function setMode(mode) {
    if (mode === 'pvp') {
        isPvC = false;
        btnPvp.classList.add('active');
        btnPvc.classList.remove('active');
        diffSelector.classList.add('hidden');
        nameO.innerText = 'Player O';
    } else {
        isPvC = true;
        btnPvc.classList.add('active');
        btnPvp.classList.remove('active');
        if (gameType === 'classic') diffSelector.classList.remove('hidden');
        nameO.innerText = 'CPU O';
    }
    initGame();
}

function setDifficulty(diff) {
    if (diff === 'easy') {
        isHardMode = false;
        btnEasy.classList.add('active');
        btnHard.classList.remove('active');
    } else {
        isHardMode = true;
        btnHard.classList.add('active');
        btnEasy.classList.remove('active');
    }
    if (gameType === 'classic' && isPvC) initGame();
}

// --- Initialization ---
function initGame() {
    currentPlayer = 'X';
    gameActive = true;
    gameOverOverlay.classList.add('hidden');
    
    // Clear out any old dynamically created boards
    const oldClassic = document.getElementById('classicBoard');
    const oldMacro = document.getElementById('macroBoard');
    if (oldClassic) boardContainer.removeChild(oldClassic);
    if (oldMacro) boardContainer.removeChild(oldMacro);
    
    if (gameType === 'classic') {
        classicBoard = ['', '', '', '', '', '', '', '', ''];
        buildClassicBoard();
    } else {
        macroBoardState = Array(9).fill('');
        microBoardStates = Array(9).fill(null).map(() => Array(9).fill(''));
        requiredMacroIndex = -1;
        buildUltimateBoard();
    }
    
    updateUI();
}

// --- Classic Engine ---
function buildClassicBoard() {
    const boardEl = document.createElement('div');
    boardEl.className = 'classic-board';
    boardEl.id = 'classicBoard';
    for (let i = 0; i < 9; i++) {
        const cellEl = document.createElement('div');
        cellEl.className = 'classic-cell';
        cellEl.dataset.index = i;
        cellEl.addEventListener('click', () => handleClassicClick(i, cellEl));
        boardEl.appendChild(cellEl);
    }
    // We insert it before the gameOverOverlay so the overlay can cover it
    boardContainer.insertBefore(boardEl, gameOverOverlay);
}

function handleClassicClick(index, cellEl) {
    if (!gameActive || classicBoard[index] !== '') return;
    if (isPvC && currentPlayer === 'O') return; // Block CPU turn
    
    makeClassicMove(index, currentPlayer, cellEl);
}

function makeClassicMove(index, player, cellEl) {
    classicBoard[index] = player;
    cellEl.innerText = player;
    cellEl.classList.add(player.toLowerCase());
    
    if (checkClassicWinOrDraw()) return;
    
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    updateUI();
    
    if (isPvC && currentPlayer === 'O' && gameActive) {
        setTimeout(makeClassicComputerMove, 400);
    }
}

function checkClassicWinOrDraw() {
    let won = false;
    let winCells = [];
    for (let combo of WIN_COMBOS) {
        const [a, b, c] = combo;
        if (classicBoard[a] && classicBoard[a] === classicBoard[b] && classicBoard[a] === classicBoard[c]) {
            won = true; winCells = combo; break;
        }
    }
    
    if (won) {
        const cells = document.querySelectorAll('.classic-cell');
        winCells.forEach(i => cells[i].classList.add('winning-cell'));
        handleWin(currentPlayer);
        return true;
    }
    if (!classicBoard.includes('')) {
        classicScores.Ties++;
        scoreTies.innerText = classicScores.Ties;
        handleWin('T');
        return true;
    }
    return false;
}

function makeClassicComputerMove() {
    if (!gameActive) return;
    let bestMove;
    if (!isHardMode) {
        const avail = classicBoard.map((v, i) => v === '' ? i : null).filter(v => v !== null);
        bestMove = avail[Math.floor(Math.random() * avail.length)];
    } else {
        bestMove = minimax(classicBoard, 'O').index;
    }
    const cellEl = document.querySelector(`.classic-cell[data-index='${bestMove}']`);
    makeClassicMove(bestMove, 'O', cellEl);
}

function minimax(newBoard, player) {
    const avail = newBoard.map((v, i) => v === '' ? i : null).filter(v => v !== null);
    
    if (checkWinState(newBoard, 'X')) return { score: -10 };
    else if (checkWinState(newBoard, 'O')) return { score: 10 };
    else if (avail.length === 0) return { score: 0 };
    
    const moves = [];
    for (let i = 0; i < avail.length; i++) {
        const move = { index: avail[i] };
        newBoard[avail[i]] = player;
        
        if (player === 'O') move.score = minimax(newBoard, 'X').score;
        else move.score = minimax(newBoard, 'O').score;
        
        newBoard[avail[i]] = '';
        moves.push(move);
    }
    
    let bestMove, bestScore = player === 'O' ? -10000 : 10000;
    for (let i = 0; i < moves.length; i++) {
        if (player === 'O') {
            if (moves[i].score > bestScore) { bestScore = moves[i].score; bestMove = i; }
        } else {
            if (moves[i].score < bestScore) { bestScore = moves[i].score; bestMove = i; }
        }
    }
    return moves[bestMove];
}
function checkWinState(board, player) {
    for (let combo of WIN_COMBOS) {
        if (board[combo[0]] === player && board[combo[1]] === player && board[combo[2]] === player) return true;
    }
    return false;
}

// --- Ultimate Engine ---
function buildUltimateBoard() {
    const macroEl = document.createElement('div');
    macroEl.className = 'macro-board';
    macroEl.id = 'macroBoard';
    
    for (let i = 0; i < 9; i++) {
        const microEl = document.createElement('div');
        microEl.className = 'micro-board';
        microEl.dataset.macro = i;
        for (let j = 0; j < 9; j++) {
            const cellEl = document.createElement('div');
            cellEl.className = 'micro-cell';
            cellEl.dataset.macro = i;
            cellEl.dataset.micro = j;
            cellEl.addEventListener('click', () => handleUltimateClick(i, j));
            microEl.appendChild(cellEl);
        }
        macroEl.appendChild(microEl);
    }
    // We insert it before the gameOverOverlay so the overlay can cover it
    boardContainer.insertBefore(macroEl, gameOverOverlay);
}

function handleUltimateClick(macroIdx, microIdx) {
    if (!gameActive) return;
    if (isPvC && currentPlayer === 'O') return;
    if (macroBoardState[macroIdx] !== '') return;
    if (microBoardStates[macroIdx][microIdx] !== '') return;
    if (requiredMacroIndex !== -1 && requiredMacroIndex !== macroIdx) return;
    
    makeUltimateMove(macroIdx, microIdx, currentPlayer);
}

function makeUltimateMove(macroIdx, microIdx, player) {
    microBoardStates[macroIdx][microIdx] = player;
    
    const macroBoardEl = document.getElementById('macroBoard');
    const boardEl = macroBoardEl.children[macroIdx];
    const cellEl = boardEl.children[microIdx];
    cellEl.innerText = player;
    cellEl.classList.add(player.toLowerCase());
    
    checkMicroBoardWin(macroIdx, player, boardEl);
    
    if (macroBoardState[microIdx] !== '') requiredMacroIndex = -1;
    else requiredMacroIndex = microIdx;
    
    if (checkUltimateWinOrDraw()) return;
    
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    updateUI();
    
    if (isPvC && currentPlayer === 'O' && gameActive) {
        setTimeout(makeUltimateComputerMove, 600);
    }
}

function checkMicroBoardWin(macroIdx, player, boardEl) {
    const board = microBoardStates[macroIdx];
    let won = false;
    for (let combo of WIN_COMBOS) {
        if (board[combo[0]] === player && board[combo[1]] === player && board[combo[2]] === player) { won = true; break; }
    }
    if (won) {
        macroBoardState[macroIdx] = player;
        boardEl.classList.add(`won-${player.toLowerCase()}`);
    } else if (!board.includes('')) {
        macroBoardState[macroIdx] = 'T';
        boardEl.classList.add('won-tie');
    }
}

function checkUltimateWinOrDraw() {
    let won = false;
    for (let combo of WIN_COMBOS) {
        const [a, b, c] = combo;
        if (macroBoardState[a] && macroBoardState[a] !== 'T' && 
            macroBoardState[a] === macroBoardState[b] && macroBoardState[a] === macroBoardState[c]) {
            won = true; break;
        }
    }
    if (won) { handleWin(currentPlayer); return true; }
    if (!macroBoardState.includes('')) { handleWin('T'); return true; }
    return false;
}

function makeUltimateComputerMove() {
    if (!gameActive) return;
    let targetMacro = requiredMacroIndex;
    
    if (targetMacro === -1) {
        const availMacros = macroBoardState.map((s, i) => s === '' ? i : null).filter(i => i !== null);
        let bestMacro = -1;
        for (let idx of availMacros) { macroBoardState[idx] = 'O'; if (checkMacroBoardWinSim()) bestMacro = idx; macroBoardState[idx] = ''; }
        if (bestMacro === -1) {
            for (let idx of availMacros) { macroBoardState[idx] = 'X'; if (checkMacroBoardWinSim()) bestMacro = idx; macroBoardState[idx] = ''; }
        }
        if (bestMacro === -1) {
            if (availMacros.includes(4)) bestMacro = 4;
            else bestMacro = availMacros[Math.floor(Math.random() * availMacros.length)];
        }
        targetMacro = bestMacro;
    }
    
    const board = microBoardStates[targetMacro];
    const availMicros = board.map((s, i) => s === '' ? i : null).filter(i => i !== null);
    
    let chosenMicro = findUltimateWinningMove(board, 'O');
    if (chosenMicro === null) chosenMicro = findUltimateWinningMove(board, 'X');
    if (chosenMicro === null) {
        if (availMicros.includes(4)) chosenMicro = 4;
        else {
            const corners = [0,2,6,8].filter(c => availMicros.includes(c));
            if (corners.length > 0) chosenMicro = corners[Math.floor(Math.random() * corners.length)];
            else chosenMicro = availMicros[Math.floor(Math.random() * availMicros.length)];
        }
    }
    makeUltimateMove(targetMacro, chosenMicro, 'O');
}

function findUltimateWinningMove(board, player) {
    for (let combo of WIN_COMBOS) {
        let pCount = 0, emptyCount = 0, emptyIdx = -1;
        for (let idx of combo) {
            if (board[idx] === player) pCount++;
            else if (board[idx] === '') { emptyCount++; emptyIdx = idx; }
        }
        if (pCount === 2 && emptyCount === 1) return emptyIdx;
    }
    return null;
}

function checkMacroBoardWinSim() {
    for (let combo of WIN_COMBOS) {
        const [a, b, c] = combo;
        if (macroBoardState[a] && macroBoardState[a] !== 'T' && 
            macroBoardState[a] === macroBoardState[b] && macroBoardState[a] === macroBoardState[c]) return true;
    }
    return false;
}

// --- Shared UI Updates ---
function handleWin(winner) {
    gameActive = false;
    if (winner === 'T') {
        winnerMessage.innerText = gameType === 'classic' ? "It's a Tie!" : "Ultimate Tie!";
        winnerMessage.className = 'winner-tie';
    } else {
        winnerMessage.innerText = isPvC && winner === 'O' ? "CPU Wins!" : `Player ${winner} Wins!`;
        winnerMessage.className = `winner-${winner.toLowerCase()}`;
    }
    
    if (gameType === 'ultimate') {
        const macroBoardEl = document.getElementById('macroBoard');
        Array.from(macroBoardEl.children).forEach(b => { b.classList.remove('active-zone', 'inactive-zone'); });
    }
    
    infoPanel.innerText = "Game Over!";
    infoPanel.style.borderLeftColor = 'transparent';
    setTimeout(() => gameOverOverlay.classList.remove('hidden'), 800);
}

function updateUI() {
    if (!gameActive) return;
    
    if (currentPlayer === 'X') {
        scoreCardX.classList.add('active-turn');
        scoreCardO.classList.remove('active-turn');
        infoPanel.style.borderLeftColor = 'var(--accent-x)';
    } else {
        scoreCardO.classList.add('active-turn');
        scoreCardX.classList.remove('active-turn');
        infoPanel.style.borderLeftColor = 'var(--accent-o)';
    }
    
    if (gameType === 'classic') {
        infoPanel.innerText = `Player ${currentPlayer}'s Turn.`;
    } else {
        const macroBoardEl = document.getElementById('macroBoard');
        const boards = Array.from(macroBoardEl.children);
        let msg = `Player ${currentPlayer}'s Turn. `;
        if (requiredMacroIndex === -1) {
            msg += "Play in ANY available board!";
            boards.forEach((b, idx) => {
                if (macroBoardState[idx] === '') { b.classList.add('active-zone'); b.classList.remove('inactive-zone'); }
                else { b.classList.remove('active-zone'); b.classList.add('inactive-zone'); }
            });
        } else {
            msg += "You must play in the highlighted board.";
            boards.forEach((b, idx) => {
                if (idx === requiredMacroIndex) { b.classList.add('active-zone'); b.classList.remove('inactive-zone'); }
                else { b.classList.remove('active-zone'); b.classList.add('inactive-zone'); }
            });
        }
        infoPanel.innerText = msg;
    }
}

// Start app
initGame();