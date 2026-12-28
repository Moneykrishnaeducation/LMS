import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  MessageSquare,
  MessagesSquare,
  RefreshCw,
  Search,
  Send,
  UserRound,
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
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setMessagesError(null);
    try {
      const convList = await api.getConversations({ throwOnError: true });
      setConversations(convList);
      if (convList.length > 0) {
        setActiveConversation(convList[0]);
        try {
          const msgList = await api.getChatMessages(convList[0].id);
          setMessages(msgList);
        } catch (err) {
          console.error('Failed to load chat messages:', err);
          setMessagesError('Could not load messages for this conversation. Please try again.');
        }
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
      setLoadError('Could not load conversations. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const filteredConversations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) =>
      [conversation.contact_name, conversation.contact_role, conversation.last_message]
        .some((value) => value?.toLowerCase().includes(query))
    );
  }, [conversations, searchQuery]);

  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unread_count, 0);

  const handleSelectConversation = async (conversation: ChatConversation) => {
    setActiveConversation(conversation);
    setMessagesError(null);
    try {
      const msgList = await api.getChatMessages(conversation.id);
      setMessages(msgList);
    } catch (err) {
      console.error('Failed to load chat messages:', err);
      setMessages([]);
      setMessagesError('Could not load messages for this conversation. Please try again.');
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !activeConversation) return;

    const senderName = user?.first_name
      ? `${user.first_name} ${user.last_name || ''}`.trim()
      : (user?.username || 'Instructor');

    const newMessage: ChatMessage = {
      id: Date.now(),
      conversation_id: activeConversation.id,
      sender_id: user?.id || 0,
      sender_name: senderName,
      content: inputMessage.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      is_me: true,
    };
    setMessages((previous) => [...previous, newMessage]);
    setInputMessage('');
  };

  const showConversationListOnMobile = () => {
    setActiveConversation(null);
    setMessages([]);
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-12">
      <section className="relative isolate overflow-hidden rounded-[28px] bg-[#102e24] px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_15%,rgba(74,222,128,0.22),transparent_38%),radial-gradient(ellipse_at_8%_100%,rgba(132,204,22,0.12),transparent_34%)]" />
        <div className="absolute -right-10 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-100/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-emerald-100">
              <MessagesSquare className="h-3.5 w-3.5" />
              Student support
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Messages</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/70">
              Keep learner conversations organized and offer thoughtful, one-to-one guidance.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-300/15 text-emerald-200">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xl font-black leading-none">{conversations.length}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-emerald-100/60">Conversations</p>
            </div>
            {unreadCount > 0 && (
              <span className="ml-1 rounded-full bg-lime-300 px-2.5 py-1 text-[10px] font-black text-emerald-950">
                {unreadCount} unread
              </span>
            )}
          </div>
        </div>
      </section>

      {loadError && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadConversations}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="flex h-[min(74vh,760px)] min-h-[520px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <aside className={`w-full shrink-0 flex-col border-r border-slate-200 bg-white md:flex md:w-[320px] lg:w-[360px] ${activeConversation ? 'hidden' : 'flex'}`}>
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-black text-slate-900">Inbox</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">{conversations.length} learner conversations</p>
              </div>
              {unreadCount > 0 && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <label className="relative block">
              <span className="sr-only">Search conversations</span>
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700/60" />
              <input
                type="search"
                placeholder="Search conversations"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              />
            </label>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {loading ? (
              <div className="space-y-2 p-2" aria-label="Loading conversations">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="flex animate-pulse items-center gap-3 rounded-2xl p-3">
                    <div className="h-11 w-11 rounded-full bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-2/5 rounded bg-slate-100" />
                      <div className="h-3 w-4/5 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-800">
                  {searchQuery ? 'No conversations found' : 'Your inbox is quiet'}
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {searchQuery ? 'Try another name or keyword.' : 'Learner questions will appear here when they reach out.'}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredConversations.map((conversation) => {
                  const isSelected = activeConversation?.id === conversation.id;
                  return (
                    <button
                      key={conversation.id}
                      type="button"
                      onClick={() => handleSelectConversation(conversation)}
                      className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                        isSelected
                          ? 'border-emerald-200 bg-emerald-50/80'
                          : 'border-transparent hover:border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <div className="relative shrink-0">
                        {conversation.contact_avatar ? (
                          <img
                            src={conversation.contact_avatar}
                            alt=""
                            className="h-11 w-11 rounded-full object-cover ring-2 ring-white"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-sm font-black text-emerald-800 ring-2 ring-white">
                            {(conversation.contact_name || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        {conversation.online && (
                          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate text-sm font-bold text-slate-900">{conversation.contact_name}</h3>
                          <span className="shrink-0 text-[10px] text-slate-400">{conversation.updated_at}</span>
                        </div>
                        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">{conversation.contact_role}</p>
                        <p className="mt-1 truncate text-xs text-slate-500">{conversation.last_message}</p>
                      </div>
                      {conversation.unread_count > 0 && (
                        <span className="mt-1 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-black text-white">
                          {conversation.unread_count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        <div className={`min-w-0 flex-1 flex-col bg-[#f7faf8] ${activeConversation ? 'flex' : 'hidden md:flex'}`}>
          {activeConversation ? (
            <>
              <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={showConversationListOnMobile}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-800 md:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  {activeConversation.contact_avatar ? (
                    <img
                      src={activeConversation.contact_avatar}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-black text-emerald-800">
                      {(activeConversation.contact_name || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-black text-slate-900">{activeConversation.contact_name}</h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <span className={`h-1.5 w-1.5 rounded-full ${activeConversation.online ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                      {activeConversation.online ? 'Online' : activeConversation.contact_role}
                    </p>
                  </div>
                </div>
                <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800 sm:inline-flex">
                  {activeConversation.contact_role}
                </span>
              </header>

              <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
                {messagesError && (
                  <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>{messagesError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(activeConversation)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-800 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}
                {messages.length === 0 ? (
                  <div className="flex h-full min-h-48 flex-col items-center justify-center text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200">
                      <MessageSquare className="h-6 w-6" />
                    </div>
                    <p className="mt-4 text-sm font-bold text-slate-800">Start the conversation</p>
                    <p className="mt-1 text-xs text-slate-500">Send a thoughtful reply to {activeConversation.contact_name}.</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex items-end gap-2.5 ${message.is_me ? 'justify-end' : 'justify-start'}`}
                    >
                      {!message.is_me && (
                        message.sender_avatar ? (
                          <img
                            src={message.sender_avatar}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-black text-emerald-800">
                            {(message.sender_name || 'U').charAt(0).toUpperCase()}
                          </div>
                        )
                      )}
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm sm:max-w-[70%] ${
                          message.is_me
                            ? 'rounded-br-md bg-emerald-800 text-white'
                            : 'rounded-bl-md border border-slate-200 bg-white text-slate-800'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{message.content}</p>
                        <span className={`mt-1.5 block text-right text-[10px] ${message.is_me ? 'text-emerald-100/70' : 'text-slate-400'}`}>
                          {message.timestamp}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendMessage} className="border-t border-slate-200 bg-white p-3 sm:p-4">
                <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-emerald-400 focus-within:ring-4 focus-within:ring-emerald-500/10">
                  <textarea
                    rows={1}
                    placeholder={`Write a message to ${activeConversation.contact_name}...`}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                    aria-label="Message"
                  />
                  <button
                    type="submit"
                    disabled={!inputMessage.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Send message"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 px-1 text-[10px] text-slate-400">Press Enter to send · Shift + Enter for a new line</p>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-700">
                <UserRound className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-base font-black text-slate-900">Choose a conversation</h2>
              <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                Select a learner from your inbox to read their messages and reply.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
