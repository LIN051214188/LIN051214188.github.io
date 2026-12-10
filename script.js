const root = document.documentElement;
const header = document.querySelector(".site-header");
const progress = document.querySelector(".scroll-progress span");
const themeToggle = document.querySelector("#theme-toggle");
const menuToggle = document.querySelector("#menu-toggle");
const mobileMenu = document.querySelector("#mobile-menu");
const commandText = document.querySelector("#command-text");
const terminalOutput = document.querySelector("#terminal-output");
const commandTabs = [...document.querySelectorAll("[data-command]")];

const storedTheme = localStorage.getItem("portfolio-theme");
const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
root.dataset.theme = storedTheme || (preferredDark ? "dark" : "light");

themeToggle.addEventListener("click", () => {
  const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = nextTheme;
  localStorage.setItem("portfolio-theme", nextTheme);
});

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  mobileMenu.classList.toggle("open", !isOpen);
});

mobileMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle.setAttribute("aria-expanded", "false");
    mobileMenu.classList.remove("open");
  });
});

function updateScrollUI() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progressValue = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
  progress.style.width = `${progressValue}%`;
  header.classList.toggle("scrolled", window.scrollY > 16);
}

window.addEventListener("scroll", updateScrollUI, { passive: true });
updateScrollUI();

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll("[data-reveal]").forEach((element, index) => {
  element.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
  revealObserver.observe(element);
});

document.querySelector("#year").textContent = new Date().getFullYear();
document.querySelectorAll("[data-hostname]").forEach((node) => {
  node.textContent = window.location.hostname || "local preview";
});

const canvas = document.querySelector("#network-canvas");
const context = canvas.getContext("2d");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let nodes = [];
let animationFrame = 0;

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const count = Math.max(16, Math.min(28, Math.round(bounds.width / 18)));
  nodes = Array.from({ length: count }, (_, index) => ({
    x: (Math.sin(index * 12.9898) * 43758.5453 % 1 + 1) % 1 * bounds.width,
    y: (Math.sin(index * 78.233) * 19341.423 % 1 + 1) % 1 * bounds.height,
    vx: ((index % 5) - 2) * 0.08,
    vy: ((index % 7) - 3) * 0.055,
    radius: 1.6 + (index % 3) * 1.2,
  }));
}

function drawNetwork() {
  const bounds = canvas.getBoundingClientRect();
  const style = getComputedStyle(root);
  const accent = style.getPropertyValue("--accent").trim();
  const blue = style.getPropertyValue("--blue").trim();
  const lineColor = root.dataset.theme === "dark" ? "rgba(140,190,180,.16)" : "rgba(30,80,65,.12)";
  context.clearRect(0, 0, bounds.width, bounds.height);

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!reducedMotion) {
      node.x += node.vx;
      node.y += node.vy;
      if (node.x < 0 || node.x > bounds.width) node.vx *= -1;
      if (node.y < 0 || node.y > bounds.height) node.vy *= -1;
    }
    for (let j = i + 1; j < nodes.length; j += 1) {
      const other = nodes[j];
      const distance = Math.hypot(node.x - other.x, node.y - other.y);
      if (distance < 135) {
        context.beginPath();
        context.moveTo(node.x, node.y);
        context.lineTo(other.x, other.y);
        context.strokeStyle = lineColor;
        context.lineWidth = 1;
        context.stroke();
      }
    }
  }

  nodes.forEach((node, index) => {
    context.beginPath();
    context.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
    context.fillStyle = index % 5 === 0 ? blue : accent;
    context.globalAlpha = index % 3 === 0 ? 0.9 : 0.42;
    context.fill();
  });
  context.globalAlpha = 1;

  if (!reducedMotion) {
    animationFrame = requestAnimationFrame(drawNetwork);
  }
}

resizeCanvas();
drawNetwork();
window.addEventListener("resize", () => {
  cancelAnimationFrame(animationFrame);
  resizeCanvas();
  drawNetwork();
});

let networkEvidence = null;

function fallbackEvidence() {
  return {
    domain: window.location.hostname || "github.io",
    ipv4: "Awaiting deployment",
    ping: { average_ms: "--", min_ms: "--", max_ms: "--" },
    traceroute: [],
    traceroute_hop_count: 0,
    nslookup_text: "Network evidence will be published with the site.",
    ping_text: "Network evidence will be published with the site.",
    tracert_text: "Network evidence will be published with the site.",
    headers_text: "Network evidence will be published with the site.",
  };
}

async function loadEvidence() {
  try {
    const response = await fetch("network-results.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Evidence file not available");
    networkEvidence = await response.json();
  } catch {
    networkEvidence = fallbackEvidence();
  }
  document.querySelector("#evidence-ip").textContent = networkEvidence.ipv4 || "--";
  document.querySelector("#evidence-ping").textContent =
    networkEvidence.ping?.average_ms === "--"
      ? "-- ms"
      : `${networkEvidence.ping.average_ms} ms`;
  document.querySelector("#evidence-hops").textContent =
    networkEvidence.traceroute_hop_count ?? `${networkEvidence.traceroute?.length || "--"}`;
  document.querySelectorAll("[data-domain-label]").forEach((node) => {
    node.textContent = networkEvidence.domain;
  });
  showCommand(commandTabs[0]);
}

const commandMap = {
  nslookup: () => networkEvidence.nslookup_text,
  ping: () => networkEvidence.ping_text,
  tracert: () => networkEvidence.tracert_text,
  headers: () => networkEvidence.headers_text,
};

function showCommand(button) {
  commandTabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab === button)));
  const command = button.dataset.command;
  commandText.textContent = command === "headers" ? "curl -I" : command;
  terminalOutput.textContent = commandMap[command]?.() || "No evidence available.";
}

commandTabs.forEach((button) => {
  button.addEventListener("click", () => showCommand(button));
});

const protocolDetails = {
  dns: "DNS resolves the GitHub Pages hostname before any TCP connection can open.",
  tcp: "TCP provides ordered, reliable delivery for the encrypted HTTP conversation.",
  tls: "TLS authenticates the server and protects the response from observation or modification.",
  http: "HTTP carries the document, stylesheet, script, SVG, and evidence JSON to the browser.",
};

document.querySelectorAll(".protocol-step").forEach((step) => {
  step.addEventListener("click", () => {
    document.querySelectorAll(".protocol-step").forEach((item) => item.classList.remove("active"));
    step.classList.add("active");
    const detail = protocolDetails[step.dataset.protocol];
    if (detail) {
      terminalOutput.textContent = `${step.dataset.protocol.toUpperCase()} LAYER\n${detail}`;
      commandText.textContent = `inspect ${step.dataset.protocol}`;
    }
  });
});

loadEvidence();
