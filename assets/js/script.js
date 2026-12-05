"use strict";

/* ==========================================================================
   Config
   ========================================================================== */

const THEME_KEY = "theme-preference";
const THEMES = ["system", "light", "dark"];
const FEEDBACK_DURATION = 1400; // ms: email bubble and spread-out icon stack

const queries = {
    prefersDark: window.matchMedia("(prefers-color-scheme: dark)"),
    // Keep in sync with the 440px breakpoint in style.css, where the icons overlap.
    compactHeader: window.matchMedia("(max-width: 440px)"),
    // Keep in sync with the 660px breakpoint in style.css, where the card grid becomes one column.
    singleColumn: window.matchMedia("(max-width: 660px)"),
    touchDevice: window.matchMedia("(hover: none) and (any-pointer: coarse)"),
};

/* ==========================================================================
   Elements
   ========================================================================== */

const $ = (selector) => document.querySelector(selector);

const emailButton = $("#email");
const headerAvatar = $("#header-img");
const socialLinks = $("#social-links");
const themeToggle = $("#theme-toggle");
const contactForm = $("#contact-form");
const contactStatus = $("#contact-status");
const gotoTopButton = $("#goto-top-button");

const EMAIL_ADDRESS = emailButton.textContent.trim();

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/* ==========================================================================
   Header: overlapping social icons (small screens)
   The stack is tucked by default. A tap spreads it out, then it folds back.
   Spacing for each state lives in style.css (.is-expanded / .is-tucked).
   ========================================================================== */

let stackTimer;

const setStackState = (state) => {
    socialLinks.classList.toggle("is-expanded", state === "expanded");
    socialLinks.classList.toggle("is-tucked", state === "tucked");
};

const resetStack = () => {
    window.clearTimeout(stackTimer);
    setStackState(null);
};

const showStack = (state) => {
    window.clearTimeout(stackTimer);
    setStackState(state);
    stackTimer = window.setTimeout(resetStack, FEEDBACK_DURATION);
};

socialLinks.addEventListener("click", (event) => {
    const isSpreadOut = socialLinks.classList.contains("is-expanded");
    if (!queries.compactHeader.matches || isSpreadOut) return;

    // First tap only spreads the icons; the next tap follows the link.
    event.preventDefault();
    event.stopPropagation();
    showStack("expanded");
});

document.addEventListener("click", resetStack);

/* ==========================================================================
   Header: copy email
   ========================================================================== */

let emailMessageTimer;

const showEmailMessage = (message) => {
    emailButton.dataset.message = message;
    emailButton.classList.add("is-copied");
    showStack("tucked"); // keeps the icons clear of the message bubble

    window.clearTimeout(emailMessageTimer);
    emailMessageTimer = window.setTimeout(() => {
        emailButton.classList.remove("is-copied");
    }, FEEDBACK_DURATION);
};

emailButton.addEventListener("click", async () => {
    let message = "Copied!";

    try {
        await navigator.clipboard.writeText(EMAIL_ADDRESS);
    } catch {
        message = "Copy failed";
    }

    showEmailMessage(message);
});

/* ==========================================================================
   Header: theme toggle (system > light > dark)
   ========================================================================== */

const getThemePreference = () => {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        return THEMES.includes(saved) ? saved : "system";
    } catch {
        return "system";
    }
};

const getNextTheme = (preference) => THEMES[(THEMES.indexOf(preference) + 1) % THEMES.length];

const applyTheme = (preference) => {
    const isDark = preference === "dark" || (preference === "system" && queries.prefersDark.matches);
    document.documentElement.dataset.theme = isDark ? "dark" : "light";

    themeToggle.dataset.theme = preference;
    themeToggle.title = `Theme: ${preference}`;
    themeToggle.setAttribute(
        "aria-label",
        `Theme: ${preference}. Switch to ${getNextTheme(preference)} theme.`
    );
};

themeToggle.addEventListener("click", () => {
    const next = getNextTheme(themeToggle.dataset.theme);

    try {
        localStorage.setItem(THEME_KEY, next);
    } catch {
        // Storage is blocked (e.g. private mode). The theme still changes for this visit.
    }

    applyTheme(next);
});

// Follow OS theme changes while the preference is "system".
queries.prefersDark.addEventListener("change", () => {
    if (themeToggle.dataset.theme === "system") applyTheme("system");
});

applyTheme(getThemePreference());

/* ==========================================================================
   Contact form: opens the visitor's email app with the message filled in
   ========================================================================== */

contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const { name, email, message } = Object.fromEntries(new FormData(contactForm));
    const subject = `Portfolio message from ${name}`;
    const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;

    contactStatus.textContent = "Opening your email app...";
    window.location.href =
        `mailto:${EMAIL_ADDRESS}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

/* ==========================================================================
   Go-to-top button
   Smooth scrolling comes from `scroll-behavior` in style.css, so it also
   respects prefers-reduced-motion.
   ========================================================================== */

gotoTopButton.addEventListener("click", () => {
    window.scrollTo({ top: 0 });
});

/* ==========================================================================
   Scroll effects
   Every effect runs from one requestAnimationFrame-throttled scroll listener.
   ========================================================================== */

// The avatar makes one full turn between the top and the bottom of the page.
const updateAvatarRotation = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = clamp(window.scrollY / maxScroll, 0, 1);
    headerAvatar.style.setProperty("--avatar-angle", `${progress * 360}deg`);
};

const updateGotoTopVisibility = () => {
    gotoTopButton.classList.toggle("is-visible", window.scrollY > 50);
};

const scrollEffects = [updateAvatarRotation, updateGotoTopVisibility];

// Touch devices have no hover, so scrolling drives the photo tilt and the card lift instead.
if (queries.touchDevice.matches) {
    const photoFrame = $("#intro-image-frame");
    const cards = document.querySelectorAll(".card");

    // Phones (one column): lift only the card the centre of the screen passes through.
    // Tablets (two columns): lift every card that is well inside the viewport, so a row lifts together.
    const updateCardLift = () => {
        const viewportHeight = window.innerHeight;
        const viewportCenter = viewportHeight / 2;
        const isSingleColumn = queries.singleColumn.matches;

        cards.forEach((card) => {
            const { top, bottom } = card.getBoundingClientRect();
            const isLifted = isSingleColumn
                ? top <= viewportCenter && bottom >= viewportCenter
                : top < viewportHeight * 0.75 && bottom > viewportHeight * 0.25;

            card.classList.toggle("is-lifted", isLifted);
        });
    };

    const updateImageTilt = () => {
        const scrollRange = Math.max(1, window.innerHeight * 1.25);
        const progress = clamp(window.scrollY / scrollRange, 0, 1);
        const tilt = Math.sin(progress * Math.PI) * 12;
        photoFrame.style.setProperty("--scroll-tilt", `${tilt}deg`);
    };

    photoFrame.classList.add("is-scroll-active");
    scrollEffects.push(updateImageTilt, updateCardLift);
}

let scrollFramePending = false;

const runScrollEffects = () => {
    scrollEffects.forEach((effect) => effect());
    scrollFramePending = false;
};

const requestScrollEffects = () => {
    if (scrollFramePending) return;
    scrollFramePending = true;
    window.requestAnimationFrame(runScrollEffects);
};

window.addEventListener("scroll", requestScrollEffects, { passive: true });
window.addEventListener("resize", requestScrollEffects); // layout, and the one/two-column mode, can change

runScrollEffects();
