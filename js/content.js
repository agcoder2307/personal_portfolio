// ─────────────────────────────────────────────────────────────
//  PORTFOLIO CONTENT — edit this file to make the site yours.
//  Each section is one room in the backrooms. Captain Clark walks
//  the visitor to the room and the section is pinned to the wall.
// ─────────────────────────────────────────────────────────────

export const PROFILE = {
  name: "Abbos Gaibullaev",
  role: "Senior Frontend Developer",
  tagline: "Lost in the backrooms. Building things on the way out.",
};

export const SECTIONS = [
  {
    id: "about",
    label: "About Me",
    clarkSays:
      "Right this way, matey. This is where ye learn who built this place.",
    title: "About Me",
    subtitle: "Creative developer · Designer · Curious about everything",
    paragraphs: [
      "I build effective and comfortable CRM and ERP products for different companies. And I also design and build interactive experiences for the web — from fast, accessible product interfaces to real‑time 3D worlds like this one.",
      "I care about the small details: motion that feels right, interfaces that explain themselves, and code the next person can read.",
      "When I am not shipping, I am sketching, reading about game design, or wandering somewhere without a map.",
    ],
    tags: ["Based in Your City", "Open to work", "Remote friendly"],
  },
  {
    id: "experience",
    label: "Experience",
    clarkSays: "Mind the damp carpet. Here be the voyages so far.",
    title: "Experience",
    subtitle: "Where I have worked",
    items: [
      {
        heading: "Senior Frontend Engineer",
        meta: "SQB Bank · 2026 – Present",
        text: "Lead the design system. Cut load time by 40%.",
      },
      {
        heading: "Frontend Developer",
        meta: "Tax Committee · 2025 – 2026",
        text: "Built dashboards and data visualisations used by 20k+ people every day.",
      },
      {
        heading: "Web Designer",
        meta: "Small outsource company · 2021 – 2024",
        text: "Designed and built marketing sites and interactive campaigns for clients.",
      },
      {
        heading: "Intern",
        meta: "Healthcare Ministry · 2021",
        text: "Prototyped UI ideas and learned to love good typography.",
      },
    ],
  },
  {
    id: "work",
    label: "Work",
    clarkSays: "Aye, the work. Every scratch on these walls was earned.",
    title: "Selected Work",
    subtitle: "Client and studio work",
    items: [
      {
        heading: "Brand Site — Client One",
        meta: "Design · WebGL · 2025",
        text: "Scroll‑driven 3D story for a product launch. Awwwards honourable mention.",
      },
      {
        heading: "Museum Kiosk — Client Three",
        meta: "Three.js · Touch · 2025",
        text: "Interactive exhibit running 12 hours a day on site.",
      },
      {
        heading: "Booking Platform — Client Two",
        meta: "React  · 2024",
        text: "Rebuilt the booking flow; conversion up 18%.",
      },
      {
        heading: "Design System — Client Four",
        meta: "Figma · Storybook · 2022",
        text: "60+ components shared across four product teams.",
      },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    clarkSays: "The treasure room! Side projects, built for the love of it.",
    title: "Projects",
    subtitle: "Personal builds and experiments",
    items: [
      {
        heading: "Backrooms Portfolio",
        meta: "Three.js · GLSL",
        text: "This site. A procedurally animated guide walks you through a liminal space.",
      },
      {
        heading: "SQB Pulse",
        meta: "React · Tailwind · WebSocket",
        text: "A real-time dashboard for monitoring SQB's key metrics.",
      },
      {
        heading: "Virtual Kassa",
        meta: "React · CSS · Figma",
        text: "A virtual cash register for training retail staff, with a focus on accessibility and usability.",
      },
      {
        heading: "Kiber.uz",
        meta: "React · CSS · Figma",
        text: "A platform for invoice documents and payments, designed for small businesses in Uzbekistan.",
      },
    ],
  },
  {
    id: "skills",
    label: "Skills",
    clarkSays:
      "Every good crew needs a full kit. Here be the tools of the trade.",
    title: "Skills",
    subtitle: "Tools I reach for",
    groups: [
      {
        heading: "Frontend",
        tags: [
          "TypeScript",
          "React",
          "Tailwind CSS",
          "Git",
          "CSS / Sass",
          "Accessibility",
        ],
      },
      {
        heading: "3D & Motion",
        tags: ["Three.js", "GLSL", "Blender", "GSAP", "WebGPU"],
      },
      {
        heading: "Design",
        tags: ["Figma", "Prototyping", "Design Systems", "Typography"],
      },
    ],
  },
  {
    id: "contact",
    label: "Contact",
    clarkSays:
      "The lift be right behind us. Send word before ye leave the backrooms!",
    title: "Contact",
    subtitle: "Let us build something together",
    paragraphs: [
      "Have a project, a role or just a strange idea? My inbox is open.",
    ],
    links: [
      {
        label: "Email",
        value: "abbosxd@mail.ru",
        href: "mailto:abbosxd@mail.ru",
      },
      {
        label: "GitHub",
        value: "github.com/agcoder2307",
        href: "https://github.com/agcoder2307",
      },
      { label: "Resume", value: "Download PDF", href: "#" },
    ],
  },
];

// Lines Captain Clark says at the start and when returning to the lift.
export const CLARK_LINES = {
  intro: `Ahoy! Captain Clark at yer service. Ye've no-clipped into the backrooms of ${PROFILE.name}. Pick a room and I'll lead the way.`,
  lobby: "Back at the lift. Where to next, matey?",
  walking: [
    "Follow me!",
    "Stay close. These halls all look the same…",
    "Hear that hum? Ignore it.",
    "Almost there…",
  ],
};
