import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { AIChatBox, type Message } from "@/components/AIChatBox";
import { Bot } from "lucide-react";

const SUGGESTED_PROMPTS = [
  "Search for contacts in Dubai Marina",
  "How many duplicate records exist?",
  "Show me the top buyers by status",
  "Find contacts with phone number 050",
  "What boards have the most contacts?",
  "Explain the data normalization process",
];

export default function AIBot() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "system",
      content: "You are the Realco Intelligence Hub AI Assistant.",
    },
  ]);

  const chatMutation = trpc.aiBot.chat.useMutation({
    onSuccess: (response) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: response },
      ]);
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Error: ${error.message}. Please try again.`,
        },
      ]);
    },
  });

  const handleSend = (content: string) => {
    const userMsg: Message = { role: "user", content };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);

    // Build history for context
    const history = newMessages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role, content: m.content }));

    chatMutation.mutate({ message: content, history });
  };

  return (
    <div className="space-y-4 h-[calc(100vh-6rem)]">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Bot className="h-6 w-6" />
          AI Assistant
        </h1>
        <p className="text-muted-foreground mt-1">
          Powered by Gemini — search contacts, find duplicates, get insights
        </p>
      </div>

      <AIChatBox
        messages={messages}
        onSendMessage={handleSend}
        isLoading={chatMutation.isPending}
        placeholder="Ask about contacts, duplicates, boards, or data quality..."
        height="calc(100vh - 12rem)"
        emptyStateMessage="Ask me anything about your CRM data"
        suggestedPrompts={SUGGESTED_PROMPTS}
      />
    </div>
  );
}
