export interface TelephonyStatus {
  twilioConfigured: boolean;
  voiceCallReady: boolean;
  smsReady: boolean;
  whatsappReady: boolean;
}

export interface NotificationDeliveryResult {
  id: string;
  patientId: string;
  channel: 'telephone' | 'sms' | 'whatsapp';
  recipient: string;
  message: string;
  deliveryStatus: 'delivered_real' | 'simulated_demo' | 'delivery_failed';
  providerSid?: string;
  statusDetail: string;
  createdAt: string;
}

export function getTelephonyStatus(): TelephonyStatus {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  const waFrom = process.env.TWILIO_WHATSAPP_FROM?.trim();

  const baseOk = Boolean(sid && token && from);
  return {
    twilioConfigured: baseOk,
    voiceCallReady: baseOk,
    smsReady: baseOk,
    whatsappReady: Boolean(sid && token && (waFrom || from)),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function dispatchOutreach(params: {
  patientId: string;
  channel: 'telephone' | 'sms' | 'whatsapp';
  toPhone: string;
  recipientLabel: string;
  message: string;
}): Promise<NotificationDeliveryResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  const waFrom = process.env.TWILIO_WHATSAPP_FROM?.trim() || (from ? `whatsapp:${from}` : '');

  const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const createdAt = new Date().toISOString();

  if (!sid || !token || !from || !params.toPhone.trim()) {
    return {
      id,
      patientId: params.patientId,
      channel: params.channel,
      recipient: `${params.recipientLabel} (${params.toPhone || 'No phone'})`,
      message: params.message,
      deliveryStatus: 'simulated_demo',
      statusDetail:
        'Simulated demonstration event — real Twilio credentials or phone number not configured.',
      createdAt,
    };
  }

  const authHeader = `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`;
  const cleanPhone = params.toPhone.replace(/[^\d+]/g, '');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    if (params.channel === 'telephone') {
      const form = new URLSearchParams();
      form.set('To', cleanPhone);
      form.set('From', from);
      form.set(
        'Twiml',
        `<Response><Say voice="alice">${escapeXml(params.message)}</Say></Response>`
      );

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Calls.json`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );

      const payload = (await res.json().catch(() => ({}))) as {
        sid?: string;
        message?: string;
      };

      if (!res.ok) {
        return {
          id,
          patientId: params.patientId,
          channel: params.channel,
          recipient: `${params.recipientLabel} (${cleanPhone})`,
          message: params.message,
          deliveryStatus: 'delivery_failed',
          statusDetail: payload.message || `Twilio Call failed (${res.status})`,
          createdAt,
        };
      }

      return {
        id,
        patientId: params.patientId,
        channel: params.channel,
        recipient: `${params.recipientLabel} (${cleanPhone})`,
        message: params.message,
        deliveryStatus: 'delivered_real',
        providerSid: payload.sid,
        statusDetail: `Real voice call initiated via Twilio (${payload.sid}).`,
        createdAt,
      };
    }

    // SMS or WhatsApp
    const form = new URLSearchParams();
    form.set(
      'To',
      params.channel === 'whatsapp' ? `whatsapp:${cleanPhone}` : cleanPhone
    );
    form.set('From', params.channel === 'whatsapp' ? waFrom : from);
    form.set('Body', params.message);

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      }
    );

    const payload = (await res.json().catch(() => ({}))) as {
      sid?: string;
      message?: string;
    };

    if (!res.ok) {
      return {
        id,
        patientId: params.patientId,
        channel: params.channel,
        recipient: `${params.recipientLabel} (${cleanPhone})`,
        message: params.message,
        deliveryStatus: 'delivery_failed',
        statusDetail: payload.message || `Twilio message failed (${res.status})`,
        createdAt,
      };
    }

    return {
      id,
      patientId: params.patientId,
      channel: params.channel,
      recipient: `${params.recipientLabel} (${cleanPhone})`,
      message: params.message,
      deliveryStatus: 'delivered_real',
      providerSid: payload.sid,
      statusDetail: `Real ${params.channel.toUpperCase()} message accepted by Twilio (${payload.sid}).`,
      createdAt,
    };
  } catch (err) {
    return {
      id,
      patientId: params.patientId,
      channel: params.channel,
      recipient: `${params.recipientLabel} (${cleanPhone})`,
      message: params.message,
      deliveryStatus: 'delivery_failed',
      statusDetail: err instanceof Error ? err.message : 'Telephony request failed',
      createdAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}
