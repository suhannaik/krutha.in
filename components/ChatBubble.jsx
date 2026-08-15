import React from 'react';

export const ChatBubble = React.memo(function ChatBubble({ sender, text }) {
  return (
    <div className={`message-bubble ${sender}`}>
      <p>{text}</p>
    </div>
  );
});
