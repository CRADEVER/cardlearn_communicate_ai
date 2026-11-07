# CradLearn Communicate With AI

An interactive English learning web application featuring AI-powered conversations with 3D/VTuber avatars.

## Features

- **Modular Context Architecture**: Each chat session has its own folder with unique prompts, 3D models, and metadata
- **Ephemeral Chat History**: All conversations are stored in browser memory and cleared on reload
- **3D/VTuber Video Calls**: Interactive 3D avatar rendering using Three.js and React Three Fiber
- **AI-Powered Conversations**: Contextual English practice using Google Gemini
- **Supabase Integration**: Ready for database and storage integration
- **Responsive UI**: Built with Next.js 14, Tailwind CSS, and modern React patterns

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS
- **3D Rendering**: Three.js, @react-three/fiber, @react-three/drei
- **AI Engine**: Google Gemini (gemini-1.5-flash)
- **Database/Storage**: Supabase
- **Deployment**: Vercel-ready

## Project Structure

```
CradLearn_Communicate_With_AI/
├── Chat/                          # Modular context folders
│   ├── Ordering_Food/            # Restaurant ordering context
│   │   ├── metadata.json         # Context metadata (title, description, icon)
│   │   ├── prompt.txt            # System prompt for AI role
│   │   └── model.json            # 3D model configuration
│   └── Job_Interview/            # Job interview context
│       ├── metadata.json
│       ├── prompt.txt
│       └── model.json
├── app/
│   ├── api/
│   │   ├── chat/                 # AI chat API endpoint
│   │   └── contexts/             # Context loading API endpoint
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                  # Main application page
├── components/
│   ├── Sidebar.tsx               # Context selection sidebar
│   ├── ChatWindow.tsx           # Main chat interface
│   └── VideoCall.tsx            # 3D avatar video call modal
├── lib/
│   ├── supabase.ts              # Supabase client configuration
│   └── loadChatContexts.ts      # Context loading utility
├── types/
│   └── chat.ts                  # TypeScript type definitions
└── .env.local.example           # Environment variables template
```

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Google Gemini API key
- Supabase project (optional, for future features)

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

4. Edit `.env.local` and add your API keys:
```env
GEMINI_API_KEY=your_gemini_api_key_here
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

### Obtaining API Keys

**Google Gemini API Key:**
1. Go to https://makersuite.google.com/app/apikey
2. Create a new API key
3. Copy it to your `.env.local` file

**Supabase Configuration (Optional):**
1. Go to https://supabase.com
2. Create a new project named `cardlearn_communicate_ai`
3. Navigate to Project Settings > API
4. Copy the Project URL and Anon Key to your `.env.local`

### Running Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Adding New Chat Contexts

To add a new chat context:

1. Create a new folder in `Chat/` (e.g., `Chat/Hotel_Checkin/`)
2. Add three required files:
   - `metadata.json`: Context information
   - `prompt.txt`: AI system prompt
   - `model.json`: 3D model configuration

Example structure:
```json
// metadata.json
{
  "id": "hotel_checkin",
  "title": "Hotel Check-in",
  "description": "Practice checking into a hotel",
  "icon": "🏨"
}
```

```json
// model.json
{
  "type": "3d",
  "color": "#9B59B6",
  "animation": "idle"
}
```

The context will automatically appear in the sidebar after restart.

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
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

5. Click "Deploy"

Vercel will automatically build and deploy your Next.js application.

### Environment Variables in Vercel

After deployment, add your environment variables:
1. Go to your project in Vercel
2. Navigate to Settings > Environment Variables
3. Add each variable from your `.env.local` file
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

Replace the simple sphere in `components/VideoCall.tsx` with custom 3D models:
```typescript
import { useGLTF } from '@react-three/drei'

function CustomModel({ modelPath }: { modelPath: string }) {
  const { scene } = useGLTF(modelPath)
  return <primitive object={scene} />
}
```

## License

MIT License - feel free to use this project for learning and development.

## Support

For issues or questions, please open an issue on GitHub.
