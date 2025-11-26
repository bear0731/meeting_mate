# Meeting Mate - Desktop App

A premium, frontend-only desktop application for meeting transcription and summarization.

## Features
- **Real-time Transcription**: Uses the built-in Web Speech API (Free & Fast).
- **AI Summarization**: Generates summaries and To-Do lists using your OpenAI API Key.
- **One-Click Email**: Drafts an email with the meeting notes automatically.
- **Desktop Experience**: Runs as a native application using Electron.

## How to Run

1. **Install Dependencies** (if not already done):
   ```bash
   npm install
   ```

2. **Run in Development Mode**:
   ```bash
   npm run electron:dev
   ```
   This will open the desktop window with hot-reloading enabled.

3. **Build for Production**:
   ```bash
   npm run electron:build
   ```
   This will generate the executable file (e.g., `.dmg` on Mac) in the `dist` folder.

## Configuration
- **API Key**: Click the "Settings" icon in the top right to enter your OpenAI API Key. This is stored locally on your machine.
