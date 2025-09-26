import { ChatInterface } from "@/components/chat-interface";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground py-4 sm:py-8">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-4 sm:mb-8">
          <h1 className="text-2xl sm:text-4xl font-bold text-foreground mb-2">
            AI Chatbot
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Chat with an AI assistant powered by Google Gemini
          </p>
        </div>
        <ChatInterface />
      </div>
    </div>
  );
}
