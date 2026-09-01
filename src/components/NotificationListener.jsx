import React, { useEffect } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';

export default function NotificationListener() {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { addScreening } = useData();

  useEffect(() => {
    if (!user) return;

    const handleNotification = (event) => {
      const payload = event.detail;
      showToast(payload.message || 'New notification', 'info');
    };

    const handleAppointmentUpdate = (event) => {
      const payload = event.detail;
      if (payload.type === 'confirmed') {
        showToast(`Appointment confirmed: ${payload.provider} on ${payload.date} at ${payload.time}`, 'success');
      } else if (payload.type === 'cancelled') {
        showToast(`Appointment cancelled: ${payload.provider} on ${payload.date} at ${payload.time}`, 'warning');
      } else if (payload.type === 'rescheduled') {
        showToast(`Appointment rescheduled: ${payload.provider} on ${payload.date} at ${payload.time}`, 'info');
      }
    };

    const handleScreeningUpdate = (event) => {
      const payload = event.detail;
      if (payload.type === 'flagged') {
        showToast(`Screening alert: ${payload.hb} g/dL (${payload.level}) - please book a follow-up`, 'warning');
      }
    };

    const handleChatMessage = (event) => {
      const payload = event.detail;
      showToast(`New message from ${payload.from}: ${payload.text}`, 'info');
    };

    window.addEventListener('ws-notification', handleNotification);
    window.addEventListener('ws-appointment-update', handleAppointmentUpdate);
    window.addEventListener('ws-screening-update', handleScreeningUpdate);
    window.addEventListener('ws-chat-message', handleChatMessage);

    return () => {
      window.removeEventListener('ws-notification', handleNotification);
      window.removeEventListener('ws-appointment-update', handleAppointmentUpdate);
      window.removeEventListener('ws-screening-update', handleScreeningUpdate);
      window.removeEventListener('ws-chat-message', handleChatMessage);
    };
  }, [user, showToast]);

  return null;
}