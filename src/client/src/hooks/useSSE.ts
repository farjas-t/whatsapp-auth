import { useState, useEffect } from 'react';
import { WhatsAppDeviceInfo } from '../../shared/types.js';

export function useSSE(adminPassword: string | null) {
  const [deviceInfo, setDeviceInfo] = useState<WhatsAppDeviceInfo | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!adminPassword) return;

    let eventSource: EventSource | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;

    const connect = () => {
      const url = `/api/admin/events?token=${encodeURIComponent(adminPassword)}`;
      eventSource = new EventSource(url);

      eventSource.onopen = () => {
        setIsConnected(true);
      };

      eventSource.addEventListener('device_status', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data) as WhatsAppDeviceInfo;
          setDeviceInfo(data);
        } catch (err) {
          console.error('Failed to parse device_status event', err);
        }
      });

      eventSource.onerror = () => {
        setIsConnected(false);
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        // Reconnect after 3 seconds
        reconnectTimeout = setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
    };
  }, [adminPassword]);

  return { deviceInfo, isConnected };
}
