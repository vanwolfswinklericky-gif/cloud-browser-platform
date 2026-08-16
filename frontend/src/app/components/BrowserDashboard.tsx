'use client';

import { useState, useEffect } from 'react';
import { browserApi, BrowserSession, proxyApi, ProxyConfig } from '../lib/api';
import toast from 'react-hot-toast';

export function BrowserDashboard() {
  const [sessions, setSessions] = useState<BrowserSession[]>([]);
  const [proxies, setProxies] = useState<ProxyConfig[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProxy, setSelectedProxy] = useState<string>('');
  const [profileName, setProfileName] = useState('');

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [sessionsData, proxiesData] = await Promise.all([
        browserApi.getAllSessions(),
        proxyApi.getAllProxies(),
      ]);
      setSessions(sessionsData);
      setProxies(proxiesData);
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const createBrowser = async () => {
    if (!profileName.trim()) {
      toast.error('Please enter a profile name');
      return;
    }

    setIsLoading(true);
    try {
      const session = await browserApi.createBrowser(
        'user_001',
        profileName,
        selectedProxy || undefined
      );
      toast.success(`Browser ${session.id} created successfully!`);
      setProfileName('');
      await loadData();
    } catch (error: any) {
      toast.error(`Failed to create browser: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const stopBrowser = async (sessionId: string) => {
    try {
      await browserApi.stopBrowser(sessionId);
      toast.success('Browser stopped successfully');
      await loadData();
    } catch (error: any) {
      toast.error(`Failed to stop browser: ${error.message}`);
    }
  };

  const restartBrowser = async (sessionId: string) => {
    try {
      await browserApi.restartBrowser(sessionId);
      toast.success('Browser restart initiated');
      await loadData();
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-green-500';
      case 'starting': return 'bg-yellow-500';
      case 'restarting': return 'bg-yellow-500';
      case 'error': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Cloud Browser Dashboard</h1>

      <div className="bg-white rounded-lg shadow-md p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Create New Browser</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Profile Name"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={selectedProxy}
            onChange={(e) => setSelectedProxy(e.target.value)}
            className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">No Proxy</option>
            {proxies.map((proxy) => (
              <option key={proxy.id} value={proxy.id}>
                {proxy.name} ({proxy.location})
              </option>
            ))}
          </select>
          <button
            onClick={createBrowser}
            disabled={isLoading}
            className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Creating...' : 'Create Browser'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Profile
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Proxy
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Created
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                    No browsers created yet
                  </td>
                </tr>
              ) : (
                sessions.map((session) => (
                  <tr key={session.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className={`h-2.5 w-2.5 rounded-full ${getStatusColor(session.status)} mr-2`}></div>
                        <span className="text-sm capitalize">{session.status}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {session.id.slice(0, 8)}...
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {session.profilePath.split('_').pop()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {session.proxyId ? 'Configured' : 'None'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(session.createdAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openBrowser(session)}
                          disabled={session.status !== 'running'}
                          className="text-blue-600 hover:text-blue-900 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Open
                        </button>
                        {session.status === 'running' ? (
                          <button
                            onClick={() => stopBrowser(session.id)}
                            className="text-red-600 hover:text-red-900"
                          >
                            Stop
                          </button>
                        ) : (
                          <button
                            onClick={() => restartBrowser(session.id)}
                            className="text-green-600 hover:text-green-900"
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