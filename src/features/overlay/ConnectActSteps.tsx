import { useState } from 'react';
import { copyTextToClipboard } from '@/lib/clipboard';
import { buildAbsolutePageHref } from '@/lib/pages';

const DASHBOARD_WS = '?OVERLAY_WS=ws://127.0.0.1:10501/ws';

/**
 * Three setup steps for a live dashboard with no OverlayPlugin connection,
 * matching README "Connecting to ACT". Inherits colour from the presentation.
 */
export function ConnectActSteps() {
  const [copied, setCopied] = useState<'idle' | 'copied' | 'error'>('idle');
  const overlayUrl = buildAbsolutePageHref('overlay.html', '', window.location.href);

  const copy = async () => {
    setCopied((await copyTextToClipboard(overlayUrl)) ? 'copied' : 'error');
  };

  return (
    <div className="mx-auto mt-3 max-w-sm text-left text-xs leading-relaxed">
      <p className="mb-1 font-semibold">Connect ACT</p>
      <ol className="list-decimal space-y-1 pl-5 opacity-80">
        <li>In ACT → Plugins → OverlayPlugin, start the WebSocket server (WSServer).</li>
        <li>
          Add a new overlay with this URL, then open this dashboard with the
          WebSocket parameter:
          <code className="mt-1 block break-all">{overlayUrl}</code>
          <code className="block break-all">{DASHBOARD_WS}</code>
          <button
            type="button"
            className="mt-1 underline underline-offset-2"
            onClick={() => void copy()}
          >
            {copied === 'copied'
              ? 'Copied'
              : copied === 'error'
                ? 'Copy failed — select the URL'
                : 'Copy overlay URL'}
          </button>
        </li>
        <li>Start a pull in FFXIV. ACT sends combat data once per second.</li>
      </ol>
    </div>
  );
}
