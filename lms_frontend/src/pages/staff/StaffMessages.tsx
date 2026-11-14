import React, { useEffect, useState } from 'react';
import { 
  Send, 
  Search, 
  MessageSquare, 
  User, 
  CheckCheck,
  Sparkles
} from 'lucide-react';
import { api } from '../../services/api';
import { ChatConversation, ChatMessage } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const StaffMessages: React.FC = () => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const convList = await api.getConversations();
        setConversations(convList);
        if (convList.length > 0) {
          setActiveConversation(convList[0]);
          const msgList = await api.getChatMessages(convList[0].id);
          setMessages(msgList);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSelectConversation = async (conv: ChatConversation) => {
    setActiveConversation(conv);
    const msgList = await api.getChatMessages(conv.id);
    setMessages(msgList);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !activeConversation) return;

    const senderName = user?.first_name 
      ? `${user.first_name} ${user.last_name || ''}`.trim() 
      : (user?.username || 'Instructor');

    const newMsg: ChatMessage = {
      id: Date.now(),
      conversation_id: activeConversation.id,
      sender_id: user?.id || 0,
      sender_name: senderName,
      content: inputMessage.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      is_me: true
    };
    setMessages(prev => [...prev, newMsg]);
    setInputMessage('');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Instructor Communications & Mentoring
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Answer student questions directly, provide 1-on-1 code reviews, and guide capstone development.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden h-[620px] flex">
        
        {/* Left Drawer */}
        <div className="w-80 border-r border-slate-200 flex flex-col shrink-0">
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <input
                type="text"
                placeholder="Search students..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white outline-none"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="font-semibold text-slate-600">No student messages</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Learner messages and inquiries will appear here.</p>
              </div>
            ) : (
              conversations.map((c) => {
                const isSelected = activeConversation?.id === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => handleSelectConversation(c)}
                    className={`p-4 cursor-pointer transition-colors flex items-start gap-3 ${
                      isSelected ? 'bg-indigo-50/70 border-l-4 border-indigo-600' : 'hover:bg-slate-50'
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
                        <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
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
                      <span className="text-[10px] font-semibold text-indigo-600">{c.contact_role}</span>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{c.last_message}</p>
                    </div>
                  </div>
                );
              })
            )}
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
                    <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
                      {(activeConversation.contact_name || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs">{activeConversation.contact_name}</h3>
                    <p className="text-[10px] text-emerald-600 font-semibold">{activeConversation.contact_role}</p>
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
                          ? 'bg-indigo-600 text-white rounded-br-xs shadow-sm shadow-indigo-100'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-2xs'
                      }`}
                    >
                      <p>{m.content}</p>
                      <span className={`text-[10px] block mt-1 text-right ${m.is_me ? 'text-indigo-200' : 'text-slate-400'}`}>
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
                  placeholder={`Reply to ${activeConversation.contact_name}...`}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  className="flex-1 px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
                <button
                  type="submit"
                  className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              Select a conversation to reply to learners.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
