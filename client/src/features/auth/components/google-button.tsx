"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type GoogleId = {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential: string; }) => void;
  }) => void;
  renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId; }; };
  }
}

type GoogleButtonProps = {
  onCredential: (idToken: string) => void;
  disabled?: boolean;
};

export function GoogleButton({ onCredential, disabled }: GoogleButtonProps) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [scriptReady, setScriptReady] = useState(
    () => typeof window !== "undefined" && !!window.google,
  );

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const container = containerRef.current;

    if (!clientId || !scriptReady || !container || !window.google) return;

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: ({ credential }) => callbackRef.current(credential),
    });
    window.google.accounts.id.renderButton(container, {
      type: "standard",
      theme: "filled_black",
      size: "large",
      shape: "pill",
      text: "signin_with",
      locale: "vi",
      width: container.clientWidth,
    });
  }, [clientId, scriptReady]);

  if (!clientId) return null;

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div
        ref={containerRef}
        className={`flex h-11 w-full justify-center ${disabled ? "pointer-events-none opacity-60" : ""}`}
      />
    </>
  );
}
