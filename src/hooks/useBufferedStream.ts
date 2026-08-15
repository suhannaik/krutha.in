import { useState, useRef, useCallback } from 'react';

export function useBufferedStream() {
  const [streamedText, setStreamedText] = useState<string>("");
  const pendingBufferRef = useRef<string>("");
  const frameIdRef = useRef<number | null>(null);

  // Batches incoming stream chunks to update at 60fps instead of on every token
  const pushChunk = useCallback((chunk: string) => {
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
