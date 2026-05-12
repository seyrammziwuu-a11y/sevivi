/**
 * auth.js — Sevivi Juice Authentication System
 * Powered by Supabase Backend
 */

const SESSION_KEY = 'sevivi_session';
let supabaseClient = null;

/* ── Supabase Configuration ───────────────────────────────── */
// IMPORTANT: Please replace these with your actual Supabase project details!
const SUPABASE_URL = 'https://uttujmizbqtmpzyezaai.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV0dHVqbWl6YnF0bXB6eWV6YWFpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyMDgzMDEsImV4cCI6MjA5Mjc4NDMwMX0.gYmcQ9qDrkm9pbnxGhTym2whVUDlFenPQV0Rb8YWKnQ';

async function getSupabase() {
  if (!supabaseClient) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return supabaseClient;
}

/* ── Session helpers ──────────────────────────────────────── */

function setSession(user) {
  // Store user info natively for synchronous navbar rendering
  const session = {
    id: user.id,
    email: user.email,
    username: user.user_metadata?.username || user.email.split('@')[0],
    fullName: user.user_metadata?.fullName || 'User'
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function getSession() {
  return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function isLoggedIn() {
  return getSession() !== null;
}

/* ── Auth actions ─────────────────────────────────────────── */

async function signup(fullName, username, email, password) {
  if (!fullName || !username || !email || !password) return { ok: false, msg: 'All fields are required.' };
  if (password.length < 6) return { ok: false, msg: 'Password must be at least 6 characters.' };

  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { fullName, username } // stores directly into user metadata!
      }
    });

    if (error) return { ok: false, msg: error.message };

    // Also insert into our custom PUBLIC database table for assignment requirements
    if (data.user) {
      await supabase.from('sevivi_users').insert([{
        id: data.user.id,
        full_name: fullName,
        username: username,
        email: email
      }]);
    }

    return { ok: true, user: data.user };
  } catch (err) {
    return { ok: false, msg: 'Failed to connect to Supabase.' };
  }
}

async function login(email, password) {
  if (!email || !password) return { ok: false, msg: 'Please enter your credentials.' };

  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) return { ok: false, msg: error.message };

    if (data.user) {
      setSession(data.user);
    }
    return { ok: true, user: data.user };
  } catch (err) {
    return { ok: false, msg: 'Failed to connect to Supabase.' };
  }
}

async function logout() {
  try {
    const supabase = await getSupabase();
    await supabase.auth.signOut();
  } catch (e) { }

  clearSession();
  window.location.href = 'index.html';
}

async function resetPassword(email) {
  if (!email) return { ok: false, msg: 'Email is required.' };

  try {
    const supabase = await getSupabase();
    // Secuely sends a password reset magic link to the user's email address
    const { error } = await supabase.auth.resetPasswordForEmail(email);

    if (error) return { ok: false, msg: error.message };
    return { ok: true, msg: 'A password reset link has been securely sent to your email.' };
  } catch (err) {
    return { ok: false, msg: 'Failed to connect to Supabase.' };
  }
}

/* ── Guard: redirect to login if not authenticated ────────── */

function requireAuth() {
  if (!isLoggedIn()) {
    window.location.href = 'login.html';
  }
}

/* ── Guard: redirect to profile if already logged in ─────── */

function redirectIfLoggedIn(dest) {
  if (isLoggedIn()) {
    window.location.href = dest || 'profile.html';
  }
}

/* ── Inject navbar auth state ─────────────────────────────── */

function updateNavAuth() {
  const session = getSession();
  const loginLink = document.getElementById('nav-login-link');
  const userMenu = document.getElementById('nav-user-menu');
  const usernameDisplay = document.getElementById('nav-username');

  if (session) {
    if (loginLink) loginLink.style.display = 'none';
    if (userMenu) userMenu.style.display = 'flex';
    if (usernameDisplay) usernameDisplay.textContent = '@' + session.username;
  } else {
    if (loginLink) loginLink.style.display = '';
    if (userMenu) userMenu.style.display = 'none';
  }
}
