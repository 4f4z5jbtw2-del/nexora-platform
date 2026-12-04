
/* =====================================================
   NEXORA 5.0 — MAIN APPLICATION
   GitHub Pages + Supabase
   ===================================================== */

(() => {
    "use strict";

    const CONFIG = window.NEXORA_CONFIG;

    if (!CONFIG || !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY) {
        document.body.innerHTML = "<h2>NEXORA: Configuration error</h2><p>Check config.js</p>";
        return;
    }

    const root = document.getElementById("app") || document.body;

    let db = null;
    let currentUser = null;
    let currentProfile = null;
    let currentTab = "home";

    const missions = [
        { id: "first_login", name: "First Steps", description: "Welcome to NEXORA", xp: 50 },
        { id: "arena_regular", name: "Arena Regular", description: "Start your journey", xp: 100 },
        { id: "community", name: "Team Player", description: "Join a multiplayer room", xp: 75 }
    ];

    /* =========================
       DESIGN
    ========================= */

    const css = document.createElement("style");

    css.textContent = `
    * { box-sizing: border-box; }

    body {
        margin: 0;
        background: #070b15;
        color: #f3f6ff;
        font-family: Inter, Arial, sans-serif;
    }

    #nexora {
        min-height: 100vh;
        padding: 22px;
        background:
        radial-gradient(circle at 15% 0%, #15365b 0, transparent 35%),
        radial-gradient(circle at 90% 15%, #351b58 0, transparent 35%),
        #070b15;
    }

    .container { max-width: 1200px; margin: auto; }

    .header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 30px;
        gap: 15px;
    }

    .logo {
        font-size: 30px;
        font-weight: 1000;
        letter-spacing: 4px;
    }

    .logo span { color: #35d9ff; }

    .user-label { color: #9aa9c2; font-size: 13px; }

    .hero {
        padding: 38px;
        border: 1px solid #29456a;
        border-radius: 22px;
        background: linear-gradient(120deg, #142945, #21183c);
        margin-bottom: 22px;
        box-shadow: 0 15px 55px #0005;
    }

    .hero-tag {
        color: #35d9ff;
        font-size: 11px;
        letter-spacing: 4px;
        font-weight: 900;
    }

    .hero h1 {
        font-size: clamp(35px, 6vw, 65px);
        line-height: 1.05;
        margin: 16px 0;
    }

    .cyan { color: #35d9ff; }

    .hero p {
        color: #aab9d1;
        max-width: 650px;
        line-height: 1.7;
    }

    .stats {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        margin-top: 25px;
    }

    .stat {
        background: #091525;
        padding: 17px;
        border-radius: 13px;
        border: 1px solid #263d5a;
    }

    .stat strong {
        display: block;
        color: #35d9ff;
        font-size: 27px;
    }

    .stat small {
        color: #8799b5;
        letter-spacing: 2px;
    }

    .navigation {
        display: flex;
        flex-wrap: wrap;
        gap: 9px;
        margin: 25px 0;
    }

    .nav-btn {
        background: #121e31;
        color: #bdc9dc;
        border: 1px solid #293d5b;
        padding: 12px 17px;
        border-radius: 10px;
        cursor: pointer;
    }

    .nav-btn.active {
        background: #123047;
        border-color: #35d9ff;
        color: #35d9ff;
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 17px;
    }

    .card {
        background: linear-gradient(145deg, #141f32, #0d1523);
        border: 1px solid #293951;
        padding: 23px;
        border-radius: 17px;
        min-width: 0;
    }

    .card.full { grid-column: 1 / -1; }

    .card h2 { margin-top: 0; font-size: 19px; }

    .muted {
        color: #96a7c0;
        line-height: 1.6;
        font-size: 13px;
    }

    .field {
        width: 100%;
        padding: 14px;
        margin: 7px 0 13px;
        border-radius: 9px;
        border: 1px solid #354761;
        background: #08111f;
        color: white;
        outline: none;
    }

    .field:focus { border-color: #35d9ff; }

    .btn {
        padding: 13px 18px;
        border: none;
        border-radius: 9px;
        background: linear-gradient(100deg, #35d9ff, #8981ff);
        color: #07101c;
        font-weight: 900;
        cursor: pointer;
        margin: 4px;
    }

    .btn.secondary {
        background: #202f46;
        border: 1px solid #3b506e;
        color: white;
    }

    .btn:disabled { opacity: .5; cursor: not-allowed; }

    .item {
        background: #0a1422;
        border: 1px solid #293c55;
        padding: 14px;
        border-radius: 10px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        margin: 9px 0;
    }

    .pill {
        color: #35d9ff;
        border: 1px solid #28708c;
        border-radius: 30px;
        padding: 5px 10px;
        font-size: 11px;
        white-space: nowrap;
    }

    .message {
        padding: 13px;
        border-radius: 10px;
        background: #102b40;
        border: 1px solid #286080;
        color: #bceaff;
        margin: 12px 0;
        font-size: 13px;
    }

    .message.error {
        background: #351a27;
        border-color: #81354b;
        color: #ffc2d0;
    }

    .hidden { display: none !important; }

    .footer {
        text-align: center;
        color: #64748b;
        font-size: 11px;
        padding: 30px;
    }

    @media(max-width: 700px) {
        #nexora { padding: 13px; }
        .grid { grid-template-columns: 1fr; }
        .card.full { grid-column: auto; }
        .hero { padding: 23px; }
        .stats { gap: 7px; }
        .stat { padding: 11px; }
        .stat strong { font-size: 21px; }
        .navigation { gap: 6px; }
        .nav-btn { padding: 10px; font-size: 12px; }
    }
    `;

    document.head.appendChild(css);

    /* =========================
       HTML INTERFACE
    ========================= */

    root.innerHTML = `
    <div id="nexora">
    <div class="container">

        <header class="header">
            <div class="logo">NEX<span>ORA</span></div>
            <div class="user-label" id="user-label">Not connected</div>
        </header>

        <section class="hero">
            <div class="hero-tag">THE NEXT GENERATION QUIZ ARENA</div>
            <h1>PLAY SMART.<br><span class="cyan">RISE HIGHER.</span></h1>
            <p>
                Challenge yourself, compete with friends,
                earn XP and climb the global leaderboard.
                Welcome to NEXORA.
            </p>

            <div class="stats">
                <div class="stat">
                    <strong id="xp">0</strong>
                    <small>EXPERIENCE</small>
                </div>
                <div class="stat">
                    <strong id="games">0</strong>
                    <small>GAMES</small>
                </div>
                <div class="stat">
                    <strong id="wins">0</strong>
                    <small>WINS</small>
                </div>
            </div>
        </section>

        <nav class="navigation">
            <button class="nav-btn active" data-tab="home">Home</button>
            <button class="nav-btn" data-tab="rooms">Multiplayer</button>
            <button class="nav-btn" data-tab="ranking">Ranking</button>
            <button class="nav-btn" data-tab="missions">Missions</button>
            <button class="nav-btn" data-tab="account">Account</button>
        </nav>

        <div id="message"></div>

        <section id="tab-home" class="grid">
            <article class="card">
                <h2>Welcome to NEXORA</h2>
                <p class="muted">
                    Your competitive quiz platform.
                    Build your profile, earn experience
                    and compete with other players.
                </p>
                <button class="btn" data-goto="account">Get started</button>
            </article>

            <article class="card">
                <h2>Multiplayer Arena</h2>
                <p class="muted">
                    Create a private room and invite
                    your friends with a unique code.
                </p>
                <button class="btn" data-goto="rooms">Enter Arena</button>
            </article>
        </section>

        <section id="tab-rooms" class="grid hidden">
            <article class="card">
                <h2>Create a room</h2>
                <p class="muted">Become the host of your room.</p>
                <button class="btn" id="create-room">Create room</button>
                <div id="room-created"></div>
            </article>

            <article class="card">
                <h2>Join a room</h2>
                <input class="field" id="room-code"
                    placeholder="Enter room code" maxlength="12">
                <button class="btn" id="join-room">Join room</button>
            </article>

            <article class="card full">
                <h2>My rooms</h2>
                <div id="room-list" class="muted">Loading...</div>
            </article>
        </section>

        <section id="tab-ranking" class="grid hidden">
            <article class="card full">
                <h2>Global leaderboard</h2>
                <p class="muted">Top players ranked by experience.</p>
                <div id="ranking">Loading...</div>
            </article>
        </section>

        <section id="tab-missions" class="grid hidden">
            <article class="card full">
                <h2>Daily missions</h2>
                <p class="muted">
                    Complete objectives and collect experience.
                </p>
                <div id="mission-list"></div>
            </article>
        </section>

        <section id="tab-account" class="grid hidden">

            <article class="card">
                <h2>Login</h2>
                <input class="field" id="login-email"
                    type="email" placeholder="Email">
                <input class="field" id="login-password"
                    type="password" placeholder="Password">
                <button class="btn" id="login">Login</button>
                <button class="btn secondary" id="logout">Logout</button>
            </article>

            <article class="card">
                <h2>Create account</h2>
                <input class="field" id="signup-username"
                    maxlength="16" placeholder="Username">
                <input class="field" id="signup-email"
                    type="email" placeholder="Email">
                <input class="field" id="signup-password"
                    type="password" placeholder="Password (6+ characters)">
                <button class="btn" id="signup">Register</button>
            </article>

        </section>

        <footer class="footer">
            NEXORA 5.0 · POWERED BY SUPABASE
        </footer>

    </div>
    </div>
    `;

    /* =========================
       UTILITIES
    ========================= */

    const $ = id => document.getElementById(id);

    function safe(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function notify(text, error = false) {
        $("message").innerHTML =
            text ? `<div class="message ${error ? "error" : ""}">${safe(text)}</div>` : "";
    }

    function requireLogin() {
        if (!currentUser) {
            notify("Please log in first.", true);
            return false;
        }
        return true;
    }

    /* =========================
       NAVIGATION
    ========================= */

    function openTab(name) {
        currentTab = name;

        document.querySelectorAll("[id^='tab-']")
            .forEach(section => section.classList.add("hidden"));

        $("tab-" + name)?.classList.remove("hidden");

        document.querySelectorAll(".nav-btn")
            .forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.tab === name
                );
            });

        if (name === "ranking") loadRanking();
        if (name === "rooms") loadRooms();
        if (name === "missions") loadMissions();
    }

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.addEventListener("click", () => openTab(button.dataset.tab));
    });

    document.querySelectorAll("[data-goto]").forEach(button => {
        button.addEventListener("click", () => openTab(button.dataset.goto));
    });

    /* =========================
       PROFILE
    ========================= */

    function updateProfileDisplay(profile) {
        currentProfile = profile;

        $("user-label").textContent = currentUser
            ? "Player: " + (profile?.username || currentUser.email)
            : "Not connected";

        $("xp").textContent = profile?.xp ?? 0;
        $("games").textContent = profile?.games ?? 0;
        $("wins").textContent = profile?.wins ?? 0;
    }

    async function loadProfile() {
        if (!currentUser) {
            updateProfileDisplay(null);
            return;
        }

        const { data, error } = await db
            .from("nexora_profiles")
            .select("*")
            .eq("id", currentUser.id)
            .maybeSingle();

        if (error) throw error;

        if (data) {
            updateProfileDisplay(data);
            return;
        }

        let username = currentUser.user_metadata?.username ||
            (currentUser.email || "player").split("@")[0];

        username = username.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16);

        if (username.length < 3) {
            username = "player_" + currentUser.id.slice(0, 6);
        }

        const { data: created, error: createError } = await db
            .from("nexora_profiles")
            .insert({
                id: currentUser.id,
                username: username
            })
            .select()
            .single();

        if (createError) throw createError;

        updateProfileDisplay(created);
    }

    /* =========================
       AUTHENTICATION
    ========================= */

    async function signup() {
        try {
            const username = $("signup-username").value.trim();
            const email = $("signup-email").value.trim();
            const password = $("signup-password").value;

            if (username.length < 3 || username.length > 16) {
                throw new Error("Username must contain 3 to 16 characters.");
            }

            if (!email || password.length < 6) {
                throw new Error("Check your email and password.");
            }

            const { data, error } = await db.auth.signUp({
                email,
                password,
                options: {
                    data: { username }
                }
            });

            if (error) throw error;

            if (data.session) {
                currentUser = data.user;
                await loadProfile();
                notify("Account successfully created!");
                await loadRanking();
            } else {
                notify("Account created. Check your email to confirm registration.");
            }

        } catch (error) {
            notify(error.message, true);
        }
    }

    async function login() {
        try {
            const email = $("login-email").value.trim();
            const password = $("login-password").value;

            const { data, error } = await db.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            currentUser = data.user;

            await loadProfile();
            await loadRooms();

            notify("Successfully logged in!");

        } catch (error) {
            notify(error.message, true);
        }
    }

    async function logout() {
        const { error } = await db.auth.signOut();

        if (error) {
            notify(error.message, true);
            return;
        }

        currentUser = null;
        updateProfileDisplay(null);

        $("room-list").textContent = "Log in to see your rooms.";

        notify("You have been logged out.");
    }

    $("signup").addEventListener("click", signup);
    $("login").addEventListener("click", login);
    $("logout").addEventListener("click", logout);

    /* =========================
       GLOBAL RANKING
    ========================= */

    async function loadRanking() {
        const target = $("ranking");

        const { data, error } = await db
            .from("nexora_profiles")
            .select("username,xp,games,wins")
            .order("xp", { ascending: false })
            .limit(20);

        if (error) {
            target.textContent = error.message;
            return;
        }

        if (!data.length) {
            target.textContent = "No players yet.";
            return;
        }

        target.innerHTML = data.map((player, index) => `
            <div class="item">
                <div>
                    <strong>#${index + 1} ${safe(player.username)}</strong>
                    <div class="muted">
                        ${player.games} games · ${player.wins} wins
                    </div>
                </div>
                <span class="pill">${player.xp} XP</span>
            </div>
        `).join("");
    }

    /* =========================
       MULTIPLAYER ROOMS
    ========================= */

    function generateRoomCode() {
        const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        const bytes = crypto.getRandomValues(new Uint8Array(6));

        return Array.from(bytes, byte =>
            alphabet[byte % alphabet.length]
        ).join("");
    }

    async function createRoom() {
        try {
            if (!requireLogin()) return;

            const code = generateRoomCode();

            const { data: room, error } = await db
                .from("nexora_rooms")
                .insert({
                    code,
                    host_id: currentUser.id,
                    status: "waiting"
                })
                .select()
                .single();

            if (error) throw error;

            const { error: joinError } = await db
                .from("nexora_room_players")
                .insert({
                    room_id: room.id,
                    player_id: currentUser.id
                });

            if (joinError) {
                notify("Room created, but joining failed: " + joinError.message, true);
                return;
            }

            $("room-created").innerHTML = `
                <div class="message">
                    ROOM CREATED<br><br>
                    <strong style="font-size:25px;letter-spacing:4px">
                        ${safe(code)}
                    </strong>
                </div>
            `;

            await loadRooms();

            notify("Your room has been created!");

        } catch (error) {
            notify(error.message, true);
        }
    }

    async function joinRoom() {
        try {
            if (!requireLogin()) return;

            const code = $("room-code").value.trim().toUpperCase();

            if (!code) throw new Error("Enter a room code.");

            const { data: room, error } = await db
                .from("nexora_rooms")
                .select("id,code,status")
                .eq("code", code)
                .maybeSingle();

            if (error) throw error;

            if (!room) throw new Error("Room not found.");

            if (room.status !== "waiting") {
                throw new Error("This room is no longer waiting.");
            }

            const { error: joinError } = await db
                .from("nexora_room_players")
                .insert({
                    room_id: room.id,
                    player_id: currentUser.id
                });

            if (joinError && joinError.code !== "23505") {
                throw joinError;
            }

            await loadRooms();

            notify("Successfully joined room " + code);

        } catch (error) {
            notify(error.message, true);
        }
    }

    $("create-room").addEventListener("click", createRoom);
    $("join-room").addEventListener("click", joinRoom);

    async function loadRooms() {
        const target = $("room-list");

        if (!currentUser) {
            target.textContent = "Log in to see your rooms.";
            return;
        }

        const { data: memberships, error } = await db
            .from("nexora_room_players")
            .select("room_id,score,joined_at")
            .eq("player_id", currentUser.id)
            .order("joined_at", { ascending: false })
            .limit(20);

        if (error) {
            target.textContent = error.message;
            return;
        }

        if (!memberships.length) {
            target.textContent = "You have not joined any rooms yet.";
            return;
        }

        const ids = memberships.map(item => item.room_id);

        const { data: rooms, error: roomError } = await db
            .from("nexora_rooms")
            .select("id,code,status,created_at")
            .in("id", ids);

        if (roomError) {
            target.textContent = roomError.message;
            return;
        }

        target.innerHTML = rooms.map(room => `
            <div class="item">
                <div>
                    <strong>Room ${safe(room.code)}</strong>
                    <div class="muted">${safe(room.status)}</div>
                </div>
                <span class="pill">ROOM</span>
            </div>
        `).join("");
    }

    /* =========================
       MISSIONS
    ========================= */

    async function loadMissions() {
        const target = $("mission-list");

        if (!currentUser) {
            target.textContent = "Log in to view your missions.";
            return;
        }

        const { data, error } = await db
            .from("nexora_mission_claims")
            .select("mission_id")
            .eq("player_id", currentUser.id);

        if (error) {
            target.textContent = error.message;
            return;
        }

        const completed = new Set(
            (data || []).map(item => item.mission_id)
        );

        target.innerHTML = missions.map(mission => `
            <div class="item">
                <div>
                    <strong>${safe(mission.name)}</strong>
                    <div class="muted">${safe(mission.description)}</div>
                    <div class="muted">Reward: ${mission.xp} XP</div>
                </div>
                <span class="pill">
                    ${completed.has(mission.id) ? "CLAIMED" : "AVAILABLE"}
                </span>
            </div>
        `).join("");
    }

    /* =========================
       INITIALIZATION
    ========================= */

    function initializeSupabase() {
        const script = document.createElement("script");

        script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

        script.onload = async () => {
            try {
                db = window.supabase.createClient(
                    CONFIG.SUPABASE_URL,
                    CONFIG.SUPABASE_ANON_KEY
                );

                const { data, error } = await db.auth.getSession();

                if (error) throw error;

                currentUser = data.session?.user || null;

                if (currentUser) {
                    await loadProfile();
                    await loadRooms();
                }

                await loadRanking();

                notify("NEXORA connected to Supabase.");

                db.auth.onAuthStateChange((_event, session) => {
                    currentUser = session?.user || null;

                    // Run database operations outside the auth callback.
                    Promise.resolve().then(async () => {
                        try {
                            await loadProfile();
                            await loadRooms();

                            if (currentTab === "missions") {
                                await loadMissions();
                            }
                        } catch (error) {
                            notify(error.message, true);
                        }
                    });
                });

            } catch (error) {
                notify("Supabase error: " + error.message, true);
            }
        };

        script.onerror = () => {
            notify("Could not load Supabase. Check your internet connection.", true);
        };

        document.head.appendChild(script);
    }

    initializeSupabase();

})();
