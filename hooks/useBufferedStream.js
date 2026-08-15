import { useState, useRef, useCallback } from 'react';

export function useBufferedStream() {
  const [streamedText, setStreamedText] = useState("");
  const pendingBufferRef = useRef("");
  const frameIdRef = useRef(null);

  // Batches incoming stream chunks to update at 60fps instead of on every token
  const pushChunk = useCallback((chunk) => {
    pendingBufferRef.current += chunk;

    if (!frameIdRef.current) {
      frameIdRef.current = requestAnimationFrame(() => {
        setStreamedText((prev) => prev + pendingBufferRef.current);
        pendingBufferRef.current = "";
        frameIdRef.current = null;
      });
    }
  }, []);

  const resetStream = useCallback(() => {
    if (frameIdRef.current) cancelAnimationFrame(frameIdRef.current);
    pendingBufferRef.current = "";
    frameIdRef.current = null;
    setStreamedText("");
  }, []);

  return { streamedText, pushChunk, resetStream };
}
