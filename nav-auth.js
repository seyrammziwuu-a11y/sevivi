/**
 * nav-auth.js
 * Injects Login button (or username + Logout) into the existing navbar.
 * Include this script at the bottom of any page that uses the main navbar.
 */
(function () {
  function injectNavAuth() {
    const nav = document.querySelector('nav ul');
    if (!nav) return;

    // Login link item
    const loginLi = document.createElement('li');
    loginLi.id = 'nav-login-link';
    loginLi.innerHTML = '<a href="login.html" class="nav-cta">Login</a>';
    nav.appendChild(loginLi);

    // User menu item (hidden by default)
    const userLi = document.createElement('li');
    userLi.id = 'nav-user-menu';
    userLi.style.display = 'none';
    userLi.style.alignItems = 'center';
    userLi.style.gap = '10px';
    userLi.innerHTML = `
      <a href="profile.html" id="nav-username" style="color:#7bbf2a;font-weight:700;font-size:0.85rem;text-decoration:none;letter-spacing:0.5px;">@user</a>
      <button class="nav-logout-btn" onclick="logout()">Logout</button>
    `;
    nav.appendChild(userLi);

    updateNavAuth();

    // Hamburger toggle logic
    const hamburger = document.getElementById('hamburger');
    const navUl = document.getElementById('nav-ul');
    if (hamburger && navUl) {
      hamburger.addEventListener('click', function() {
        navUl.classList.toggle('active');
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectNavAuth);
  } else {
    injectNavAuth();
  }
})();
