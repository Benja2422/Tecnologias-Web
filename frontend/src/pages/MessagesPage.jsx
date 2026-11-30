import { useEffect, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import MessagesLayout from '../components/templates/MessagesLayout';
import ConversationList from '../components/organisms/ConversationList';
import ChatPanel from '../components/organisms/ChatPanel';
import EmptyChat from '../components/molecules/EmptyChat';
import { useMessages } from '../contexts/MessagesContext';

/** Mensajes: `/mensajes` (bandeja) y `/mensajes/:conversationId` (conversación abierta). */
export default function MessagesPage() {
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const { conversations, unreadCount, getConversation, sendMessage, markRead, loading } = useMessages();
  const [error, setError] = useState('');

  const conversation = conversationId ? getConversation(conversationId) : null;
  const exists = Boolean(conversation);

  // Abrir una conversación la marca como leída
  useEffect(() => {
    if (conversationId && exists) markRead(conversationId);
  }, [conversationId, exists, markRead]);

  if (conversationId && !conversation) return loading ? null : <Navigate to="/mensajes" replace />;

  // POST /api/mensajes
  const send = (text) => {
    sendMessage(conversation.id, text).catch((err) => setError(err.message));
  };

  return (
    <>
      <MessagesLayout
        showChat={Boolean(conversation)}
        list={(
          <ConversationList
            conversations={conversations}
            unreadCount={unreadCount}
            selectedId={conversation?.id}
            onSelect={(id) => navigate(`/mensajes/${id}`)}
          />
        )}
        chat={conversation ? (
          <ChatPanel
            conversation={conversation}
            onBack={() => navigate('/mensajes')}
            onSend={send}
          />
        ) : <EmptyChat />}
      />
      <Snackbar open={Boolean(error)} autoHideDuration={6000} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={() => setError('')}>{error}</Alert>
      </Snackbar>
    </>
  );
}
