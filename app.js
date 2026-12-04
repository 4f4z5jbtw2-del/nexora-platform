
/* =========================================================
   NEXORA 5.0 — MAIN APPLICATION
   GitHub Pages + Supabase
   ========================================================= */

(() => {
    "use strict";

    /* -----------------------------------------------------
       1. CONFIGURATION
    ----------------------------------------------------- */

    const CONFIG = window.NEXORA_CONFIG;

    if (!CONFIG) {
        console.error("NEXORA: config.js no está cargado.");
        return;
    }

    const SUPABASE_URL = CONFIG.SUPABASE_URL;
    const SUPABASE_KEY = CONFIG.SUPABASE_ANON_KEY;

    if (!SUPABASE_URL || !SUPABASE_KEY ||
        SUPABASE_URL.startsWith("Phttps")) {
        alert("Error de configuración de Supabase. Revisa config.js.");
        return;
    }

    if (!window.supabase) {
        alert("No se ha podido cargar Supabase.");
        return;
    }

    const db = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false
            }
        }
    );

    const TIME_LIMIT = Number(CONFIG.TIME_LIMIT) || 15;
    const MULTIPLAYER_QUESTIONS =
        Number(CONFIG.MULTIPLAYER_QUESTIONS) || 10;

    /* -----------------------------------------------------
       2. APPLICATION STATE
    ----------------------------------------------------- */

    const state = {
        player: null,
        questions: [],
        currentQuestion: 0,
        score: 0,
        mode: null,
        game: null,
        gamePlayers: [],
        answered: false,
        timerInterval: null,
        syncInterval: null,
        gameSubscription: null,
        gamePlayerSubscription: null,
        questionStartedAt: null,
        questionStartLocal: null,
        busy: false,
        tickBusy: false,
        questionToken: 0,
        lobbyVisible: false
    };

    const $ = id => document.getElementById(id);

    const sleep = ms =>
        new Promise(resolve => setTimeout(resolve, ms));

    /* -----------------------------------------------------
       3. DOM UTILITIES
    ----------------------------------------------------- */

    function show(element) {
        if (typeof element === "string") {
            element = $(element);
        }

        if (element) element.classList.remove("hidden");
    }

    function hide(element) {
        if (typeof element === "string") {
            element = $(element);
        }

        if (element) element.classList.add("hidden");
    }

    function setText(id, value) {
        const element = $(id);
        if (element) element.textContent = value;
    }

    function message(id, text, type = "info") {
        const element = $(id);
        if (!element) return;

        element.textContent = text;
        element.className = "message-area " + type;
    }

    function clearMessage(id) {
        const element = $(id);
        if (!element) return;

        element.textContent = "";
        element.className = "message-area";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function randomCode() {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let result = "";

        for (let i = 0; i < 6; i++) {
            result += chars[Math.floor(Math.random() * chars.length)];
        }

        return result;
    }

    function stopTimers() {
        clearInterval(state.timerInterval);
        clearInterval(state.syncInterval);

        state.timerInterval = null;
        state.syncInterval = null;
    }

    function disconnectGame() {
        if (state.gameSubscription) {
            db.removeChannel(state.gameSubscription);
            state.gameSubscription = null;
        }

        if (state.gamePlayerSubscription) {
            db.removeChannel(state.gamePlayerSubscription);
            state.gamePlayerSubscription = null;
        }
    }

    function resetGameState() {
        stopTimers();
        disconnectGame();

        state.game = null;
        state.gamePlayers = [];
        state.questions = [];
        state.currentQuestion = 0;
        state.score = 0;
        state.answered = false;
        state.questionStartedAt = null;
        state.questionStartLocal = null;
        state.questionToken++;
        state.mode = null;
    }

    function showSection(id) {
        const section = $(id);

        if (section) {
            section.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    }

    /* -----------------------------------------------------
       4. CONNECTION
    ----------------------------------------------------- */

    async function checkConnection() {
        const dot = $("connection-dot");
        const label = $("connection-status");

        try {
            const { error } = await db
                .from("players")
                .select("id")
                .limit(1);

            if (error) throw error;

            if (dot) dot.classList.add("connected");
            if (dot) dot.classList.remove("disconnected");

            if (label) label.textContent = "ONLINE";

        } catch (error) {
            console.error("Connection:", error);

            if (dot) dot.classList.add("disconnected");
            if (dot) dot.classList.remove("connected");

            if (label) label.textContent = "OFFLINE";
        }
    }

    /* -----------------------------------------------------
       5. ACCOUNT SYSTEM
    ----------------------------------------------------- */

    function createLoginModal() {
        if ($("nexora-auth-modal")) return;

        const modal = document.createElement("div");

        modal.id = "nexora-auth-modal";
        modal.className = "nexora-modal hidden";

        modal.innerHTML = `
            <div class="nexora-modal-content">
                <button id="auth-close" class="modal-close">×</button>

                <div class="auth-logo">NEXORA</div>

                <span class="section-tag">PLAYER ACCOUNT</span>
                <h2 id="auth-title">Bienvenido a la arena</h2>

                <p id="auth-description">
                    Introduce tu pseudónimo y contraseña.
                </p>

                <form id="auth-form">
                    <input
                        id="auth-pseudo"
                        type="text"
                        placeholder="Pseudónimo"
                        minlength="3"
                        maxlength="20"
                        autocomplete="username"
                        required
                    >

                    <input
                        id="auth-password"
                        type="password"
                        placeholder="Contraseña"
                        minlength="8"
                        autocomplete="current-password"
                        required
                    >

                    <button
                        id="auth-submit"
                        type="submit"
                        class="button button-primary full-width"
                    >
                        CONTINUAR
                    </button>
                </form>

                <div id="auth-message" class="message-area"></div>

                <p class="auth-switch">
                    Introduce un pseudónimo nuevo para crear una cuenta.
                    Si ya existe, utiliza su contraseña.
                </p>
            </div>
        `;

        document.body.appendChild(modal);

        const style = document.createElement("style");

        style.textContent = `
            .nexora-modal {
                position: fixed;
                inset: 0;
                z-index: 9999;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                background: rgba(0,0,0,.82);
                backdrop-filter: blur(12px);
            }

            .nexora-modal.hidden {
                display: none;
            }

            .nexora-modal-content {
                position: relative;
                width: 100%;
                max-width: 430px;
                padding: 35px;
                border: 1px solid rgba(120,100,255,.35);
                border-radius: 18px;
                background: #101525;
                box-shadow: 0 20px 80px rgba(0,0,0,.5);
            }

            .nexora-modal-content input {
                display: block;
                width: 100%;
                padding: 15px;
                margin: 15px 0;
                border: 1px solid #303b54;
                border-radius: 9px;
                background: #080e1b;
                color: white;
                font-size: 15px;
            }

            .modal-close {
                position: absolute;
                top: 12px;
                right: 15px;
                border: 0;
                background: none;
                color: white;
                font-size: 27px;
                cursor: pointer;
            }

            .auth-logo {
                font-size: 25px;
                font-weight: 900;
                letter-spacing: 5px;
                margin-bottom: 20px;
            }

            .auth-switch {
                margin-top: 20px;
                font-size: 12px;
                opacity: .65;
                line-height: 1.6;
            }

            .player-session {
                display: flex;
                align-items: center;
                gap: 12px;
            }

            .player-session button {
                cursor: pointer;
            }

            .room-lobby {
                margin-top: 20px;
                padding: 18px;
                border-radius: 12px;
                background: rgba(100,100,255,.08);
            }

            .room-player {
                padding: 10px;
                border-bottom: 1px solid rgba(255,255,255,.08);
            }

            .room-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 10px;
                margin-top: 15px;
            }

            .answer-option:disabled {
                opacity: .6;
                cursor: not-allowed;
            }

            .ranking-row {
                display: grid;
                grid-template-columns: .6fr 2fr 1fr;
                gap: 12px;
                padding: 15px;
                border-bottom: 1px solid rgba(255,255,255,.08);
            }

            .ranking-position {
                font-weight: 900;
            }

            .ranking-points {
                text-align: right;
                font-weight: 800;
            }

            @media(max-width:600px) {
                .nexora-modal-content {
                    padding: 25px;
                }
            }
        `;

        document.head.appendChild(style);

        $("auth-close").addEventListener("click", closeLoginModal);

        modal.addEventListener("click", event => {
            if (event.target === modal) closeLoginModal();
        });

        $("auth-form").addEventListener("submit", login);
    }

    function openLoginModal() {
        createLoginModal();
        show("nexora-auth-modal");

        $("auth-pseudo").focus();
    }

    function closeLoginModal() {
        hide("nexora-auth-modal");
    }

    async function login(event) {
        event.preventDefault();

        if (state.busy) return;

        const pseudo = $("auth-pseudo").value.trim();
        const password = $("auth-password").value;

        if (pseudo.length < 3 || pseudo.length > 20) {
            message(
                "auth-message",
                "El pseudónimo debe tener entre 3 y 20 caracteres.",
                "error"
            );
            return;
        }

        if (password.length < 8) {
            message(
                "auth-message",
                "La contraseña debe tener al menos 8 caracteres.",
                "error"
            );
            return;
        }

        state.busy = true;

        const button = $("auth-submit");
        button.disabled = true;
        button.textContent = "CONECTANDO...";

        try {
            const { data, error } = await db.rpc("nexora_login", {
                p_pseudo: pseudo,
                p_password: password
            });

            if (error) throw error;

            if (!data || !data.id) {
                throw new Error("Respuesta de cuenta no válida.");
            }

            state.player = {
                id: data.id,
                pseudo: data.pseudo,
                total_score: Number(data.total_score || 0)
            };

            localStorage.setItem(
                "nexora_player",
                JSON.stringify(state.player)
            );

            closeLoginModal();
            updatePlayerInterface();

            await refreshRanking();

            alert("¡Bienvenido a NEXORA, " + state.player.pseudo + "!");

        } catch (error) {
            console.error("Login:", error);

            message(
                "auth-message",
                error.message || "No se pudo iniciar sesión.",
                "error"
            );

        } finally {
            state.busy = false;
            button.disabled = false;
            button.textContent = "CONTINUAR";
        }
    }

    function restoreSession() {
        try {
            const saved = localStorage.getItem("nexora_player");

            if (!saved) return;

            const player = JSON.parse(saved);

            if (player.id && player.pseudo) {
                state.player = player;
                updatePlayerInterface();
            }

        } catch (error) {
            console.warn("Sesión local inválida:", error);
            localStorage.removeItem("nexora_player");
        }
    }

    function updatePlayerInterface() {
        const button = $("login-button");

        if (!button) return;

        if (state.player) {
            button.textContent = state.player.pseudo;
            button.title = "Cerrar sesión";
            button.classList.add("logged-in");
        } else {
            button.textContent = "Iniciar sesión";
            button.title = "Iniciar sesión";
            button.classList.remove("logged-in");
        }
    }

    function logout() {
        if (state.game) {
            alert("Termina o abandona la partida antes de cerrar sesión.");
            return;
        }

        if (!confirm("¿Quieres cerrar tu sesión de NEXORA?")) return;

        state.player = null;

        localStorage.removeItem("nexora_player");

        updatePlayerInterface();
    }

    /* -----------------------------------------------------
       6. DATABASE INFORMATION
    ----------------------------------------------------- */

    async function refreshStatistics() {
        try {
            const [players, questions] = await Promise.all([
                db.from("players")
                    .select("id", { count: "exact", head: true }),

                db.from("questions")
                    .select("id", { count: "exact", head: true })
            ]);

            if (!players.error) {
                setText(
                    "player-count",
                    Number(players.count || 0).toLocaleString("es-ES")
                );
            }

            if (!questions.error) {
                setText(
                    "question-count",
                    Number(questions.count || 0).toLocaleString("es-ES")
                );
            }

        } catch (error) {
            console.error("Statistics:", error);
        }
    }

    async function refreshRanking() {
        try {
            const { data, error } = await db
                .from("players")
                .select("id,pseudo,total_score")
                .order("total_score", { ascending: false })
                .order("pseudo", { ascending: true })
                .limit(50);

            if (error) throw error;

            const container = $("ranking-list");
            if (!container) return;

            if (!data || data.length === 0) {
                container.innerHTML = `
                    <div class="ranking-empty">
                        Todavía no hay jugadores clasificados.
                    </div>
                `;
                return;
            }

            container.innerHTML = data.map((player, index) => `
                <div class="ranking-row">
                    <span class="ranking-position">
                        ${index + 1}
                    </span>

                    <span class="ranking-name">
                        ${escapeHTML(player.pseudo)}
                        ${state.player && state.player.id === player.id
                            ? " (TÚ)" : ""}
                    </span>

                    <span class="ranking-points">
                        ${Number(player.total_score || 0).toLocaleString("es-ES")}
                    </span>
                </div>
            `).join("");

        } catch (error) {
            console.error("Ranking:", error);

            const container = $("ranking-list");

            if (container) {
                container.textContent = "No se pudo cargar el ranking.";
            }
        }
    }

    /* -----------------------------------------------------
       7. QUESTIONS
    ----------------------------------------------------- */

    function normalizeOptions(options) {
        if (Array.isArray(options)) return options;

        if (typeof options === "string") {
            try {
                const parsed = JSON.parse(options);
                return Array.isArray(parsed) ? parsed : [];
            } catch {
                return [];
            }
        }

        return [];
    }

    async function loadQuestions() {
        const { data, error } = await db
            .from("questions")
            .select("id,category,question,options,explanation");

        if (error) throw error;

        if (!data || data.length === 0) {
            throw new Error("No hay preguntas disponibles en Supabase.");
        }

        return data.map(question => ({
            ...question,
            options: normalizeOptions(question.options)
        })).filter(question =>
            question.id !== null &&
            question.question &&
            question.options.length >= 2
        );
    }

    function shuffle(array) {
        const result = [...array];

        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));

            [result[i], result[j]] = [result[j], result[i]];
        }

        return result;
    }

    /* -----------------------------------------------------
       8. SOLO MODE
    ----------------------------------------------------- */

    async function startSolo() {
        if (!requirePlayer()) return;

        resetGameState();

        state.mode = "solo";
        state.score = 0;

        try {
            message("answer-feedback", "Preparando preguntas...");

            show("game-panel");
            showSection("game-panel");

            state.questions = shuffle(await loadQuestions()).slice(0, 10);

            if (state.questions.length === 0) {
                throw new Error("No hay suficientes preguntas válidas.");
            }

            state.currentQuestion = 0;

            setText("current-score", "0");

            renderSoloQuestion();

        } catch (error) {
            console.error(error);

            alert(error.message || "No se pudo iniciar el modo individual.");

            hide("game-panel");
            resetGameState();
        }
    }

    function renderSoloQuestion() {
        if (state.currentQuestion >= state.questions.length) {
            finishSolo();
            return;
        }

        const question = state.questions[state.currentQuestion];

        state.answered = false;
        state.questionToken++;

        const token = state.questionToken;

        setText(
            "game-progress",
            `PREGUNTA ${state.currentQuestion + 1} / ${state.questions.length}`
        );

        setText("game-category", question.category || "GENERAL");
        setText("question-text", question.question);
        setText("game-timer", TIME_LIMIT);
        setText("current-score", state.score);

        clearMessage("answer-feedback");

        const container = $("answer-options");

        container.innerHTML = "";

        question.options.forEach((option, index) => {
            const button = document.createElement("button");

            button.className = "answer-option";
            button.textContent = option;

            button.addEventListener("click", () => {
                if (token !== state.questionToken) return;
                submitSoloAnswer(index);
            });

            container.appendChild(button);
        });

        state.questionStartLocal = Date.now();

        startSoloTimer(token);
    }

    function startSoloTimer(token) {
        clearInterval(state.timerInterval);

        let remaining = TIME_LIMIT;

        state.timerInterval = setInterval(() => {
            if (token !== state.questionToken || state.answered) {
                clearInterval(state.timerInterval);
                return;
            }

            remaining--;

            setText("game-timer", Math.max(remaining, 0));

            if (remaining <= 0) {
                submitSoloAnswer(-1);
            }

        }, 1000);
    }

    async function submitSoloAnswer(answerIndex) {
        if (state.answered || state.busy) return;

        state.answered = true;
        clearInterval(state.timerInterval);

        const question = state.questions[state.currentQuestion];

        const elapsed = Math.min(
            TIME_LIMIT,
            Math.max(0, (Date.now() - state.questionStartLocal) / 1000)
        );

        const eventId = crypto.randomUUID();

        const buttons = $("answer-options").querySelectorAll("button");

        buttons.forEach(button => button.disabled = true);

        buttons.forEach((button, index) => {
            if (index === answerIndex) {
                button.classList.add("selected");
            }
        });

        state.busy = true;

        try {
            const { data, error } = await db.rpc("nexora_submit_solo", {
                p_event_id: eventId,
                p_player_id: state.player.id,
                p_question_id: String(question.id),
                p_answer_index: answerIndex,
                p_elapsed_seconds: elapsed
            });

            if (error) throw error;

            if (data.already_recorded) {
                throw new Error("Esta respuesta ya había sido registrada.");
            }

            const points = Number(data.points || 0);

            state.score += points;

            setText("current-score", state.score);

            const feedback = data.correct
                ? `¡CORRECTO! +${points} PUNTOS`
                : answerIndex === -1
                    ? "TIEMPO AGOTADO"
                    : "RESPUESTA INCORRECTA";

            message(
                "answer-feedback",
                feedback,
                data.correct ? "success" : "error"
            );

            state.player.total_score = Number(data.total_score || 0);

            localStorage.setItem(
                "nexora_player",
                JSON.stringify(state.player)
            );

            await sleep(1200);

            state.currentQuestion++;

            if (state.currentQuestion < state.questions.length) {
                renderSoloQuestion();
            } else {
                finishSolo();
            }

        } catch (error) {
            console.error("Solo answer:", error);

            message(
                "answer-feedback",
                error.message || "No se pudo guardar la respuesta.",
                "error"
            );

            state.answered = false;

            buttons.forEach(button => button.disabled = false);

        } finally {
            state.busy = false;
        }
    }

    async function finishSolo() {
        stopTimers();

        const percentage = Math.round(
            (state.score / (state.questions.length * 1000)) * 100
        );

        $("answer-options").innerHTML = `
            <div class="result-panel">
                <h2>PARTIDA TERMINADA</h2>
                <p>Has completado todas las preguntas.</p>
                <strong>${state.score.toLocaleString("es-ES")} PUNTOS</strong>
                <p>${percentage}% de la puntuación máxima</p>
                <button id="solo-again" class="button button-primary">
                    VOLVER A JUGAR
                </button>
            </div>
        `;

        setText("game-progress", "RESULTADO FINAL");
        setText("game-category", "NEXORA SOLO");
        setText("game-timer", "FIN");
        setText("question-text", "¡Enhorabuena!");

        $("solo-again").addEventListener("click", startSolo);

        await refreshRanking();
    }

    /* -----------------------------------------------------
       9. MULTIPLAYER PANEL
    ----------------------------------------------------- */

    function requirePlayer() {
        if (state.player) return true;

        openLoginModal();

        message(
            "room-message",
            "Inicia sesión antes de jugar.",
            "error"
        );

        return false;
    }

    function openMultiplayer() {
        if (!requirePlayer()) return;

        show("multiplayer-panel");
        showSection("multiplayer-panel");
    }

    /* -----------------------------------------------------
       10. CREATE ROOM
    ----------------------------------------------------- */

    async function createRoom() {
        if (!requirePlayer() || state.busy) return;

        if (state.game) {
            alert("Ya estás participando en una partida.");
            return;
        }

        state.busy = true;

        try {
            message("room-message", "Creando sala...");

            let code = null;
            let game = null;

            for (let attempt = 0; attempt < 5; attempt++) {
                code = randomCode();

                const result = await db
                    .from("games")
                    .insert({
                        code,
                        host_id: state.player.id,
                        status: "waiting"
                    })
                    .select()
                    .single();

                if (!result.error) {
                    game = result.data;
                    break;
                }

                if (result.error.code !== "23505") {
                    throw result.error;
                }
            }

            if (!game) {
                throw new Error("No se pudo generar un código de sala.");
            }

            const { error: joinError } = await db
                .from("game_players")
                .insert({
                    game_id: game.id,
                    player_id: state.player.id,
                    score: 0
                });

            if (joinError) {
                await db.from("games").delete().eq("id", game.id);
                throw joinError;
            }

            state.game = game;
            state.mode = "multiplayer";

            await enterRoom(game);

        } catch (error) {
            console.error("Create room:", error);

            message(
                "room-message",
                error.message || "No se pudo crear la sala.",
                "error"
            );

        } finally {
            state.busy = false;
        }
    }

    /* -----------------------------------------------------
       11. JOIN ROOM
    ----------------------------------------------------- */

    async function joinRoom() {
        if (!requirePlayer() || state.busy) return;

        if (state.game) {
            alert("Ya estás participando en una partida.");
            return;
        }

        const code = $("room-code").value.trim().toUpperCase();

        if (!/^[A-Z0-9]{6}$/.test(code)) {
            message(
                "room-message",
                "Introduce un código válido de seis caracteres.",
                "error"
            );
            return;
        }

        state.busy = true;

        try {
            message("room-message", "Buscando sala...");

            const { data: game, error } = await db
                .from("games")
                .select("*")
                .eq("code", code)
                .maybeSingle();

            if (error) throw error;

            if (!game) {
                throw new Error("No existe ninguna sala con ese código.");
            }

            if (game.status !== "waiting") {
                throw new Error("Esta partida ya ha comenzado o ha terminado.");
            }

            const { data: existing, error: existingError } = await db
                .from("game_players")
                .select("id")
                .eq("game_id", game.id)
                .eq("player_id", state.player.id)
                .maybeSingle();

            if (existingError) throw existingError;

            if (!existing) {
                const { error: insertError } = await db
                    .from("game_players")
                    .insert({
                        game_id: game.id,
                        player_id: state.player.id,
                        score: 0
                    });

                if (insertError) throw insertError;
            }

            state.game = game;
            state.mode = "multiplayer";

            await enterRoom(game);

        } catch (error) {
            console.error("Join room:", error);

            message(
                "room-message",
                error.message || "No se pudo entrar en la sala.",
                "error"
            );

        } finally {
            state.busy = false;
        }
    }

    /* -----------------------------------------------------
       12. ROOM LOBBY
    ----------------------------------------------------- */

    async function enterRoom(game) {
        show("multiplayer-panel");
        showSection("multiplayer-panel");

        const panel = $("multiplayer-panel");

        let lobby = $("room-lobby");

        if (!lobby) {
            lobby = document.createElement("div");
            lobby.id = "room-lobby";
            lobby.className = "room-lobby";

            const card = panel.querySelector(".panel-card");
            card.appendChild(lobby);
        }

        show(lobby);

        lobby.innerHTML = `
            <h3>SALA ${escapeHTML(game.code)}</h3>
            <p>Comparte este código con tus amigos.</p>

            <div class="room-actions">
                <button id="copy-room-code" class="button button-outline">
                    COPIAR CÓDIGO
                </button>
            </div>

            <h4>JUGADORES CONECTADOS</h4>
            <div id="room-players">Cargando jugadores...</div>

            <div id="host-controls" class="room-actions"></div>
            <div id="lobby-status"></div>
        `;

        $("copy-room-code").addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(game.code);
                message("room-message", "Código copiado.", "success");
            } catch {
                message(
                    "room-message",
                    "No se pudo copiar automáticamente.",
                    "error"
                );
            }
        });

        if (game.host_id === state.player.id) {
            $("host-controls").innerHTML = `
                <button id="start-game-button"
                    class="button button-primary">
                    INICIAR PARTIDA
                </button>
            `;

            $("start-game-button").addEventListener("click", startMultiplayer);
        }

        $("host-controls").insertAdjacentHTML(
            "beforeend",
            `<button id="leave-room-button" class="button button-outline">
                ABANDONAR SALA
            </button>`
        );

        $("leave-room-button").addEventListener("click", leaveRoom);

        await refreshRoomPlayers();
        subscribeToGame();
        startGameSync();

        await refreshGameState();
    }

    async function refreshRoomPlayers() {
        if (!state.game) return;

        const { data, error } = await db
            .from("game_players")
            .select("player_id,score,players(pseudo)")
            .eq("game_id", state.game.id)
            .order("joined_at", { ascending: true });

        if (error) {
            console.error("Room players:", error);
            return;
        }

        state.gamePlayers = data || [];

        const container = $("room-players");
        if (!container) return;

        if (state.gamePlayers.length === 0) {
            container.textContent = "Esperando jugadores...";
            return;
        }

        container.innerHTML = state.gamePlayers.map((player, index) => `
            <div class="room-player">
                ${index + 1}. ${escapeHTML(
                    player.players?.pseudo || "Jugador"
                )}
                ${player.player_id === state.game.host_id
                    ? " — ANFITRIÓN" : ""}
            </div>
        `).join("");
    }

    /* -----------------------------------------------------
       13. START MULTIPLAYER
    ----------------------------------------------------- */

    async function startMultiplayer() {
        if (!state.game || state.busy) return;

        if (state.game.host_id !== state.player.id) {
            message("room-message", "Solo el anfitrión puede iniciar.");
            return;
        }

        state.busy = true;

        const button = $("start-game-button");

        if (button) {
            button.disabled = true;
            button.textContent = "INICIANDO...";
        }

        try {
            const questions = shuffle(await loadQuestions());

            const selected = questions.slice(
                0,
                Math.min(MULTIPLAYER_QUESTIONS, questions.length)
            );

            if (selected.length < 1) {
                throw new Error("No hay preguntas disponibles.");
            }

            const questionIds = selected.map(q => String(q.id));

            const { error } = await db.rpc("nexora_start_game", {
                p_game_id: state.game.id,
                p_host_id: state.player.id,
                p_question_ids: questionIds
            });

            if (error) throw error;

            await refreshGameState();

        } catch (error) {
            console.error("Start multiplayer:", error);

            message(
                "room-message",
                error.message || "No se pudo iniciar la partida.",
                "error"
            );

            if (button) {
                button.disabled = false;
                button.textContent = "INICIAR PARTIDA";
            }

        } finally {
            state.busy = false;
        }
    }

    /* -----------------------------------------------------
       14. REALTIME + FALLBACK SYNC
    ----------------------------------------------------- */

    function subscribeToGame() {
        disconnectGame();

        if (!state.game) return;

        state.gameSubscription = db
            .channel("nexora-game-" + state.game.id)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "games",
                    filter: "id=eq." + state.game.id
                },
                () => refreshGameState()
            )
            .subscribe();

        state.gamePlayerSubscription = db
            .channel("nexora-players-" + state.game.id)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "game_players",
                    filter: "game_id=eq." + state.game.id
                },
                () => refreshRoomPlayers()
            )
            .subscribe();
    }

    function startGameSync() {
        clearInterval(state.syncInterval);

        state.syncInterval = setInterval(async () => {
            if (!state.game) return;

            await refreshGameState();

        }, 1200);

        state.timerInterval = setInterval(async () => {
            if (!state.game || state.mode !== "multiplayer") return;

            if (state.game.status !== "playing") return;

            if (state.tickBusy) return;

            const elapsed = getMultiplayerElapsed();

            if (elapsed >= TIME_LIMIT) {
                state.tickBusy = true;

                try {
                    await db.rpc("nexora_tick_game", {
                        p_game_id: state.game.id
                    });

                    await refreshGameState();

                } catch (error) {
                    console.error("Game timer:", error);

                } finally {
                    state.tickBusy = false;
                }
            }

        }, 500);
    }

    /* -----------------------------------------------------
       15. GAME STATE
    ----------------------------------------------------- */

    async function refreshGameState() {
        if (!state.game) return;

        try {
            const { data, error } = await db
                .from("games")
                .select("*")
                .eq("id", state.game.id)
                .single();

            if (error) throw error;

            const previousStatus = state.game.status;
            const previousQuestion = state.game.current_question;

            state.game = data;

            if (data.status === "waiting") {
                if (previousStatus !== "waiting") {
                    await refreshRoomPlayers();
                }

                return;
            }

            if (data.status === "playing") {
                if (previousStatus !== "playing" ||
                    previousQuestion !== data.current_question ||
                    !state.questions.length) {

                    await loadMultiplayerQuestion();
                }

                updateMultiplayerTimer();

                return;
            }

            if (data.status === "finished") {
                await finishMultiplayer();
            }

        } catch (error) {
            console.error("Game sync:", error);
        }
    }

    /* -----------------------------------------------------
       16. MULTIPLAYER QUESTIONS
    ----------------------------------------------------- */

    async function loadMultiplayerQuestion() {
        if (!state.game) return;

        const index = Number(state.game.current_question || 0);
        const ids = state.game.question_ids || [];

        if (!ids[index]) return;

        const token = ++state.questionToken;

        state.answered = false;

        const { data, error } = await db
            .from("questions")
            .select("id,category,question,options,explanation")
            .eq("id", ids[index])
            .single();

        if (error) {
            console.error("Multiplayer question:", error);
            return;
        }

        if (token !== state.questionToken) return;

        const question = {
            ...data,
            options: normalizeOptions(data.options)
        };

        state.questions = [question];
        state.currentQuestion = index;

        state.questionStartedAt = state.game.question_started_at;

        setText(
            "game-progress",
            `PREGUNTA ${index + 1} / ${ids.length}`
        );

        setText("game-category", question.category || "GENERAL");
        setText("question-text", question.question);
        setText("current-score", state.player ? state.score : 0);

        clearMessage("answer-feedback");

        const container = $("answer-options");
        container.innerHTML = "";

        question.options.forEach((option, optionIndex) => {
            const button = document.createElement("button");

            button.className = "answer-option";
            button.textContent = option;

            button.addEventListener("click", () => {
                submitMultiplayerAnswer(optionIndex);
            });

            container.appendChild(button);
        });

        show("game-panel");
        showSection("game-panel");

        updateMultiplayerTimer();
    }

    function getMultiplayerElapsed() {
        if (!state.questionStartedAt) return 0;

        const started = new Date(state.questionStartedAt).getTime();

        return Math.max(0, (Date.now() - started) / 1000);
    }

    function updateMultiplayerTimer() {
        const elapsed = getMultiplayerElapsed();

        const remaining = Math.max(
            0,
            TIME_LIMIT - Math.floor(elapsed)
        );

        setText("game-timer", remaining);
    }

    /* -----------------------------------------------------
       17. SUBMIT MULTIPLAYER ANSWER
    ----------------------------------------------------- */

    async function submitMultiplayerAnswer(answerIndex) {
        if (!state.game || state.answered || state.busy) return;

        if (state.game.status !== "playing") return;

        state.answered = true;
        state.busy = true;

        const buttons = $("answer-options").querySelectorAll("button");

        buttons.forEach((button, index) => {
            button.disabled = true;

            if (index === answerIndex) {
                button.classList.add("selected");
            }
        });

        try {
            const { data, error } = await db.rpc("nexora_submit_answer", {
                p_game_id: state.game.id,
                p_player_id: state.player.id,
                p_question_index: Number(state.game.current_question),
                p_answer_index: answerIndex
            });

            if (error) throw error;

            if (data && data.points !== undefined) {
                state.score += Number(data.points || 0);

                setText("current-score", state.score);

                message(
                    "answer-feedback",
                    data.correct
                        ? `¡CORRECTO! +${data.points} PUNTOS`
                        : "RESPUESTA INCORRECTA",
                    data.correct ? "success" : "error"
                );

            } else {
                message(
                    "answer-feedback",
                    "Respuesta enviada. Esperando a los demás jugadores."
                );
            }

            await refreshGameState();

        } catch (error) {
            console.error("Multiplayer answer:", error);

            state.answered = false;

            buttons.forEach(button => button.disabled = false);

            message(
                "answer-feedback",
                error.message || "No se pudo enviar la respuesta.",
                "error"
            );

        } finally {
            state.busy = false;
        }
    }

    /* -----------------------------------------------------
       18. FINISH MULTIPLAYER
    ----------------------------------------------------- */

    async function finishMultiplayer() {
        stopTimers();

        await refreshRoomPlayers();

        const { data } = await db
            .from("game_players")
            .select("player_id,score,players(pseudo)")
            .eq("game_id", state.game.id)
            .order("score", { ascending: false });

        const results = data || [];

        const container = $("answer-options");

        container.innerHTML = `
            <div class="result-panel">
                <h2>PARTIDA FINALIZADA</h2>
                <p>Clasificación de la arena</p>

                ${results.map((player, index) => `
                    <div class="ranking-row">
                        <span>${index + 1}</span>
                        <span>${escapeHTML(
                            player.players?.pseudo || "Jugador"
                        )}</span>
                        <strong>
                            ${Number(player.score || 0).toLocaleString("es-ES")}
                        </strong>
                    </div>
                `).join("")}

                <button id="finish-return" class="button button-primary">
                    VOLVER AL INICIO
                </button>
            </div>
        `;

        setText("game-progress", "RESULTADOS");
        setText("game-category", "FINAL");
        setText("game-timer", "FIN");
        setText("question-text", "La arena ha terminado.");

        $("finish-return").addEventListener("click", () => {
            resetGameState();

            hide("game-panel");
            hide("multiplayer-panel");

            showSection("home");
        });

        await refreshRanking();
    }

    /* -----------------------------------------------------
       19. LEAVE ROOM
    ----------------------------------------------------- */

    async function leaveRoom() {
        if (!state.game) return;

        if (!confirm("¿Seguro que quieres abandonar la sala?")) return;

        const gameId = state.game.id;
        const isHost = state.game.host_id === state.player.id;

        stopTimers();
        disconnectGame();

        try {
            await db
                .from("game_players")
                .delete()
                .eq("game_id", gameId)
                .eq("player_id", state.player.id);

            if (isHost) {
                await db
                    .from("games")
                    .update({ status: "cancelled" })
                    .eq("id", gameId);
            }

        } catch (error) {
            console.error("Leave room:", error);
        }

        resetGameState();

        hide("game-panel");

        const lobby = $("room-lobby");
        if (lobby) hide(lobby);

        message("room-message", "Has abandonado la sala.", "success");

        showSection("multiplayer-panel");
    }

    /* -----------------------------------------------------
       20. NAVIGATION
    ----------------------------------------------------- */

    function initializeNavigation() {
        document.querySelectorAll(".nav-link").forEach(link => {
            link.addEventListener("click", () => {
                document.querySelectorAll(".nav-link")
                    .forEach(item => item.classList.remove("active"));

                link.classList.add("active");
            });
        });

        const rankingButton = $("ranking-button");

        if (rankingButton) {
            rankingButton.addEventListener("click", () => {
                refreshRanking();
                showSection("ranking");
            });
        }

        const onlineButton = $("online-button");
        const multiplayerButton = $("multiplayer-button");

        if (onlineButton) {
            onlineButton.addEventListener("click", openMultiplayer);
        }

        if (multiplayerButton) {
            multiplayerButton.addEventListener("click", openMultiplayer);
        }

        const playButton = $("play-button");
        const soloButton = $("solo-button");

        if (playButton) {
            playButton.addEventListener("click", startSolo);
        }

        if (soloButton) {
            soloButton.addEventListener("click", startSolo);
        }

        const createButton = $("create-room-button");

        if (createButton) {
            createButton.addEventListener("click", createRoom);
        }

        const joinButton = $("join-room-button");

        if (joinButton) {
            joinButton.addEventListener("click", joinRoom);
        }

        const loginButton = $("login-button");

        if (loginButton) {
            loginButton.addEventListener("click", () => {
                if (state.player) {
                    logout();
                } else {
                    openLoginModal();
                }
            });
        }

        const roomInput = $("room-code");

        if (roomInput) {
            roomInput.addEventListener("input", () => {
                roomInput.value = roomInput.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 6);
            });

            roomInput.addEventListener("keydown", event => {
                if (event.key === "Enter") joinRoom();
            });
        }
    }

    /* -----------------------------------------------------
       21. INITIALIZATION
    ----------------------------------------------------- */

    async function initialize() {
        console.log("NEXORA 5.0 — Initializing...");

        restoreSession();
        initializeNavigation();
        createLoginModal();

        await checkConnection();

        await refreshStatistics();
        await refreshRanking();

        console.log("NEXORA 5.0 — Ready.");

        setInterval(checkConnection, 30000);
        setInterval(refreshStatistics, 60000);
        setInterval(refreshRanking, 60000);
    }

    initialize();

})();

