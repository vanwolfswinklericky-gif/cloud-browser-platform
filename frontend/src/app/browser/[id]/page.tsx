'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';

const BROWSER_SERVER = process.env.NEXT_PUBLIC_BROWSER_SERVER || 'http://localhost:3001';

export default function BrowserView() {
  const { id } = useParams();
  const [status, setStatus] = useState('connecting');
  const [url, setUrl] = useState('');
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    connectWebSocket();
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [id]);

  const connectWebSocket = async () => {
    try {
      const response = await fetch(`${BROWSER_SERVER}/api/browser/${id}`);
      const data = await response.json();
      const session = data.session;
      
      if (!session || !session.wsUrl) {
        toast.error('Browser WebSocket URL not available');
        return;
      }

      const ws = new WebSocket(session.wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        toast.success('Connected to browser');
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'state') {
            setUrl(data.data.url);
          }
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        setStatus('error');
        toast.error('Connection error');
      };

      ws.onclose = () => {
        setStatus('disconnected');
        toast.warning('Disconnected from browser');
      };

    } catch (error) {
      console.error('Failed to connect:', error);
      toast.error('Failed to connect to browser');
    }
  };

  const sendCommand = (type: string, payload: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    } else {
      toast.error('WebSocket not connected');
    }
  };

  const navigateTo = (url: string) => {
    sendCommand('navigate', { url });
  };

  const takeScreenshot = async () => {
    return new Promise((resolve) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        toast.error('WebSocket not connected');
        resolve(null);
        return;
      }

      const handler = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'screenshot') {
            wsRef.current?.removeEventListener('message', handler);
            resolve(data.data);
          }
        } catch (error) {
          console.error('Failed to parse screenshot:', error);
          resolve(null);
        }
      };

      wsRef.current.addEventListener('message', handler);
      sendCommand('screenshot', {});
    });
  };

  return (
    <div style={{ minHeight: '100vh', background: '#1a1a2e' }}>
      <div style={{ background: '#16213e', padding: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#ff6b6b' }}></div>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#ffd93d' }}></div>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#6bcb77' }}></div>
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: 'white', fontSize: '14px' }}>🌐</span>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                navigateTo(url);
              }
            }}
            placeholder="Enter URL..."
            style={{
              flex: 1,
              background: '#1a1a2e',
              color: 'white',
              padding: '4px 12px',
              borderRadius: '4px',
              border: 'none',
              fontSize: '14px'
            }}
          />
          <button
            onClick={() => navigateTo(url)}
            style={{
              background: '#4a90e2',
              color: 'white',
              padding: '4px 12px',
              borderRadius: '4px',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Go
          </button>
          <button
            onClick={async () => {
              const screenshot = await takeScreenshot();
              if (screenshot) {
                const link = document.createElement('a');
                link.download = `screenshot-${Date.now()}.png`;
                link.href = `data:image/png;base64,${screenshot}`;
                link.click();
              }
            }}
            style={{
              background: '#4a5568',
              color: 'white',
              padding: '4px 12px',
              borderRadius: '4px',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            📸 Screenshot
          </button>
        </div>
        <div style={{ color: 'white', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>Status:</span>
          <span style={{
            padding: '2px 8px',
            borderRadius: '4px',
            background: status === 'connected' ? '#22c55e' : status === 'error' ? '#ef4444' : '#eab308',
            color: 'white'
          }}>
            {status}
          </span>
        </div>
      </div>

      <div style={{ height: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>🌐</div>
          <p style={{ fontSize: '24px', marginBottom: '8px' }}>Remote Browser</p>
          <p style={{ fontSize: '14px', color: '#94a3b8' }}>Browser {id} is running</p>
          <p style={{ fontSize: '12px', color: '#64748b', marginTop: '16px' }}>
            In production, this would show the actual browser content via WebRTC or iframe
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', marginTop: '32px' }}>
            <button 
              onClick={() => navigateTo('https://google.com')}
              style={{
                background: '#4a90e2',
                color: 'white',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Google
            </button>
            <button 
              onClick={() => navigateTo('https://github.com')}
              style={{
                background: '#4a5568',
                color: 'white',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              GitHub
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}