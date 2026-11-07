# CradLearn Communicate With AI

An interactive English learning web application featuring AI-powered conversations with 3D/VTuber avatars.

## Features

- **Local Chat Contexts**: Learning contexts stored as local JSON files in folder structure for easy management
- **Ephemeral Chat History**: All conversations are stored in browser memory and cleared on reload
- **3D/VTuber Video Calls**: Interactive 3D avatar rendering using Three.js and React Three Fiber with blinking eyes and mouth sync
- **Voice Interaction**: Web Speech API for Speech-to-Text (STT) and Text-to-Speech (TTS) with lip-sync animations
- **AI-Powered Conversations**: Contextual English practice using Google Gemini
- **Grammar Checking**: Real-time grammar feedback with correction suggestions
- **Responsive UI**: Built with Next.js 14, Tailwind CSS, and modern React patterns with dark cyber theme

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS with custom brand/cyber color scheme
- **3D Rendering**: Three.js, @react-three/fiber, @react-three/drei
- **AI Engine**: Google Gemini (gemini-1.5-flash)
- **Icons**: Lucide React
- **Deployment**: Vercel-ready

## Project Structure

```
CradLearn_Communicate_With_AI/
├── app/
│   ├── api/
│   │   ├── chat/                 # AI chat API endpoint
│   │   └── contexts/             # Context loading from local folders
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                  # Main application page
├── chats/                        # Chat context folders
│   ├── airport-check-in/
│   │   └── config.json
│   ├── job-interview/
│   │   └── config.json
│   ├── ordering-coffee/
│   │   └── config.json
│   └── ... (more contexts)
├── components/
│   ├── Sidebar.tsx               # Context selection with search/filter
│   ├── ChatWindow.tsx           # Main chat interface with grammar feedback
│   └── VideoCall.tsx            # 3D avatar with Web Speech API
├── lib/
│   └── grammarChecker.ts         # Grammar checking utility
├── types/
│   └── chat.ts                  # TypeScript type definitions
└── .env.local.example           # Environment variables template
```

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Google Gemini API key

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/cardlearn_communicate_ai.git
cd cardlearn_communicate_ai
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.local.example .env.local
```

4. Edit `.env.local` and add your API key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### Obtaining API Key

**Google Gemini API Key:**
1. Go to https://makersuite.google.com/app/apikey
2. Create a new API key
3. Copy it to your `.env.local` file

### Running Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Adding New Chat Contexts

To add a new chat context:

1. Create a new folder in the `chats/` directory
2. Add a `config.json` file with the following structure:

```json
{
  "id": "context-id",
  "title": "Context Title",
  "description": "Short description of the context",
  "category": "Category Name",
  "difficulty": "Beginner|Intermediate|Advanced",
  "icon": "🎯",
  "systemPrompt": "You are [role]. [Instructions for AI behavior...]"
}
```

Example:
```json
{
  "id": "restaurant-ordering",
  "title": "Restaurant Ordering",
  "description": "Practice ordering food at a restaurant.",
  "category": "Food",
  "difficulty": "Beginner",
  "icon": "🍽️",
  "systemPrompt": "You are a waiter at a nice restaurant. Help the customer with menu recommendations, take their order, and handle special dietary requests."
}
```

The context will automatically appear in the sidebar after refresh.

## Deployment

### Vercel Deployment

1. Push your code to GitHub:
```bash
git add .
git commit -m "Initial commit"
git push origin main
```

2. Go to [Vercel](https://vercel.com) and click "Add New Project"

3. Import your GitHub repository

4. Configure environment variables in Vercel:
   - `GEMINI_API_KEY`

5. Click "Deploy"

Vercel will automatically build and deploy your Next.js application.

### Environment Variables in Vercel

After deployment, add your environment variables:
1. Go to your project in Vercel
2. Navigate to Settings > Environment Variables
3. Add `GEMINI_API_KEY` from your `.env.local` file
4. Redeploy your project

## Data Privacy

This application is designed with privacy in mind:
- **Ephemeral Storage**: All chat messages are stored only in browser memory (React state)
- **No Persistence**: Chat history is automatically cleared when the user reloads or closes the browser
- **No Database Storage**: Conversations are not saved to any database
- **Client-Side Only**: No server-side storage of user conversations

## Customization

### Changing AI Model

Edit `app/api/chat/route.ts` to change the Gemini model:
```typescript
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-pro' }) // or 'gemini-1.5-flash', etc.
```

### Custom 3D Models

Replace the VTuber avatar in `components/VideoCall.tsx` with custom 3D models:
```typescript
import { useGLTF } from '@react-three/drei'

function CustomModel({ modelPath }: { modelPath: string }) {
  const { scene } = useGLTF(modelPath)
  return <primitive object={scene} />
}
```

### Adding Custom VTuber per Context

Each chat context folder can include custom VTuber model files in the future. Add a `vtuber.json` config to specify model path and animations for that specific context.

## License

MIT License - feel free to use this project for learning and development.

## Support

For issues or questions, please open an issue on GitHub.
