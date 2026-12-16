'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { googleSignIn } from './actions';

interface Google {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: { credential: string }) => void;
      }): void;
      renderButton(
        parent: HTMLElement,
        options: Record<string, string | number>,
      ): void;
    };
  };
}

// Google's own sign-in button. It hands the browser a signed ID token, which
// the API checks before it lets anyone in.
export function GoogleButton({ clientId }: { clientId: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(
    typeof window !== 'undefined' && 'google' in window,
  );

  useEffect(() => {
    if (!ready || !box.current) return;
    const { google } = window as unknown as { google: Google };
    google.accounts.id.initialize({
      client_id: clientId,
      callback: ({ credential }) => void googleSignIn(credential),
    });
    google.accounts.id.renderButton(box.current, {
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      width: 320,
    });
  }, [ready, clientId]);

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div ref={box} className="flex justify-center" />
    </>
  );
}
