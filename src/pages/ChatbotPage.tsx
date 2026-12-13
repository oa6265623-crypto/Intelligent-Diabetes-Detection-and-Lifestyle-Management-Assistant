import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { ApiService } from '../services/api';
import { ChatMessage } from '../types';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  Send,
  AlertTriangle,
  History,
  UtensilsCrossed,
  Info,
  Bot,
  User as UserIcon,
  Phone
} from 'lucide-react';

interface ChatbotPageProps {
  onNavigate: (page: string) => void;
  onOpenEmergency: (flow?: 'severe_low' | 'severe_high') => void;
}

export const ChatbotPage: React.FC<ChatbotPageProps> = ({ onNavigate, onOpenEmergency }) => {
  const { t, language, isRtl } = useLanguage();
  const { user } = useAuth();

  const buildWelcomeMessage = (): ChatMessage => ({
    id: 'msg_welcome',
    sender: 'assistant',
    content: language === 'ar'
      ? 'مرحباً بك! أنا مساعدك الصحي الذكي للسكري. كيف يمكنني مساعدتك اليوم؟ يمكنك استخدام الأزرار السريعة أدناه للوصول الفوري إلى إرشادات الطوارئ، أو آخر قراءة مسجلة، أو خطة الوجبات.'
      : 'Welcome! I am your Intelligent Diabetes & Lifestyle Assistant. How can I help you today? You can use the quick actions below to access immediate emergency safety steps, review your latest blood glucose log, or explore meal suggestions.',
    timestamp: new Date().toISOString()
  });

  const [inputVal, setInputVal] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = user?.id ? ApiService.getUserChatMessages(user.id) : [];
    return saved.length > 0 ? saved : [buildWelcomeMessage()];
  });
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Reload isolated chat history whenever user changes
  useEffect(() => {
    const saved = user?.id ? ApiService.getUserChatMessages(user.id) : [];
    setMessages(saved.length > 0 ? saved : [buildWelcomeMessage()]);
  }, [user?.id]);

  // Persist user's own chat messages
  useEffect(() => {
    if (user?.id && messages.length > 0) {
      ApiService.saveUserChatMessages(user.id, messages);
    }
  }, [user?.id, messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || inputVal).trim();
    if (!query) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg_user_${Date.now()}`,
      sender: 'user',
      content: query,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, userMsg]);
    setInputVal('');
    setIsTyping(true);

    try {
     let response: ChatMessage;
      if (!textToSend) {
        const res = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: query,
            language,
            history: messages.slice(-6).map(m => ({ sender: m.sender, content: m.content }))
          })
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.reply) {
          response = {
            id: `msg_ai_${Date.now()}`,
            sender: 'assistant',
            content: data.reply,
            timestamp: new Date().toISOString()
          };
        } else {
          response = await ApiService.sendChatMessage(query, language);
        }
      } else {
        response = await ApiService.sendChatMessage(query, language);
      }
      setMessages(prev => [...prev, response]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          id: `msg_err_${Date.now()}`,
          sender: 'assistant',
          content: isRtl
            ? 'عذراً، حدث خطأ أثناء معالجة استفسارك. يرجى المحاولة مجدداً.'
            : 'Sorry, an error occurred while processing your query. Please try again.',
          timestamp: new Date().toISOString()
        }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickAction = (actionKey: string) => {
    switch (actionKey) {
      case 'emergency':
        onOpenEmergency('severe_low');
        break;
      case 'last_reading':
        handleSend(isRtl ? 'ما هي آخر قراءة سكر مسجلة لي؟' : 'What is my latest blood glucose reading?');
        break;
      case 'today_meals':
        handleSend(isRtl ? 'أريد نصائح لوجبات اليوم المتوازنة' : 'Give me balanced meal ideas for today');
        break;
      case 'call_doctor':
        const hotline = ApiService.getEmergencyHotline();
        setMessages(prev => [
          ...prev,
          {
            id: `msg_doc_${Date.now()}`,
            sender: 'assistant',
            content: isRtl
              ? `📞 رقم الطوارئ والإسعاف المعتمد في النظام: ${hotline}. إذا كنت تشعر بأعراض حرجة أو هبوط حاد دون تحسن، يرجى الاتصال بالإسعاف فوراً دون تردد.`
              : `📞 Configured emergency ambulance dispatch number: ${hotline}. If you are in acute distress or experiencing unyielding hypoglycemia, call emergency services immediately without delay.`,
            timestamp: new Date().toISOString()
          }
        ]);
        break;
      case 'about':
        handleSend(isRtl ? 'حدثني عن هذا المشروع الأكاديمي' : 'Tell me about this university Final Year Project');
        break;
      case 'education':
        handleSend(isRtl ? 'ما هي أهم النصائح لخفض سكر الدم؟' : 'What are key evidence tips to manage blood sugar?');
        break;
      case 'show_hypo':
        onOpenEmergency('severe_low');
        break;
      case 'show_hyper':
        onOpenEmergency('severe_high');
        break;
      case 'go_meals':
        onNavigate('meals');
        break;
    }
  };

  return (
    <div className="space-y-4 pb-8 max-w-4xl mx-auto flex flex-col h-[calc(100vh-8rem)]">
      
      {/* Title Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
              {t.chat.title}
            </h1>
            <p className="text-xs text-slate-500">
              {t.chat.subtitle}
            </p>
          </div>
        </div>

        <button
          onClick={() => onOpenEmergency('severe_low')}
          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{isRtl ? 'طوارئ سكر الدم' : 'Emergency Safety'}</span>
        </button>
      </div>

      <DisclaimerBanner />

      {/* Quick Action Chips Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0 scrollbar-none">
        <button
          onClick={() => handleQuickAction('emergency')}
          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 shadow-xs flex items-center gap-1.5"
        >
          <span>{t.chat.qaEmergency}</span>
        </button>
        <button
          onClick={() => handleQuickAction('last_reading')}
          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold shrink-0 shadow-xs flex items-center gap-1.5"
        >
          <History className="w-3.5 h-3.5 text-teal-600" />
          <span>{t.chat.qaLastReading}</span>
        </button>
        <button
          onClick={() => handleQuickAction('today_meals')}
          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold shrink-0 shadow-xs flex items-center gap-1.5"
        >
          <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t.chat.qaTodayMeals}</span>
        </button>
        <button
          onClick={() => handleQuickAction('call_doctor')}
          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold shrink-0 shadow-xs flex items-center gap-1.5"
        >
          <Phone className="w-3.5 h-3.5 text-blue-600" />
          <span>{t.chat.qaCallDoctor}</span>
        </button>
        <button
          onClick={() => handleQuickAction('about')}
          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold shrink-0 shadow-xs flex items-center gap-1.5"
        >
          <Info className="w-3.5 h-3.5 text-purple-600" />
          <span>{t.chat.qaAbout}</span>
        </button>
      </div>

      {/* Chat Messages Box */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 overflow-y-auto space-y-4">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isUser ? (isRtl ? 'justify-start flex-row-reverse' : 'justify-end') : 'justify-start'}`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[82%] sm:max-w-[75%] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed ${
                  isUser
                    ? 'bg-teal-600 text-white rounded-tr-xs'
                    : msg.isEmergencyAlert
                    ? 'bg-rose-50 border-2 border-rose-300 text-rose-950 font-medium'
                    : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-xs'
                }`}
              >
                <p className="whitespace-pre-line">{msg.content}</p>

                {/* Optional in-message quick actions */}
                {msg.quickActions && msg.quickActions.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex flex-wrap gap-2">
                    {msg.quickActions.map((qa, i) => (
                      <button
                        key={i}
                        onClick={() => handleQuickAction(qa.action)}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-[11px] font-bold rounded-lg transition"
                      >
                        {qa.label}
                      </button>
                    ))}
                  </div>
                )}

                <span className={`text-[10px] block mt-1.5 ${isUser ? 'text-teal-200' : 'text-slate-400'}`}>
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {isUser && (
                <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        {isTyping && (
          <div className="flex items-center gap-2 text-slate-400 text-xs italic">
            <Bot className="w-4 h-4 text-teal-600 animate-bounce" />
            <span>{isRtl ? 'المساعد يكتب...' : 'Assistant is formulating response...'}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input Bar */}
      <form
        onSubmit={(e) => { e.preventDefault(); handleSend(); }}
        className="bg-white rounded-2xl border border-slate-200 p-2 shadow-xs flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={t.chat.inputPlaceholder}
          className="flex-1 px-3 py-2 text-xs sm:text-sm text-slate-900 bg-transparent focus:outline-none"
        />
        <button
          type="submit"
          disabled={!inputVal.trim()}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-40 flex items-center gap-1.5 shadow-xs"
        >
          <span>{t.chat.sendBtn}</span>
          <Send className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
        </button>
      </form>

    </div>
  );
};
