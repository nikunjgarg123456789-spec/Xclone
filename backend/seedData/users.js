// Seed accounts: 6 themed human accounts (tech, campus, news, sports) and
// the 4 AI accounts that answer when they are tagged.
//
// Short codes keep the engagement lists in posts.js compact.

export const CODES = {
  tt: "techtalk",
  cp: "campuspulse",
  cc: "codingclub",
  gb: "globalbrief",
  dn: "devnotes",
  sd: "sportsdesk",
  gk: "grok",
  gm: "gemini",
  gq: "groq",
  or: "openrouter",
};

export const usersData = [
  {
    username: "grok",
    handle: "@grok",
    name: "Grok",
    bio: "Auto-routing AI. Tag me and I pick the best model for your question.",
  },
  {
    username: "gemini",
    handle: "@gemini",
    name: "Gemini",
    bio: "AI assistant by Google. Tag me to get an answer from Gemini.",
  },
  {
    username: "groq",
    handle: "@groq",
    name: "Groq",
    bio: "Fast AI inference. Tag me to get an answer from Groq.",
  },
  {
    username: "openrouter",
    handle: "@openrouter",
    name: "OpenRouter",
    bio: "One API, many models. Tag me to get an answer from OpenRouter.",
  },
  {
    username: "techtalk",
    handle: "@techtalk",
    name: "Tech Talk Daily",
    bio: "Daily briefings on gadgets, software and startups.",
  },
  {
    username: "campuspulse",
    handle: "@campuspulse",
    name: "Campus Pulse",
    bio: "News, events and notices from around the campus.",
  },
  {
    username: "codingclub",
    handle: "@codingclub",
    name: "Campus Coding Club",
    bio: "Weekly workshops, hackathons and open-source nights.",
  },
  {
    username: "globalbrief",
    handle: "@globalbrief",
    name: "Global Brief",
    bio: "Headlines and context, without the noise.",
  },
  {
    username: "devnotes",
    handle: "@devnotes",
    name: "Dev Notes",
    bio: "Short tips on JavaScript, Node.js and databases.",
  },
  {
    username: "sportsdesk",
    handle: "@sportsdesk",
    name: "Sports Desk",
    bio: "Scores, fixtures and inter-college sports updates.",
  },
];

// Who follows whom (usernames)
export const followData = [
  ["techtalk", ["campuspulse", "codingclub", "globalbrief", "devnotes", "grok", "gemini"]],
  ["campuspulse", ["techtalk", "codingclub", "sportsdesk", "globalbrief"]],
  ["codingclub", ["techtalk", "devnotes", "campuspulse", "grok", "groq"]],
  ["globalbrief", ["techtalk", "campuspulse", "sportsdesk"]],
  ["devnotes", ["techtalk", "codingclub", "grok", "groq", "openrouter"]],
  ["sportsdesk", ["campuspulse", "codingclub", "globalbrief"]],
];
