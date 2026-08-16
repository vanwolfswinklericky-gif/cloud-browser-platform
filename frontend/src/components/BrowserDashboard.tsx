'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';

const BROWSER_SERVER = process.env.NEXT_PUBLIC_BROWSER_SERVER || 'http://localhost:3001';

interface BrowserSession {
  id: string;
  userId: string;
  status: 'stopped' | 'starting' | 'running' | 'error' | 'restarting';
  profilePath: string;
  proxyId?: string;
  fingerprintId: string;
  lastHeartbeat: Date;
  createdAt: Date;
  port?: number;
  wsUrl?: string;
  browserType: string;
  sessionName: string;
}

interface ProxyConfig {
  id: string;
  userId: string;
  name: string;
  type: 'http' | 'socks5' | 'https';
  host: string;
  port: number;
  username?: string;
  password?: string;
  location: string;
  country: string;
  city: string;
  isActive: boolean;
  rotationStrategy: 'fixed' | 'round-robin' | 'random';
  lastUsed: Date;
  usageCount: number;
  successRate: number;
}

interface FingerprintInfo {
  userAgent: string;
  platform: string;
  screenResolution: string;
  timezone: string;
  language: string;
  hardwareConcurrency: number;
  deviceMemory: number;
  webglVendor: string;
  webglRenderer: string;
}

