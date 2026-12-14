/* ============================================================
   Anonymous Collective — puzzles.js
   Mini games & word puzzles. Vanilla JS, no dependencies.
   ============================================================ */
(function () {
    'use strict';

    /* ================= Tabs ================= */
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.game-tab'));
    var panels = Array.prototype.slice.call(document.querySelectorAll('.game-panel'));

    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            tabs.forEach(function (t) {
                var active = t === tab;
                t.classList.toggle('active', active);
                t.setAttribute('aria-selected', active ? 'true' : 'false');
            });
            panels.forEach(function (p) {
                p.classList.toggle('active', p.id === tab.getAttribute('aria-controls'));
            });
        });
    });

    /* =====================================================
       GAME 1 — Word Search
       ===================================================== */
    (function wordSearch() {
        var gridEl = document.getElementById('ws-grid');
        var listEl = document.getElementById('ws-words');
        var statusEl = document.getElementById('ws-status');
        var newBtn = document.getElementById('ws-new');
        if (!gridEl || !listEl) { return; }

        var WORDS = [
            'ANONYMITY', 'COLLECTIVE', 'VENDETTA', 'FREEDOM',
            'SYMBOL', 'UNITY', 'MASK', 'VOICE'
        ];
        var SIZE = 12;
        var DIRS = [
            [0, 1], [1, 0], [1, 1], [1, -1],
            [0, -1], [-1, 0], [-1, -1], [-1, 1]
        ];

        var grid = [];          // 2D letters
        var placed = {};        // word -> array of "r-c" keys
        var found = {};         // word -> true
        var startCell = null;   // "r-c" of committed first tap
        var dragging = false;
        var previewCells = [];

        function key(r, c) { return r + '-' + c; }

        function shuffle(arr) {
            for (var i = arr.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
            }
            return arr;
        }

        function tryPlace(word) {
            for (var attempt = 0; attempt < 200; attempt++) {
                var d = DIRS[Math.floor(Math.random() * DIRS.length)];
                var r0 = Math.floor(Math.random() * SIZE);
                var c0 = Math.floor(Math.random() * SIZE);
                var rEnd = r0 + d[0] * (word.length - 1);
                var cEnd = c0 + d[1] * (word.length - 1);
                if (rEnd < 0 || rEnd >= SIZE || cEnd < 0 || cEnd >= SIZE) { continue; }

                var cells = [], ok = true;
                for (var i = 0; i < word.length; i++) {
                    var r = r0 + d[0] * i, c = c0 + d[1] * i;
                    var existing = grid[r][c];
                    if (existing && existing !== word[i]) { ok = false; break; }
                    cells.push(key(r, c));
                }
                if (!ok) { continue; }
                for (var j = 0; j < word.length; j++) {
                    grid[r0 + d[0] * j][c0 + d[1] * j] = word[j];
                }
                return cells;
            }
            return null;
        }

        function buildGrid() {
            grid = [];
            placed = {};
            found = {};
            for (var r = 0; r < SIZE; r++) {
                grid.push(new Array(SIZE).fill(''));
            }
            /* Retry the whole build if any word fails to place (rare overlaps) */
            for (var pass = 0; pass < 25; pass++) {
                grid = [];
                placed = {};
                for (var r0 = 0; r0 < SIZE; r0++) {
                    grid.push(new Array(SIZE).fill(''));
                }
                shuffle(WORDS.slice()).forEach(function (w) {
                    var cells = tryPlace(w);
                    if (cells) { placed[w] = cells; }
                });
                if (Object.keys(placed).length === WORDS.length) { break; }
            }
            var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
            for (var rr = 0; rr < SIZE; rr++) {
                for (var cc = 0; cc < SIZE; cc++) {
                    if (!grid[rr][cc]) {
                        grid[rr][cc] = letters[Math.floor(Math.random() * 26)];
                    }
                }
            }
        }

        function render() {
            gridEl.innerHTML = '';
            for (var r = 0; r < SIZE; r++) {
                for (var c = 0; c < SIZE; c++) {
                    var btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'ws-cell';
                    btn.dataset.key = key(r, c);
                    btn.textContent = grid[r][c];
                    btn.setAttribute('aria-label', 'Row ' + (r + 1) + ' column ' + (c + 1) + ', letter ' + grid[r][c]);
                    gridEl.appendChild(btn);
                }
            }
            listEl.innerHTML = '';
            WORDS.forEach(function (w) {
                var li = document.createElement('li');
                li.className = 'ws-word' + (found[w] ? ' found' : '');
                li.dataset.word = w;
                li.textContent = w;
                listEl.appendChild(li);
            });
            updateStatus();
        }

        function cellsBetween(a, b) {
            var pa = a.split('-').map(Number), pb = b.split('-').map(Number);
            var dr = pb[0] - pa[0], dc = pb[1] - pa[1];
            if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) { return null; }
            var steps = Math.max(Math.abs(dr), Math.abs(dc));
            var sr = dr === 0 ? 0 : dr / Math.abs(dr);
            var sc = dc === 0 ? 0 : dc / Math.abs(dc);
            var cells = [];
            for (var i = 0; i <= steps; i++) {
                cells.push(key(pa[0] + sr * i, pa[1] + sc * i));
            }
            return cells;
        }

        function clearPreview() {
            previewCells.forEach(function (k) {
                var el = gridEl.querySelector('[data-key="' + k + '"]');
                if (el) { el.classList.remove('selecting', 'start'); }
            });
            previewCells = [];
        }

        function showPreview(cells) {
            clearPreview();
            previewCells = cells || [];
            previewCells.forEach(function (k, i) {
                var el = gridEl.querySelector('[data-key="' + k + '"]');
                if (el) { el.classList.add(i === 0 ? 'start' : 'selecting'); }
            });
        }

        function attempt(cells) {
            if (!cells) { return; }
            var str = cells.map(function (k) {
                var p = k.split('-');
                return grid[Number(p[0])][Number(p[1])];
            }).join('');
            var rev = str.split('').reverse().join('');
            var hit = null;
            Object.keys(placed).forEach(function (w) {
                if (!found[w] && (w === str || w === rev)) { hit = w; }
            });
            if (hit) {
                found[hit] = true;
                cells.forEach(function (k) {
                    var el = gridEl.querySelector('[data-key="' + k + '"]');
                    if (el) { el.classList.add('found'); }
                });
                var li = listEl.querySelector('[data-word="' + hit + '"]');
                if (li) { li.classList.add('found'); }
            }
            updateStatus();
        }

        function allFound() {
            return WORDS.every(function (w) { return found[w] || !placed[w]; });
        }

        function updateStatus() {
            var count = Object.keys(found).length;
            var total = Object.keys(placed).length;
            if (total > 0 && count === total) {
                statusEl.textContent = 'All words found — well played, the collective salutes you.';
                statusEl.classList.add('win');
            } else {
                statusEl.textContent = count + ' of ' + total + ' words found. Tap a letter, then tap the last letter of the word.';
                statusEl.classList.remove('win');
            }
        }

        function newGame() {
            buildGrid();
            render();
            startCell = null;
            dragging = false;
            clearPreview();
        }

        /* Pointer interaction: drag across letters, or tap first + last */
        gridEl.addEventListener('pointerdown', function (e) {
            var cell = e.target.closest('.ws-cell');
            if (!cell) { return; }
            e.preventDefault();
            if (startCell && cell.dataset.key !== startCell) {
                attempt(cellsBetween(startCell, cell.dataset.key));
                startCell = null;
                clearPreview();
                return;
            }
            if (startCell && cell.dataset.key === startCell) {
                startCell = null;
                clearPreview();
                return;
            }
            dragging = true;
            startCell = cell.dataset.key;
            try { gridEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            showPreview([startCell]);
        });

        gridEl.addEventListener('pointermove', function (e) {
            if (!dragging) { return; }
            var el = document.elementFromPoint(e.clientX, e.clientY);
            var cell = el && el.closest ? el.closest('.ws-cell') : null;
            if (!cell) { return; }
            var cells = cellsBetween(startCell, cell.dataset.key);
            if (cells) { showPreview(cells); }
        });

        gridEl.addEventListener('pointerup', function () {
            if (!dragging) { return; }
            dragging = false;
            if (previewCells.length > 1) {
                attempt(previewCells.slice());
                startCell = null;
                clearPreview();
            }
            /* else: keep start selected — tap-the-last-letter flow */
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && startCell) {
                startCell = null;
                clearPreview();
            }
        });

        if (newBtn) { newBtn.addEventListener('click', newGame); }
        newGame();
    })();

    /* =====================================================
       GAME 2 — Word Scramble
       ===================================================== */
    (function scramble() {
        var tilesEl = document.getElementById('sc-tiles');
        var clueEl = document.getElementById('sc-clue');
        var inputEl = document.getElementById('sc-input');
        var checkBtn = document.getElementById('sc-check');
        var hintBtn = document.getElementById('sc-hint');
        var skipBtn = document.getElementById('sc-skip');
        var nextBtn = document.getElementById('sc-next');
        var scoreEl = document.getElementById('sc-score');
        var statusEl = document.getElementById('sc-status');
        if (!tilesEl || !inputEl) { return; }

        var WORDS = [
            { w: 'VENDETTA', clue: 'The graphic novel where the mask first appeared: V for ____.' },
            { w: 'ANONYMITY', clue: 'The state of keeping identity hidden.' },
            { w: 'COLLECTIVE', clue: 'Many individuals acting together as one group.' },
            { w: 'FREEDOM', clue: 'What free expression is built to protect.' },
            { w: 'SYMBOL', clue: 'A visible sign that stands for an idea.' },
            { w: 'UNITY', clue: 'Standing together as one.' },
            { w: 'MOORE', clue: 'Surname of the writer of V for Vendetta.' },
            { w: 'LLOYD', clue: 'Surname of the artist who designed the mask.' }
        ];

        var order = [], idx = -1, current = null, score = 0, solved = false;

        function shuffleStr(s) {
            var a = s.split('');
            for (var i = a.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var t = a[i]; a[i] = a[j]; a[j] = t;
            }
            /* make sure it is actually scrambled */
            if (a.join('') === s && s.length > 2) {
                var t2 = a[0]; a[0] = a[1]; a[1] = t2;
            }
            return a.join('');
        }

        function setStatus(msg, cls) {
            statusEl.textContent = msg;
            statusEl.className = 'game-status' + (cls ? ' ' + cls : '');
        }

        function updateScore() {
            scoreEl.textContent = 'Score: ' + score + ' / ' + WORDS.length;
        }

        function loadNext() {
            idx++;
            if (idx >= order.length) {
                tilesEl.innerHTML = '';
                clueEl.textContent = '';
                inputEl.style.display = 'none';
                checkBtn.style.display = 'none';
                hintBtn.style.display = 'none';
                skipBtn.style.display = 'none';
                nextBtn.style.display = 'none';
                setStatus('Round complete — final score ' + score + ' out of ' + WORDS.length + '. Press Restart to play again.', 'win');
                return;
            }
            current = order[idx];
            solved = false;
            tilesEl.innerHTML = '';
            shuffleStr(current.w).split('').forEach(function (ch) {
                var span = document.createElement('span');
                span.className = 'sc-tile';
                span.textContent = ch;
                tilesEl.appendChild(span);
            });
            clueEl.textContent = current.clue;
            inputEl.style.display = '';
            checkBtn.style.display = '';
            hintBtn.style.display = '';
            skipBtn.style.display = '';
            nextBtn.style.display = 'none';
            inputEl.value = '';
            inputEl.disabled = false;
            inputEl.maxLength = current.w.length;
            setStatus('Unscramble the letters above.');
        }

        function restart() {
            order = WORDS.slice();
            for (var i = order.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var t = order[i]; order[i] = order[j]; order[j] = t;
            }
            idx = -1; score = 0;
            updateScore();
            loadNext();
        }

        function check() {
            if (solved || !current) { return; }
            var guess = inputEl.value.trim().toUpperCase();
            if (!guess) { return; }
            if (guess === current.w) {
                solved = true;
                score++;
                updateScore();
                tilesEl.querySelectorAll('.sc-tile').forEach(function (t) { t.classList.add('win'); });
                inputEl.disabled = true;
                checkBtn.style.display = 'none';
                hintBtn.style.display = 'none';
                skipBtn.style.display = 'none';
                nextBtn.style.display = '';
                setStatus('Correct! The word was ' + current.w + '.', 'win');
                nextBtn.focus();
            } else {
                setStatus('Not quite — try again, or use a hint.');
            }
        }

        function hint() {
            if (solved || !current) { return; }
            var guess = inputEl.value;
            var pos = guess.length < current.w.length ? guess.length : 0;
            inputEl.value = current.w.slice(0, pos + 1);
            setStatus('Revealed the next letter — keep going!');
            inputEl.focus();
        }

        checkBtn.addEventListener('click', check);
        hintBtn.addEventListener('click', hint);
        skipBtn.addEventListener('click', function () {
            if (!solved && current) { setStatus('Skipped. The word was ' + current.w + '.'); }
            loadNext();
        });
        nextBtn.addEventListener('click', loadNext);
        inputEl.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { check(); }
        });

        var restartBtn = document.getElementById('sc-restart');
        if (restartBtn) { restartBtn.addEventListener('click', restart); }
        restart();
    })();

    /* =====================================================
       GAME 3 — Crack the Code (hangman-style)
       ===================================================== */
    (function crackTheCode() {
        var wordEl = document.getElementById('cc-word');
        var clueEl = document.getElementById('cc-clue');
        var livesEl = document.getElementById('cc-lives');
        var keyboardEl = document.getElementById('cc-keyboard');
        var statusEl = document.getElementById('cc-status');
        var restartBtn = document.getElementById('cc-restart');
        if (!wordEl || !keyboardEl) { return; }

        var PUZZLES = [
            { w: 'REMEMBER', clue: '"We do not forget. We do not forgive. Expect us." — but first: remember, remember…' },
            { w: 'VENDETTA', clue: 'V for ____.' },
            { w: 'FAWKES', clue: 'Guy ____ — the historical figure whose face inspired the mask.' },
            { w: 'NOVEMBER', clue: 'Remember, remember the fifth of ____.' },
            { w: 'FREEDOM', clue: 'The long-standing value behind speaking openly.' },
            { w: 'VOICE', clue: 'Many faces. One shared ____.' }
        ];
        var MAX_LIVES = 6;
        var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

        var order = [], idx = -1, word = '', clue = '', guessed = {}, lives = MAX_LIVES, active = false;

        function masked() {
            var out = '';
            for (var i = 0; i < word.length; i++) {
                out += guessed[word[i]] ? word[i] : '_';
            }
            return out;
        }

        function renderWord() {
            wordEl.innerHTML = '';
            masked().split('').forEach(function (ch) {
                var span = document.createElement('span');
                span.className = 'cc-letter' + (ch === '_' ? ' hidden' : ' shown');
                span.textContent = ch === '_' ? '' : ch;
                wordEl.appendChild(span);
            });
        }

        function renderLives() {
            livesEl.innerHTML = '';
            for (var i = 0; i < MAX_LIVES; i++) {
                var dot = document.createElement('span');
                dot.className = 'cc-life' + (i < lives ? '' : ' lost');
                dot.setAttribute('aria-hidden', 'true');
                livesEl.appendChild(dot);
            }
        }

        function setStatus(msg, cls) {
            statusEl.textContent = msg;
            statusEl.className = 'game-status' + (cls ? ' ' + cls : '');
        }

        function renderKeyboard() {
            keyboardEl.innerHTML = '';
            ALPHA.split('').forEach(function (ch) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'cc-key';
                btn.textContent = ch;
                btn.disabled = !active || guessed[ch];
                if (guessed[ch]) {
                    btn.classList.add(word.indexOf(ch) !== -1 ? 'hit' : 'miss');
                }
                keyboardEl.appendChild(btn);
            });
        }

        function guess(ch) {
            if (!active || guessed[ch]) { return; }
            guessed[ch] = true;
            if (word.indexOf(ch) !== -1) {
                renderWord();
                renderKeyboard();
                if (masked() === word) {
                    active = false;
                    renderKeyboard();
                    setStatus('Solved! The word was ' + word + '.', 'win');
                }
            } else {
                lives--;
                renderLives();
                renderKeyboard();
                if (lives <= 0) {
                    active = false;
                    guessed = {};
                    word.split('').forEach(function (c) { guessed[c] = true; });
                    renderWord();
                    renderKeyboard();
                    setStatus('Out of lives. The word was ' + word + '. Try the next one!');
                } else {
                    setStatus('No ' + ch + ' in this word. ' + lives + (lives === 1 ? ' life' : ' lives') + ' left.');
                }
            }
        }

        function loadNext() {
            idx++;
            if (idx >= order.length) {
                word = '';
                clueEl.textContent = '';
                wordEl.innerHTML = '';
                keyboardEl.innerHTML = '';
                livesEl.innerHTML = '';
                setStatus('Round complete — well played. Press Restart for a fresh set.', 'win');
                active = false;
                return;
            }
            word = order[idx].w;
            clue = order[idx].clue;
            guessed = {};
            lives = MAX_LIVES;
            active = true;
            clueEl.textContent = clue;
            renderWord();
            renderLives();
            renderKeyboard();
            setStatus('Guess the word, one letter at a time.');
        }

        keyboardEl.addEventListener('click', function (e) {
            var btn = e.target.closest('.cc-key');
            if (btn) { guess(btn.textContent); }
        });
        document.addEventListener('keydown', function (e) {
            var panel = document.getElementById('panel-code');
            if (!panel || !panel.classList.contains('active')) { return; }
            var tag = (document.activeElement && document.activeElement.tagName) || '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { return; }
            var ch = e.key.toUpperCase();
            if (active && ch.length === 1 && ALPHA.indexOf(ch) !== -1) { guess(ch); }
        });
        if (restartBtn) {
            restartBtn.addEventListener('click', function () {
                order = PUZZLES.slice();
                for (var i = order.length - 1; i > 0; i--) {
                    var j = Math.floor(Math.random() * (i + 1));
                    var t = order[i]; order[i] = order[j]; order[j] = t;
                }
                idx = -1;
                loadNext();
            });
        }
        /* initial round */
        order = PUZZLES.slice();
        for (var i0 = order.length - 1; i0 > 0; i0--) {
            var j0 = Math.floor(Math.random() * (i0 + 1));
            var t0 = order[i0]; order[i0] = order[j0]; order[j0] = t0;
        }
        idx = -1;
        loadNext();
    })();

    /* =====================================================
       GAME 5 — Memory Pairs
       ===================================================== */
    (function memoryPairs() {
        var gridEl = document.getElementById('mp-grid');
        var movesEl = document.getElementById('mp-moves');
        var statusEl = document.getElementById('mp-status');
        var restartBtn = document.getElementById('mp-restart');
        if (!gridEl) { return; }

        /* Simple stroke icons, rendered inline on each card face */
        var ICONS = [
            { name: 'Mask', svg: '<path d="M4 5c5-2 11-2 16 0 1 5 0 11-3 14-3 2-7 2-10 0C4 16 3 10 4 5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><ellipse cx="9" cy="11" rx="2.2" ry="1.1" fill="currentColor"/><ellipse cx="15" cy="11" rx="2.2" ry="1.1" fill="currentColor"/><path d="M8 15.5q4 2.4 8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
            { name: 'Hat', svg: '<path d="M4 15h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M7 15v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 13h10" stroke="currentColor" stroke-width="1.8"/>' },
            { name: 'Voice', svg: '<path d="M4 5h16v11H9l-5 4V5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 9h8M8 12h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
            { name: 'Eye', svg: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>' },
            { name: 'Unity', svg: '<circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 20a5 5 0 0 1 10 0M11 20a5 5 0 0 1 10 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
            { name: 'Spark', svg: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>' },
            { name: 'Book', svg: '<path d="M4 5c3-1.4 5-1.4 8 0 3-1.4 5-1.4 8 0v13c-3-1.4-5-1.4-8 0-3-1.4-5-1.4-8 0V5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 5v13" stroke="currentColor" stroke-width="1.8"/>' },
            { name: 'Flag', svg: '<path d="M6 21V4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6 5h12l-3 4 3 4H6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' }
        ];

        var PAIRS = 8;
        var deck = [], first = null, second = null, lock = false, moves = 0, matched = 0;

        function shuffle(arr) {
            for (var i = arr.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
            }
            return arr;
        }

        function cardHTML(icon) {
            return '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon.svg + '</svg>';
        }

        function updateStatus() {
            if (matched === PAIRS) {
                statusEl.textContent = 'All pairs found in ' + moves + ' moves — well played!';
                statusEl.classList.add('win');
            } else {
                statusEl.textContent = matched + ' of ' + PAIRS + ' pairs found. Flip two cards to find a match.';
                statusEl.classList.remove('win');
            }
        }

        function newGame() {
            deck = [];
            ICONS.forEach(function (icon) {
                deck.push({ icon: icon, id: icon.name + '-a' }, { icon: icon, id: icon.name + '-b' });
            });
            shuffle(deck);
            first = null; second = null; lock = false; moves = 0; matched = 0;
            movesEl.textContent = 'Moves: 0';
            gridEl.innerHTML = '';
            deck.forEach(function (card, i) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'mp-card';
                btn.dataset.pair = card.icon.name;
                btn.setAttribute('aria-label', 'Card ' + (i + 1) + ', face down');
                btn.innerHTML = '<span class="mp-card-inner"><span class="mp-face mp-back" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 6c4.5-2 9.5-2 14 0 .8 4.5-.2 9.5-3 12.2-2.6 1.9-5.4 1.9-8 0C5.2 15.5 4.2 10.5 5 6Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="9.4" cy="11.5" rx="2" ry="1" fill="currentColor"/><ellipse cx="14.6" cy="11.5" rx="2" ry="1" fill="currentColor"/></svg></span><span class="mp-face mp-front" aria-hidden="true">' + cardHTML(card.icon) + '</span></span>';
                btn.addEventListener('click', function () { flip(btn); });
                gridEl.appendChild(btn);
            });
            updateStatus();
        }

        function flip(card) {
            if (lock || card.classList.contains('flipped') || card.classList.contains('matched')) { return; }
            card.classList.add('flipped');
            card.setAttribute('aria-label', 'Card showing ' + card.dataset.pair);
            if (!first) {
                first = card;
                return;
            }
            second = card;
            lock = true;
            moves++;
            movesEl.textContent = 'Moves: ' + moves;
            if (first.dataset.pair === second.dataset.pair) {
                first.classList.add('matched');
                second.classList.add('matched');
                first.setAttribute('aria-label', 'Matched pair: ' + first.dataset.pair);
                second.setAttribute('aria-label', 'Matched pair: ' + second.dataset.pair);
                first = null; second = null; lock = false;
                matched++;
                updateStatus();
            } else {
                setTimeout(function () {
                    first.classList.remove('flipped');
                    second.classList.remove('flipped');
                    first.setAttribute('aria-label', 'Card face down');
                    second.setAttribute('aria-label', 'Card face down');
                    first = null; second = null; lock = false;
                }, 850);
            }
        }

        if (restartBtn) { restartBtn.addEventListener('click', newGame); }
        newGame();
    })();

    /* =====================================================
       GAME 6 — Mask Builder
       ===================================================== */
    (function maskBuilder() {
        var svg = document.getElementById('mb-svg');
        if (!svg) { return; }
        var $ = function (id) { return document.getElementById(id); };
        var statusEl = $('mb-status');

        var DEFAULTS = {
            face: '#f2ecdf',
            hat: 'fedora',
            hatColor: '#2b2b30',
            expression: 'classic',
            background: 'dark'
        };
        var config = {};

        var FACE_COLORS = [
            { label: 'Ivory', value: '#f2ecdf' },
            { label: 'Gold', value: '#e0b76a' },
            { label: 'Mint', value: '#bfe3c8' },
            { label: 'Rose', value: '#f0c4c4' },
            { label: 'Slate', value: '#c6cdd8' }
        ];
        var HAT_STYLES = ['Fedora', 'Boater', 'Beanie', 'None'];
        var HAT_COLORS = [
            { label: 'Black', value: '#2b2b30' },
            { label: 'Grey', value: '#8b8b93' },
            { label: 'Gold', value: '#c89a4e' },
            { label: 'Crimson', value: '#8e3b3b' },
            { label: 'Forest', value: '#3f6b4f' }
        ];
        var EXPRESSIONS = {
            classic: {
                browL: 'M92 132 Q 116 116 138 130',
                browR: 'M162 130 Q 184 116 208 132',
                smile: 'M108 212 Q 150 234 192 212'
            },
            smirk: {
                browL: 'M92 126 Q 116 118 138 128',
                browR: 'M162 126 Q 184 112 208 126',
                smile: 'M112 214 Q 152 240 190 208'
            },
            stern: {
                browL: 'M92 124 Q 116 132 138 128',
                browR: 'M162 128 Q 184 132 208 124',
                smile: 'M112 218 Q 150 210 188 218'
            }
        };
        var BACKGROUNDS = {
            dark: '#17171c',
            night: '#0b0b0d',
            gold: '#c89a4e',
            crimson: '#4a1f1f',
            none: 'transparent'
        };

        function hatMarkup(style, color) {
            if (style === 'none') { return ''; }
            if (style === 'fedora') {
                return '<ellipse cx="150" cy="58" rx="118" ry="20" fill="' + color + '" stroke="#101010" stroke-width="4"></ellipse>' +
                    '<path d="M96 58 C 96 18 122 8 150 8 C 178 8 204 18 204 58 Q 150 72 96 58 Z" fill="' + color + '" stroke="#101010" stroke-width="4"></path>' +
                    '<path d="M96 52 Q 150 66 204 52" fill="none" stroke="#101010" stroke-width="6" opacity="0.65"></path>';
            }
            if (style === 'boater') {
                return '<ellipse cx="150" cy="54" rx="120" ry="18" fill="' + color + '" stroke="#101010" stroke-width="4"></ellipse>' +
                    '<rect x="92" y="16" width="116" height="38" rx="8" fill="' + color + '" stroke="#101010" stroke-width="4"></rect>' +
                    '<rect x="92" y="40" width="116" height="9" fill="#101010" opacity="0.75"></rect>';
            }
            /* beanie */
            return '<path d="M88 58 C 88 14 212 14 212 58 Q 150 74 88 58 Z" fill="' + color + '" stroke="#101010" stroke-width="4"></path>' +
                '<rect x="84" y="50" width="132" height="16" rx="8" fill="' + color + '" stroke="#101010" stroke-width="4"></rect>';
        }

        function apply() {
            $('mb-bg').setAttribute('fill', BACKGROUNDS[config.background]);
            $('mb-bg').style.display = config.background === 'none' ? 'none' : '';
            $('mb-face').setAttribute('fill', config.face);
            var ex = EXPRESSIONS[config.expression];
            $('mb-brow-l').setAttribute('d', ex.browL);
            $('mb-brow-r').setAttribute('d', ex.browR);
            $('mb-smile').setAttribute('d', ex.smile);
            $('mb-hat').innerHTML = hatMarkup(config.hat, config.hatColor);
            /* highlight active swatches / chips */
            markActive('mb-face-swatches', config.face);
            markActive('mb-hat-swatches', config.hatColor);
            markActive('mb-hat-styles', config.hat.charAt(0).toUpperCase() + config.hat.slice(1));
            markActive('mb-expressions', config.expression.charAt(0).toUpperCase() + config.expression.slice(1));
            markActive('mb-backgrounds', config.background);
        }

        function markActive(containerId, value) {
            var box = $(containerId);
            if (!box) { return; }
            Array.prototype.forEach.call(box.children, function (el) {
                el.classList.toggle('active', el.dataset.value === value);
            });
        }

        function buildControls() {
            function swatches(containerId, list, onPick) {
                var box = $(containerId);
                box.innerHTML = '';
                list.forEach(function (c) {
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'mb-swatch';
                    b.style.background = c.value;
                    b.title = c.label;
                    b.setAttribute('aria-label', c.label);
                    b.dataset.value = c.value;
                    b.addEventListener('click', function () { onPick(c.value); });
                    box.appendChild(b);
                });
            }
            function chips(containerId, values, onPick) {
                var box = $(containerId);
                box.innerHTML = '';
                values.forEach(function (v) {
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'mb-chip';
                    b.textContent = v;
                    b.dataset.value = v;
                    b.addEventListener('click', function () {
                        onPick(v.toLowerCase());
                    });
                    box.appendChild(b);
                });
            }
            swatches('mb-face-swatches', FACE_COLORS, function (v) { config.face = v; apply(); });
            swatches('mb-hat-swatches', HAT_COLORS, function (v) { config.hatColor = v; apply(); });
            chips('mb-hat-styles', HAT_STYLES, function (v) { config.hat = v; apply(); });
            chips('mb-expressions', Object.keys(EXPRESSIONS).map(function (k) {
                return k.charAt(0).toUpperCase() + k.slice(1);
            }), function (v) { config.expression = v; apply(); });
            chips('mb-backgrounds', Object.keys(BACKGROUNDS).map(function (k) {
                return k.charAt(0).toUpperCase() + k.slice(1);
            }), function (v) { config.background = v; apply(); });
        }

        function randomise() {
            config = {
                face: FACE_COLORS[Math.floor(Math.random() * FACE_COLORS.length)].value,
                hat: HAT_STYLES[Math.floor(Math.random() * HAT_STYLES.length)].toLowerCase(),
                hatColor: HAT_COLORS[Math.floor(Math.random() * HAT_COLORS.length)].value,
                expression: Object.keys(EXPRESSIONS)[Math.floor(Math.random() * 3)],
                background: Object.keys(BACKGROUNDS)[Math.floor(Math.random() * 5)]
            };
            apply();
            statusEl.textContent = 'Random look applied — tweak anything you like, then download.';
        }

        function download() {
            var clone = svg.cloneNode(true);
            clone.setAttribute('width', '600');
            clone.setAttribute('height', '680');
            var xml = new XMLSerializer().serializeToString(clone);
            var blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
            var url = URL.createObjectURL(blob);
            var img = new Image();
            img.onload = function () {
                var canvas = document.createElement('canvas');
                canvas.width = 600; canvas.height = 680;
                canvas.getContext('2d').drawImage(img, 0, 0, 600, 680);
                URL.revokeObjectURL(url);
                var a = document.createElement('a');
                a.download = 'my-mask.png';
                a.href = canvas.toDataURL('image/png');
                a.click();
                statusEl.textContent = 'PNG downloaded — check your downloads folder.';
                statusEl.classList.add('win');
            };
            img.onerror = function () {
                URL.revokeObjectURL(url);
                statusEl.textContent = 'Could not export the image in this browser — try a right-click "Save image" on the preview instead.';
                statusEl.classList.remove('win');
            };
            img.src = url;
        }

        $('mb-random').addEventListener('click', randomise);
        $('mb-reset').addEventListener('click', function () {
            config = JSON.parse(JSON.stringify(DEFAULTS));
            apply();
            statusEl.textContent = 'Back to the classic look.';
        });
        $('mb-download').addEventListener('click', download);

        buildControls();
        config = JSON.parse(JSON.stringify(DEFAULTS));
        apply();
    })();

    /* =====================================================
       GAME 4 — Quick Quiz
       ===================================================== */
    (function quiz() {
        var qEl = document.getElementById('qz-question');
        var optsEl = document.getElementById('qz-options');
        var statusEl = document.getElementById('qz-status');
        var progressEl = document.getElementById('qz-progress');
        var restartBtn = document.getElementById('qz-restart');
        if (!qEl || !optsEl) { return; }

        var QUESTIONS = [
            {
                q: 'In which year did the graphic novel V for Vendetta begin publication?',
                options: ['1982', '2005', '1999', '1988'],
                answer: 0
            },
            {
                q: 'Who designed the pale, smiling mask worn by the character V?',
                options: ['Alan Moore', 'David Lloyd', 'James McTeigue', 'Steve Whitmore'],
                answer: 1
            },
            {
                q: 'The feature-film adaptation reached a worldwide cinema audience in…',
                options: ['1995', '2000', '2005', '2010'],
                answer: 2
            },
            {
                q: 'What does the mask shift attention toward, according to the page?',
                options: ['The wearer', 'The message', 'The artist', 'The event'],
                answer: 1
            },
            {
                q: 'What does the neutrality of the mask hide?',
                options: ['The wearer\'s individual features', 'The story\'s ending', 'The comic\'s title', 'The film\'s budget'],
                answer: 0
            }
        ];

        var order = [], idx = -1, score = 0, locked = false;

        function setStatus(msg, cls) {
            statusEl.textContent = msg;
            statusEl.className = 'game-status' + (cls ? ' ' + cls : '');
        }

        function render() {
            if (idx >= order.length) {
                qEl.textContent = 'Round complete!';
                optsEl.innerHTML = '';
                progressEl.textContent = '';
                setStatus('You scored ' + score + ' out of ' + order.length + '. ' +
                    (score === order.length ? 'Perfect run!' : 'Press Restart to try again.'), 'win');
                return;
            }
            var item = order[idx];
            locked = false;
            progressEl.textContent = 'Question ' + (idx + 1) + ' of ' + order.length;
            qEl.textContent = item.q;
            optsEl.innerHTML = '';
            item.options.forEach(function (opt, i) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'qz-option';
                btn.textContent = opt;
                btn.addEventListener('click', function () {
                    if (locked) { return; }
                    locked = true;
                    var buttons = optsEl.querySelectorAll('.qz-option');
                    if (i === item.answer) {
                        score++;
                        btn.classList.add('correct');
                        setStatus('Correct!', 'win');
                    } else {
                        btn.classList.add('wrong');
                        buttons[item.answer].classList.add('correct');
                        setStatus('Not this time — the answer is highlighted.');
                    }
                    Array.prototype.forEach.call(buttons, function (b) { b.disabled = true; });
                    setTimeout(function () { idx++; render(); }, 1400);
                });
                optsEl.appendChild(btn);
            });
            setStatus('Pick the answer you think is right.');
        }

        if (restartBtn) {
            restartBtn.addEventListener('click', function () {
                order = QUESTIONS.slice();
                for (var i = order.length - 1; i > 0; i--) {
                    var j = Math.floor(Math.random() * (i + 1));
                    var t = order[i]; order[i] = order[j]; order[j] = t;
                }
                idx = 0; score = 0;
                render();
            });
        }
        order = QUESTIONS.slice();
        for (var i0 = order.length - 1; i0 > 0; i0--) {
            var j0 = Math.floor(Math.random() * (i0 + 1));
            var t0 = order[i0]; order[i0] = order[j0]; order[j0] = t0;
        }
        idx = 0; score = 0;
        render();
    })();
})();
