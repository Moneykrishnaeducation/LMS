import React, { useCallback, useEffect, useState } from 'react';
import { 
  Send, 
  Search, 
  MessageSquare, 
  User, 
  CheckCheck, 
  MoreVertical,
  Paperclip,
  AlertCircle,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { ChatConversation, ChatMessage } from '../../types';

export const StudentMessages: React.FC = () => {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const convList = await api.getConversations({ throwOnError: true });
      setConversations(convList);
      if (convList.length > 0) {
        setActiveConversation(convList[0]);
        const msgList = await api.getChatMessages(convList[0].id);
        setMessages(msgList);
      }
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.detail ||
          err?.response?.data?.error ||
          'Failed to load messages. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const handleSelectConversation = async (conv: ChatConversation) => {
    setActiveConversation(conv);
    setActionError(null);
    try {
      const msgList = await api.getChatMessages(conv.id);
      setMessages(msgList);
    } catch (err: any) {
      setActionError(
        err?.response?.data?.detail ||
          err?.response?.data?.error ||
          'Failed to load conversation messages. Please try again.'
      );
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !activeConversation) return;

    setActionError(null);
    try {
      const newMsg = await api.sendChatMessage(activeConversation.id, inputMessage.trim());
      if (newMsg) {
        setMessages(prev => [...prev, newMsg]);
        setInputMessage('');
      } else {
        setActionError('Failed to send message. Please try again.');
      }
    } catch (err: any) {
      setActionError(
        err?.response?.data?.detail ||
          err?.response?.data?.error ||
          'Failed to send message. Please try again.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Direct Messages & Coaching
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Communicate directly with your course instructors, mentors, and support advisors.
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadConversations}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="p-1 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden h-[620px] flex">
        
        {/* Left Contacts Drawer */}
        <div className="w-80 border-r border-slate-200 flex flex-col shrink-0">
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <input
                type="text"
                placeholder="Search messages..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white outline-none"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {conversations.map((c) => {
              const isSelected = activeConversation?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => handleSelectConversation(c)}
                  className={`p-4 cursor-pointer transition-colors flex items-start gap-3 ${
                    isSelected ? 'bg-emerald-50/70 border-l-4 border-emerald-600' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="relative shrink-0">
                    {c.contact_avatar ? (
                      <img
                        src={c.contact_avatar}
                        alt={c.contact_name}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center">
                        {(c.contact_name || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    {c.online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-slate-900 truncate">{c.contact_name}</h4>
                      <span className="text-[10px] text-slate-400">{c.updated_at}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-700">{c.contact_role}</span>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{c.last_message}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Active Message Thread */}
        <div className="flex-1 flex flex-col bg-slate-50/40">
          {activeConversation ? (
            <>
              {/* Thread Header */}
              <div className="p-4 bg-white border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {activeConversation.contact_avatar ? (
                    <img
                      src={activeConversation.contact_avatar}
                      alt={activeConversation.contact_name}
                      className="w-9 h-9 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center">
                      {(activeConversation.contact_name || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs">{activeConversation.contact_name}</h3>
                    <p className="text-[10px] text-emerald-600 font-semibold">Active Now • {activeConversation.contact_role}</p>
                  </div>
                </div>
              </div>

              {/* Messages Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-end gap-2.5 ${m.is_me ? 'justify-end' : 'justify-start'}`}
                  >
                    {!m.is_me && (
                      <img
                        src={m.sender_avatar}
                        alt={m.sender_name}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                    )}
                    <div
                      className={`max-w-md p-3.5 rounded-2xl text-xs leading-relaxed ${
                        m.is_me
                          ? 'bg-emerald-600 text-white rounded-br-xs shadow-sm shadow-emerald-100'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-2xs'
                      }`}
                    >
                      <p>{m.content}</p>
                      <span className={`text-[10px] block mt-1 text-right ${m.is_me ? 'text-emerald-100' : 'text-slate-400'}`}>
                        {m.timestamp}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Input Area */}
              <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-200 flex items-center gap-2">
                <input
                  type="text"
                  placeholder={`Write a message to ${activeConversation.contact_name}...`}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  className="flex-1 px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
                <button
                  type="submit"
                  className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              Select a conversation to start messaging.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
