import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  X, 
  Send, 
  RotateCcw, 
  Sparkles, 
  User as UserIcon, 
  Bot, 
  ChevronDown, 
  HelpCircle,
  ExternalLink,
  ShieldAlert,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { apiClient } from '../../api/client.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  isError?: boolean;
}

export const GlobalChatbot: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const { language, t, currentLang } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const userRole = isAuthenticated && user ? user.role : 'PUBLIC';

  // Role-specific suggested questions
  const getSuggestedQuestions = (): string[] => {
    if (userRole === 'CITIZEN') {
      return [
        'How do I lodge a grievance?',
        'What is the status of my complaints?',
        'How do I upload photo evidence?',
        'What happens after I submit a complaint?'
      ];
    }
    if (userRole === 'OFFICER') {
      return [
        'How do I view my assigned grievances?',
        'How do I update grievance status to In Progress or Resolved?',
        'How do I upload resolution proof photo?',
        'What does the SLA due date mean?'
      ];
    }
    if (userRole === 'ADMIN') {
      return [
        'How do I assign a grievance to an officer?',
        'How do I monitor SLA compliance?',
        'How do I register a new field officer?',
        'What are the current system statistics?'
      ];
    }
    // Public / Visitor
    return [
      'How do I lodge a grievance?',
      'How do I track a grievance?',
      'What are the grievance statuses?',
      'How do I register an account?'
    ];
  };

  // Initialize welcome message when opened or role/language changes
  useEffect(() => {
    if (messages.length === 0) {
      let roleGreeting = t('chatbotWelcome', 'Welcome! I am your AI Civic Assistant. How can I assist you with the portal today?');
      if (userRole === 'CITIZEN' && user?.fullName) {
        roleGreeting = `Hello ${user.fullName}! I am your Citizen Assistant. You can ask me how to lodge complaints, track your cases, or check municipal SLA timelines.`;
      } else if (userRole === 'OFFICER' && user?.fullName) {
        roleGreeting = `Welcome Officer ${user.fullName}. I can assist you with case status updates, field inspection remarks, SLA adherence, and resolution workflows.`;
      } else if (userRole === 'ADMIN' && user?.fullName) {
        roleGreeting = `Administrator ${user.fullName}, I can help you with grievance assignments, nodal officer management, category SLA limits, and system reports.`;
      }

      setMessages([
        {
          id: 'welcome',
          role: 'assistant',
          text: roleGreeting,
          timestamp: new Date()
        }
      ]);
    }
  }, [userRole, user?.fullName, language]);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
  }, [isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const messageContent = (textToSend || input).trim();
    if (!messageContent || isLoading) return;

    setErrorNotice(null);
    setInput('');

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: messageContent,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      // Build conversation history for context
      const history = messages
        .filter(m => !m.isError)
        .slice(-6)
        .map(m => ({
          role: m.role,
          text: m.text
        }));

      const res = await apiClient.sendChatMessage(messageContent, language, history);

      const botMessage: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: res.reply || t('chatbotError', "Sorry, I couldn't process that question right now. Please try again."),
        timestamp: new Date()
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (err: any) {
      console.error('Chat error:', err);
      const errorMessageText = t('chatbotError', "Sorry, I couldn't process that question right now. Please try again.");
      setErrorNotice(errorMessageText);

      setMessages(prev => [
        ...prev,
        {
          id: `bot-err-${Date.now()}`,
          role: 'assistant',
          text: errorMessageText,
          timestamp: new Date(),
          isError: true
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: t('chatbotWelcome', 'Welcome! I am your AI Civic Assistant. How can I assist you with the portal today?'),
        timestamp: new Date()
      }
    ]);
    setErrorNotice(null);
  };

  const getRoleBadge = () => {
    switch (userRole) {
      case 'CITIZEN':
        return <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 rounded-full border border-blue-200 dark:border-blue-800">Citizen</span>;
      case 'OFFICER':
        return <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 rounded-full border border-emerald-200 dark:border-emerald-800">Field Officer</span>;
      case 'ADMIN':
        return <span className="px-2 py-0.5 text-[11px] font-semibold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 rounded-full border border-indigo-200 dark:border-indigo-800">Admin</span>;
      default:
        return <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full border border-slate-200 dark:border-slate-700">Public Visitor</span>;
    }
  };

  return (
    <>
      {/* Floating Action Button at Bottom-Right */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end print:hidden">
        {!isOpen && (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Open AI Assistant"
            className="group relative flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-200 cursor-pointer focus:outline-none focus:ring-4 focus:ring-blue-500/30 transform hover:-translate-y-0.5"
          >
            <div className="relative">
              <MessageSquare className="w-5 h-5 text-white" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full ring-2 ring-white dark:ring-slate-900 animate-pulse" />
            </div>
            <span className="font-semibold text-xs sm:text-sm tracking-tight hidden sm:inline-block">
              {t('chatbotTitle', 'Civic AI Assistant')}
            </span>
            <Sparkles className="w-4 h-4 text-blue-200 group-hover:rotate-12 transition-transform duration-300" />
          </button>
        )}

        {/* Compact Chat Window Above Button */}
        {isOpen && (
          <div 
            className="w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[82vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chatbot-heading"
          >
            {/* Header */}
            <div className="p-3.5 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white flex items-center justify-between shadow-xs shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center backdrop-blur-xs shrink-0">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 id="chatbot-heading" className="text-sm font-bold truncate leading-tight">
                      {t('chatbotTitle', 'Civic AI Assistant')}
                    </h2>
                    {getRoleBadge()}
                  </div>
                  <p className="text-[11px] text-blue-100 truncate">
                    {currentLang.nativeLabel} • SCGP Redressal Helpdesk
                  </p>
                </div>
              </div>

              {/* Window Controls */}
              <div className="flex items-center gap-1 shrink-0 ml-2">
                <button
                  type="button"
                  onClick={handleClearChat}
                  title={t('chatbotClear', 'Clear Chat')}
                  className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title={t('chatbotClose', 'Close Assistant')}
                  className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Role & Security Banner */}
            <div className="px-3.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between shrink-0">
              <span className="truncate">
                {isAuthenticated ? `Logged in: ${user?.fullName}` : 'Public Visitor Mode'}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 ml-2">
                Real-Time Data
              </span>
            </div>

            {/* Messages Body */}
            <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-slate-50/50 dark:bg-slate-950/40 text-xs sm:text-sm">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed shadow-xs ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-br-xs'
                        : msg.isError
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-bl-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-bl-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 px-1 mt-1">
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}

              {/* Loading Indicator */}
              {isLoading && (
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-700 w-fit">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-medium">{t('chatbotThinking', 'Thinking...')}</span>
                </div>
              )}

              {/* Error Notice */}
              {errorNotice && (
                <div className="p-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-rose-700 dark:text-rose-300 text-[11px] flex items-center justify-between">
                  <span>{errorNotice}</span>
                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    className="underline font-semibold ml-2 cursor-pointer hover:text-rose-800"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Suggested Questions Pills (shown when only 1-2 messages exist) */}
              {messages.length <= 2 && !isLoading && (
                <div className="pt-2">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                    <HelpCircle className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    {t('chatbotSuggestedTitle', 'Suggested Questions:')}
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {getSuggestedQuestions().map((q, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSendMessage(q)}
                        className="text-left text-xs bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('chatbotPlaceholder', 'Ask a question about the portal...')}
                  disabled={isLoading}
                  className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 disabled:opacity-60 transition-colors placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  title={t('chatbotSend', 'Send')}
                  className="p-2 sm:px-3 sm:py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0 flex items-center justify-center shadow-xs"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              {/* Portal Disclaimer */}
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1.5 text-center truncate">
                AI Assistant provides portal guidance & real records. Not an official legal entity.
              </p>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