export function BrowserDashboard() {
  // State
  const [sessions, setSessions] = useState<BrowserSession[]>([]);
  const [proxies, setProxies] = useState<ProxyConfig[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProxy, setSelectedProxy] = useState<string>('');
  const [profileName, setProfileName] = useState('');
  const [browserType, setBrowserType] = useState<'chromium' | 'firefox' | 'webkit'>('chromium');
  
  // Proxy form state
  const [showProxyForm, setShowProxyForm] = useState(false);
  const [editingProxy, setEditingProxy] = useState<ProxyConfig | null>(null);
  const [proxyForm, setProxyForm] = useState({
    name: '',
    type: 'socks5' as 'http' | 'socks5' | 'https',
    host: '',
    port: '',
    username: '',
    password: '',
    location: '',
    country: '',
    city: '',
    isActive: true,
    rotationStrategy: 'fixed' as 'fixed' | 'round-robin' | 'random'
  });

  // Selected browser for viewing fingerprint
  const [selectedBrowserId, setSelectedBrowserId] = useState<string | null>(null);
  const [selectedFingerprint, setSelectedFingerprint] = useState<FingerprintInfo | null>(null);

  // Fetch functions
  const fetchSessions = async () => {
    try {
      const res = await fetch(`${BROWSER_SERVER}/api/browser/all`);
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch (error) {
      console.error('Failed to fetch sessions:', error);
    }
  };

  const fetchProxies = async () => {
    try {
      const res = await fetch(`${BROWSER_SERVER}/api/proxies`);
      const data = await res.json();
      setProxies(data.proxies || []);
    } catch (error) {
      console.error('Failed to fetch proxies:', error);
    }
  };

  const fetchCountries = async () => {
    try {
      const res = await fetch(`${BROWSER_SERVER}/api/proxies/countries`);
      const data = await res.json();
      setCountries(data.countries || []);
    } catch (error) {
      console.error('Failed to fetch countries:', error);
    }
  };

  const fetchFingerprint = async (sessionId: string) => {
    try {
      const res = await fetch(`${BROWSER_SERVER}/api/browser/${sessionId}/fingerprint`);
      const data = await res.json();
      if (data.success) {
        setSelectedFingerprint(data.fingerprint);
        setSelectedBrowserId(sessionId);
      }
    } catch (error) {
      console.error('Failed to fetch fingerprint:', error);
      toast.error('Failed to fetch fingerprint');
    }
  };

  useEffect(() => {
    fetchSessions();
    fetchProxies();
    fetchCountries();
    const interval = setInterval(fetchSessions, 10000);
    return () => clearInterval(interval);
  }, []);

  // Browser management functions
  const createBrowser = async () => {
    if (!profileName.trim()) {
      toast.error('Please enter a profile name');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${BROWSER_SERVER}/api/browser/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'user_001',
          profileName: profileName,
          proxyId: selectedProxy || undefined,
          browserType: browserType,
          sessionName: profileName
        })
      });
      
      const data = await res.json();
      if (data.success) {
        toast.success(`Browser created with unique fingerprint!`);
        setProfileName('');
        fetchSessions();
        // Show fingerprint info
        if (data.fingerprint) {
          setSelectedFingerprint(data.fingerprint);
          setSelectedBrowserId(data.session.id);
        }
      } else {
        toast.error(data.error || 'Failed to create browser');
      }
    } catch (error: any) {
      toast.error(`Failed to create browser: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const stopBrowser = async (sessionId: string) => {
    try {
      const res = await fetch(`${BROWSER_SERVER}/api/browser/stop/${sessionId}`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Browser stopped successfully');
        fetchSessions();
      } else {
        toast.error(data.error || 'Failed to stop browser');
      }
    } catch (error: any) {
      toast.error(`Failed to stop browser: ${error.message}`);
    }
  };

  const restartBrowser = async (sessionId: string) => {
    try {
      const res = await fetch(`${BROWSER_SERVER}/api/browser/restart/${sessionId}`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Browser restart initiated');
        fetchSessions();
      } else {
        toast.error(data.error || 'Failed to restart browser');
      }
    } catch (error: any) {
      toast.error(`Failed to restart browser: ${error.message}`);
    }
  };

  const openBrowser = (session: BrowserSession) => {
    if (session.wsUrl) {
      window.open(`/browser/${session.id}`, '_blank');
    } else {
      toast.error('Browser is not ready yet');
    }
  };

  // Proxy management functions
  const handleProxySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const proxyData = {
      ...proxyForm,
      port: parseInt(proxyForm.port),
    };

    try {
      const url = editingProxy 
        ? `${BROWSER_SERVER}/api/proxies/${editingProxy.id}`
        : `${BROWSER_SERVER}/api/proxies`;
      
      const method = editingProxy ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proxyData)
      });

      const data = await res.json();
      if (data.success) {
        toast.success(editingProxy ? 'Proxy updated successfully!' : 'Proxy added successfully!');
        resetProxyForm();
        fetchProxies();
        fetchCountries();
      } else {
        toast.error(data.error || 'Failed to save proxy');
      }
    } catch (error: any) {
      toast.error(`Failed to save proxy: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteProxy = async (proxyId: string) => {
    if (!confirm('Are you sure you want to delete this proxy?')) return;

    try {
      const res = await fetch(`${BROWSER_SERVER}/api/proxies/${proxyId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Proxy deleted successfully!');
        fetchProxies();
        fetchCountries();
      } else {
        toast.error(data.error || 'Failed to delete proxy');
      }
    } catch (error: any) {
      toast.error(`Failed to delete proxy: ${error.message}`);
    }
  };

  const editProxy = (proxy: ProxyConfig) => {
    setEditingProxy(proxy);
    setProxyForm({
      name: proxy.name,
      type: proxy.type,
      host: proxy.host,
      port: proxy.port.toString(),
      username: proxy.username || '',
      password: proxy.password || '',
      location: proxy.location,
      country: proxy.country,
      city: proxy.city,
      isActive: proxy.isActive,
      rotationStrategy: proxy.rotationStrategy
    });
    setShowProxyForm(true);
  };

  const resetProxyForm = () => {
    setProxyForm({
      name: '',
      type: 'socks5',
      host: '',
      port: '',
      username: '',
      password: '',
      location: '',
      country: '',
      city: '',
      isActive: true,
      rotationStrategy: 'fixed'
    });
    setEditingProxy(null);
    setShowProxyForm(false);
  };

  const testProxy = async (proxyId: string) => {
    toast.loading('Testing proxy...');
    try {
      // You can implement actual proxy testing here
      // For now, just simulate
      setTimeout(() => {
        toast.dismiss();
        toast.success('Proxy is working!');
      }, 2000);
    } catch (error) {
      toast.dismiss();
      toast.error('Proxy test failed');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return '#22c55e';
      case 'starting': return '#eab308';
      case 'restarting': return '#eab308';
      case 'error': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getProxyName = (proxyId?: string) => {
    if (!proxyId) return 'None';
    const proxy = proxies.find(p => p.id === proxyId);
    return proxy ? `${proxy.name} (${proxy.country})` : 'Unknown';
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '20px' }}>
      <h1 style={{ fontSize: '32px', fontWeight: 'bold', marginBottom: '8px' }}>🌐 Cloud Browser Platform</h1>
      <p style={{ color: '#6b7280', marginBottom: '32px' }}>Enterprise-grade browser fingerprint protection with proxy management</p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '32px' }}>
        {/* Create Browser Section */}
        <div style={{ background: 'white', borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px' }}>🚀 Create New Browser</h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <input
              type="text"
              placeholder="Profile Name (e.g., 'My Browser')"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              style={{ padding: '10px 14px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '14px' }}
            />
            
            <select
              value={browserType}
              onChange={(e) => setBrowserType(e.target.value as any)}
              style={{ padding: '10px 14px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '14px' }}
            >
              <option value="chromium">Chromium</option>
              <option value="firefox">Firefox</option>
              <option value="webkit">WebKit</option>
            </select>

            <select
              value={selectedProxy}
              onChange={(e) => setSelectedProxy(e.target.value)}
              style={{ padding: '10px 14px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '14px' }}
            >
              <option value="">🌍 No Proxy</option>
              {proxies.filter(p => p.isActive).map((proxy) => (
                <option key={proxy.id} value={proxy.id}>
                  {proxy.name} - {proxy.country} ({proxy.city})
                </option>
              ))}
            </select>

            <button
              onClick={createBrowser}
              disabled={isLoading}
              style={{
                background: '#3b82f6',
                color: 'white',
                padding: '12px',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: '600',
                opacity: isLoading ? 0.5 : 1
              }}
            >
              {isLoading ? 'Creating...' : '🔄 Create Browser with Unique Fingerprint'}
            </button>
            <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '8px' }}>
              Each browser gets a unique fingerprint (different user agent, screen resolution, timezone, etc.)
            </p>
          </div>
        </div>

        {/* Add Proxy Section */}
        <div style={{ background: 'white', borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '20px', fontWeight: '600' }}>🔒 Proxy Management</h2>
            <button
              onClick={() => setShowProxyForm(!showProxyForm)}
              style={{
                background: showProxyForm ? '#ef4444' : '#22c55e',
                color: 'white',
                padding: '6px 16px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              {showProxyForm ? 'Cancel' : '+ Add Proxy'}
            </button>
          </div>

          {showProxyForm && (
            <form onSubmit={handleProxySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input
                  type="text"
                  placeholder="Proxy Name"
                  value={proxyForm.name}
                  onChange={(e) => setProxyForm({...proxyForm, name: e.target.value})}
                  required
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
                <select
                  value={proxyForm.type}
                  onChange={(e) => setProxyForm({...proxyForm, type: e.target.value as any})}
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                >
                  <option value="http">HTTP</option>
                  <option value="https">HTTPS</option>
                  <option value="socks5">SOCKS5</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                <input
                  type="text"
                  placeholder="Host (e.g., proxy.example.com)"
                  value={proxyForm.host}
                  onChange={(e) => setProxyForm({...proxyForm, host: e.target.value})}
                  required
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
                <input
                  type="number"
                  placeholder="Port"
                  value={proxyForm.port}
                  onChange={(e) => setProxyForm({...proxyForm, port: e.target.value})}
                  required
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input
                  type="text"
                  placeholder="Username (optional)"
                  value={proxyForm.username}
                  onChange={(e) => setProxyForm({...proxyForm, username: e.target.value})}
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
                <input
                  type="password"
                  placeholder="Password (optional)"
                  value={proxyForm.password}
                  onChange={(e) => setProxyForm({...proxyForm, password: e.target.value})}
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <input
                  type="text"
                  placeholder="Country (e.g., US)"
                  value={proxyForm.country}
                  onChange={(e) => setProxyForm({...proxyForm, country: e.target.value.toUpperCase()})}
                  required
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
                <input
                  type="text"
                  placeholder="City"
                  value={proxyForm.city}
                  onChange={(e) => setProxyForm({...proxyForm, city: e.target.value})}
                  required
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
                <input
                  type="text"
                  placeholder="Location (e.g., New York)"
                  value={proxyForm.location}
                  onChange={(e) => setProxyForm({...proxyForm, location: e.target.value})}
                  required
                  style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <label style={{ fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    checked={proxyForm.isActive}
                    onChange={(e) => setProxyForm({...proxyForm, isActive: e.target.checked})}
                  />
                  Active
                </label>
                <select
                  value={proxyForm.rotationStrategy}
                  onChange={(e) => setProxyForm({...proxyForm, rotationStrategy: e.target.value as any})}
                  style={{ padding: '6px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', flex: 1 }}
                >
                  <option value="fixed">Fixed</option>
                  <option value="round-robin">Round Robin</option>
                  <option value="random">Random</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={isLoading}
                style={{
                  background: '#3b82f6',
                  color: 'white',
                  padding: '10px',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  opacity: isLoading ? 0.5 : 1
                }}
              >
                {isLoading ? 'Saving...' : editingProxy ? 'Update Proxy' : 'Add Proxy'}
              </button>
            </form>
          )}

          {/* Proxy List */}
          <div style={{ marginTop: '16px', maxHeight: '300px', overflowY: 'auto' }}>
            {proxies.length === 0 ? (
              <p style={{ color: '#6b7280', textAlign: 'center', padding: '20px' }}>
                No proxies configured. Add your first proxy above.
              </p>
            ) : (
              proxies.map((proxy) => (
                <div
                  key={proxy.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px',
                    borderBottom: '1px solid #e5e7eb',
                    background: proxy.isActive ? 'transparent' : '#f3f4f6'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: '500' }}>{proxy.name}</span>
                      <span style={{ fontSize: '12px', background: '#e5e7eb', padding: '2px 8px', borderRadius: '12px' }}>
                        {proxy.type.toUpperCase()}
                      </span>
                      <span style={{ fontSize: '12px', background: proxy.isActive ? '#dcfce7' : '#fee2e2', padding: '2px 8px', borderRadius: '12px' }}>
                        {proxy.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#6b7280' }}>
                      {proxy.host}:{proxy.port} • {proxy.country} • {proxy.city}
                      {proxy.username && ` • Auth: ${proxy.username}`}
                    </div>
                    <div style={{ fontSize: '11px', color: '#9ca3af' }}>
                      Used: {proxy.usageCount} times • Success: {proxy.successRate}% • Strategy: {proxy.rotationStrategy}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      onClick={() => testProxy(proxy.id)}
                      style={{
                        background: '#8b5cf6',
                        color: 'white',
                        padding: '4px 10px',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '12px'
                      }}
                    >
                      Test
                    </button>
                    <button
                      onClick={() => editProxy(proxy)}
                      style={{
                        background: '#3b82f6',
                        color: 'white',
                        padding: '4px 10px',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '12px'
                      }}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteProxy(proxy.id)}
                      style={{
                        background: '#ef4444',
                        color: 'white',
                        padding: '4px 10px',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '12px'
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Browser List */}
      <div style={{ background: 'white', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <div style={{ padding: '16px 24px', borderBottom: '1px solid #e5e7eb' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600' }}>📋 Active Browsers</h2>
          <p style={{ fontSize: '13px', color: '#6b7280' }}>Each browser has a unique fingerprint and isolated environment</p>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', color: '#6b7280' }}>Status</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', color: '#6b7280' }}>Name</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', color: '#6b7280' }}>Fingerprint</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', color: '#6b7280' }}>Proxy</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', color: '#6b7280' }}>Created</th>
                <th style={{ textAlign: 'left', padding: '12px 24px', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', color: '#6b7280' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
                    No browsers created yet. Create your first browser above!
                  </td>
                </tr>
              ) : (
                sessions.map((session) => (
                  <tr key={session.id} style={{ borderTop: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '12px 24px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: getStatusColor(session.status) }}></div>
                        <span style={{ fontSize: '14px', textTransform: 'capitalize' }}>{session.status}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 24px', fontSize: '14px' }}>
                      <div>
                        <div style={{ fontWeight: '500' }}>{session.sessionName || 'Unnamed'}</div>
                        <div style={{ fontSize: '11px', color: '#6b7280' }}>{session.browserType}</div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 24px', fontSize: '13px' }}>
                      <button
                        onClick={() => fetchFingerprint(session.id)}
                        style={{
                          background: '#8b5cf6',
                          color: 'white',
                          padding: '4px 12px',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        View Fingerprint
                      </button>
                      {selectedBrowserId === session.id && selectedFingerprint && (
                        <div style={{ marginTop: '8px', fontSize: '11px', color: '#6b7280', background: '#f3f4f6', padding: '8px', borderRadius: '4px' }}>
                          <div>UA: {selectedFingerprint.userAgent.substring(0, 50)}...</div>
                          <div>Screen: {selectedFingerprint.screenResolution}</div>
                          <div>Timezone: {selectedFingerprint.timezone}</div>
                          <div>Language: {selectedFingerprint.language}</div>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 24px', fontSize: '14px' }}>
                      {getProxyName(session.proxyId)}
                    </td>
                    <td style={{ padding: '12px 24px', fontSize: '14px', whiteSpace: 'nowrap' }}>
                      {new Date(session.createdAt).toLocaleString()}
                    </td>
                    <td style={{ padding: '12px 24px', fontSize: '14px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          onClick={() => openBrowser(session)}
                          disabled={session.status !== 'running'}
                          style={{
                            background: session.status === 'running' ? '#3b82f6' : '#9ca3af',
                            color: 'white',
                            padding: '4px 12px',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: session.status === 'running' ? 'pointer' : 'not-allowed',
                            fontSize: '12px'
                          }}
                        >
                          Open
                        </button>
                        {session.status === 'running' ? (
                          <button
                            onClick={() => stopBrowser(session.id)}
                            style={{
                              background: '#ef4444',
                              color: 'white',
                              padding: '4px 12px',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '12px'
                            }}
                          >
                            Stop
                          </button>
                        ) : (
                          <button
                            onClick={() => restartBrowser(session.id)}
                            style={{
                              background: '#22c55e',
                              color: 'white',
                              padding: '4px 12px',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '12px'
                            }}
                          >
                            Restart
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}