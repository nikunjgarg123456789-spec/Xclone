// Replies, nested replies and AI replies.
//   key      unique id of this reply (used by nested replies)
//   to       key of the post or reply it answers (keys from posts.js or here)
//   by       author code (see users.js)
//   ago      minutes ago
//   ai       optional AI reply details; the author must be an AI account

export const repliesData = [
  { key: "r1", to: "p5", by: "cc", ago: 2950,
    text: "We will be there! Registering two teams from the club. #hackathon" },
  { key: "r2", to: "r1", by: "cp", ago: 2900,
    text: "Great, see you at the activity centre. Bring your student IDs." },
  { key: "r3", to: "p8", by: "dn", ago: 2150,
    text: "Is a team of 4 the maximum, or can we be 5?" },
  { key: "r4", to: "r3", by: "cc", ago: 2100,
    text: "Maximum is 4 per team, as per the rules on the registration form." },
  { key: "r5", to: "r4", by: "dn", ago: 2080,
    text: "Understood, thanks for the quick reply!" },
  { key: "r6", to: "p13", by: "cc", ago: 1550,
    text: "Compound indexes helped us a lot on the events dashboard. #mongodb" },
  { key: "r7", to: "p3", by: "cp", ago: 3500,
    text: "Tried it on a physics question and the answer was clear and short." },
  { key: "r8", to: "p16", by: "cp", ago: 1100,
    text: "Cannot wait! Who is the opponent in the final?" },
  { key: "r9", to: "r8", by: "sd", ago: 1080,
    text: "The final is against the engineering college team." },
  { key: "r10", to: "p18", by: "tt", ago: 800,
    text: "Brilliant result, well done to the whole squad!" },

  // AI replies: written by the tagged AI account, labelled with the model
  // that produced them.
  { key: "ai1", to: "p19", by: "gm", ago: 690,
    text: "Both are great first languages.\n\n- **Python** reads almost like English and is ideal for data and AI.\n- **JavaScript** runs in every browser, so you can build something visible on day one.\n\nPick the one that matches what you want to build first.",
    ai: { provider: "gemini", model: "gemini-demo", mode: "direct", taskType: null, tokens: 96, latency: 640 } },
  { key: "ai2", to: "p3", by: "gk", ago: 3550,
    text: "Tag @grok in a post or a reply. It reads the thread, decides whether the question is about coding, reasoning, creative writing or a quick fact, and routes it to the best available model.",
    ai: { provider: "groq", model: "groq-demo", mode: "auto", taskType: "factual", tokens: 72, latency: 410 } },
  { key: "r11", to: "ai1", by: "tt", ago: 680,
    text: "Thanks @gemini! I am going with JavaScript." },
];
