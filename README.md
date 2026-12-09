# 🎮 Gachaport — A Gacha-Inspired Developer Portfolio

<p align="center">
  <strong>Not your usual developer portfolio.</strong>
  <br/>
  An interactive, game-inspired space where software development meets the world of gacha games.
</p>

<p align="center">
  <a href="https://gachaport-tan.vercel.app/">
    <img src="https://img.shields.io/badge/🌐_Live_Demo-Visit_Gachaport-00D9FF?style=for-the-badge" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/React-TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="React TypeScript" />
  <img src="https://img.shields.io/badge/Build-Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
</p>

<!-- Optional: Uncomment and add a screenshot or GIF preview below -->
<!--
<p align="center">
  <img src="public/assets/preview.png" alt="Gachaport Lobby Preview" width="800" />
</p>
-->

<p align="center">
  <img src="gachaport-banner.png"
       alt="Gachaport — A Portfolio Beyond the Ordinary"
       width="100%">
</p>

---

## ✨ What is Gachaport?

Gachaport is my attempt to rethink what a personal developer portfolio can look and feel like.

Inspired by the atmosphere and UI design of modern gacha games, it transforms a traditional portfolio into an interactive cosmic lobby.

Instead of navigating through ordinary sections, visitors can explore my profile, skills, projects, and achievements through a game-inspired interface, accompanied by **Rice**, an AI-powered companion.

The project combines frontend engineering, interactive environments, character integration, and AI-powered conversations into one experience.

## 🚀 Features

- **🎮 Gacha-Inspired Interface** — A custom game-style UI with a cosmic lobby environment.
- **🌌 Interactive Environment** — An immersive visual experience with 3D elements and layered UI components.
- **🤖 Meet Rice** — An AI-powered companion that can answer questions about my projects, skills, and GitHub activity.
- **🎭 Live2D Character Integration** — A persistent character stage that brings the interface to life.
- **📂 Dynamic GitHub Integration** — Automatically refreshes public GitHub repository information using GitHub Actions.
- **👤 Interactive Profile Panels** — Six dedicated panels showcasing different aspects of my developer journey.
- **📱 Responsive Experience** — Designed to make the portfolio accessible across different screen sizes.

## 🛠️ Tech Stack

| Technology     | Purpose                                      |
| -------------- | -------------------------------------------- |
| React          | Component-based UI                           |
| TypeScript     | Type-safe development                        |
| Vite           | Development and build tooling                |
| CSS            | Custom interface and animations              |
| Live2D         | Character integration                        |
| Groq API       | AI-powered Rice conversations                |
| Vercel         | Frontend hosting & serverless chat API       |
| GitHub Actions | Automated GitHub data updates and deployment |

## 🤖 Meet Rice

Rice isn't just a decorative character.

She's an AI-powered companion designed to help visitors explore my developer profile.

You can ask Rice questions about:

- My projects and what they do.
- Technologies used in my projects.
- My GitHub repositories and contributions.
- My development journey and technical interests.

Rice uses a Groq-powered backend, with GitHub repository information refreshed automatically through GitHub Actions.

## 🏗️ Project Architecture

```text
Gachaport/
│
├── api/
│   └── rice-chat.ts          # Serverless AI chat endpoint
│
├── public/
│   └── assets/               # Character and visual assets
│
├── src/
│   ├── components/           # UI components
│   ├── chat/                 # Rice persona and chat logic
│   └── ...                   # Application modules
│
├── .github/
│   └── workflows/            # GitHub Actions automation
│
├── github-data-config.json   # GitHub data configuration
├── github.json               # Refreshed GitHub snapshot
└── package.json
```

## 💻 Run Locally

### Prerequisites

- Node.js
- npm
- Git

### Installation

```bash
# Clone the repository
git clone [https://github.com/Arjun2066/Gachaport.git](https://github.com/Arjun2066/Gachaport.git)

# Navigate into the project
cd Gachaport

# Install dependencies
npm install

# Start development server
npm run dev
```

Open the localhost URL provided by Vite.

> **Note:** Running `npm run dev` starts the Vite frontend only. To test the serverless Rice AI endpoint locally, run `vercel dev` or configure `VITE_RICE_CHAT_API_URL` in your `.env` file to point to a deployed API instance.

### Build for Production

```bash
npm run build
```

The production build is generated in the `dist/` directory.

### Run Tests

```bash
npm test
```

## ⚙️ Rice AI Configuration

The AI chat backend uses a serverless API deployed on Vercel.

Configure the following environment variables in Vercel:

| Variable                | Purpose                         |
| ----------------------- | ------------------------------- |
| `GROQ_API_KEY`          | Secret Groq API key             |
| `GROQ_BASE_URL`         | Groq API endpoint               |
| `GROQ_MODEL`            | Main chat model                 |
| `GROQ_MAX_TOKENS`       | Response token limit            |
| `GROQ_TEMPERATURE`      | Response generation temperature |
| `GROQ_REASONING_EFFORT` | Reasoning configuration         |

For the frontend, configure:

```env
VITE_RICE_CHAT_API_URL=[https://your-project.vercel.app/api/rice-chat](https://your-project.vercel.app/api/rice-chat)
```

**Important:** Never expose `GROQ_API_KEY` in frontend code or commit it to the repository.

For detailed deployment instructions, environment configuration, GitHub Actions setup, and testing, see the repository documentation.

## 🔄 Automated GitHub Updates

Gachaport includes a GitHub Actions workflow that periodically refreshes my public GitHub profile and repository information.

The workflow:

- Fetches public repository information using GitHub's built-in token.
- Updates the local GitHub data snapshot.
- Preserves the previous valid snapshot if an API or rate-limit error occurs.
- Commits changes only when the generated data actually changes.
- Builds and deploys the updated portfolio.

## 🔒 Privacy

Rice sends visitor questions and limited recent conversation context to Groq to generate responses.

- Chat messages are not stored by the application.
- Message text is not written to the Vercel function logs.
- The Groq API key remains server-side.
- Vercel may retain request metadata according to its platform policies.

## 🎨 Artwork & Credits

This project features an original portfolio layout and implementation.

- Wuthering Waves artwork © Kuro Games. Used as credited fan-made artwork. This project is unofficial and is not endorsed by Kuro Games.
- Live2D sample data © Live2D Inc., used according to its applicable terms.
- Lobby background artwork created by me.
- Website implementation and original code © Arjun Verma.

Third-party artwork, Live2D assets, and the Cubism Core SDK are not covered by any license applied to this repository's original code.

---

## 🌟 Why I Built This

I wanted to experiment with something beyond the usual portfolio template.

Gachaport gave me an opportunity to explore interactive frontend development, character integration, AI-powered applications, serverless architecture, and automated workflows while building something that reflects my interests.

It's both a personal portfolio and an ongoing engineering experiment.

**If you like the idea, feel free to explore the project, star the repository ⭐, and share your thoughts!**

<p align="center">
  <strong>Built with ❤️ by Arjun Verma</strong>
  <br/>
  <a href="https://github.com/Arjun2066">GitHub</a> •
  <a href="https://gachaport-tan.vercel.app/">Live Portfolio</a>
</p>
