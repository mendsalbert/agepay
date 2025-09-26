# AI Chatbot with Gemini

A modern chatbot application built with Next.js, shadcn/ui, and Google Gemini AI. Features a beautiful chat interface with real-time messaging capabilities.

## Features

- 🤖 Powered by Google Gemini AI
- 💬 Real-time chat interface
- 🎨 Beautiful UI with shadcn/ui components
- 📱 Responsive design
- 🌙 Dark mode support
- ⚡ Fast and efficient

## Getting Started

### Prerequisites

- Node.js 18+
- A Google Gemini API key

### Installation

1. Clone the repository:

```bash
git clone <your-repo-url>
cd testsprite
```

2. Install dependencies:

```bash
npm install
```

3. Set up your environment variables:
   Create a `.env.local` file in the root directory:

```bash
GEMINI_API_KEY=your_gemini_api_key_here
```

4. Get your Gemini API key:

   - Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Create a new API key
   - Copy the key to your `.env.local` file

5. Run the development server:

```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser

## Usage

1. Start a conversation by typing a message in the chat input
2. Press Enter or click the Send button to send your message
3. The AI will respond using Google Gemini
4. Continue the conversation naturally

## Tech Stack

- **Framework**: Next.js 15
- **UI Components**: shadcn/ui
- **Styling**: Tailwind CSS
- **AI**: Google Gemini API
- **Icons**: Lucide React
- **TypeScript**: Full type safety

## Project Structure

```
├── app/
│   ├── api/chat/          # API route for Gemini integration
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Main page
├── components/
│   ├── ui/                # shadcn/ui components
│   ├── chat-interface.tsx # Main chat component
│   └── chat-message.tsx   # Individual message component
└── lib/
    └── utils.ts           # Utility functions
```

## Customization

You can customize the chatbot by:

- Modifying the AI model in `app/api/chat/route.ts`
- Changing the UI components in `components/`
- Updating the styling in `app/globals.css`
- Adding new features like file uploads or voice messages

## Deployment

Deploy on Vercel:

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Add your `GEMINI_API_KEY` to the environment variables
4. Deploy!

## License

MIT License
