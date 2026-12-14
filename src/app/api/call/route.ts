import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { addDoc, collection } from 'firebase/firestore';

export async function POST(request: Request) {
  try {
    const {
      targetName,
      targetPhone,
      callerName,
      contextLabel,
      ambulanceVehicle,
      hospitalName,
    } = await request.json();

    if (!targetPhone) {
      return NextResponse.json({ error: 'Target phone number is required.' }, { status: 400 });
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_FROM_NUMBER;

    let callStatus: 'bridged_twilio' | 'dialer_logged' | 'failed' = 'dialer_logged';
    let callSid = '';
    let details = 'Call event logged to Firestore; native tel: dialer ready.';

    if (accountSid && authToken && fromNumber) {
      try {
        const cleanTo = targetPhone.replace(/\s+/g, '');
        const twiml = `<Response><Say voice="alice">MediTrust Emergency Dispatch alert. ${
          callerName || 'A coordinator'
        } is requesting immediate coordination${
          ambulanceVehicle ? ` for ambulance ${ambulanceVehicle}` : ''
        }${hospitalName ? ` heading to ${hospitalName}` : ''}.</Say></Response>`;

        const formBody = new URLSearchParams({
          To: cleanTo,
          From: fromNumber,
          Twiml: twiml,
        });

        const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formBody.toString(),
          }
        );

        const data = await res.json();
        if (res.ok) {
          callStatus = 'bridged_twilio';
          callSid = data.sid || '';
          details = `Real-time voice call initiated via Twilio (SID: ${callSid}).`;
        } else {
          callStatus = 'failed';
          details = data?.message || 'Twilio voice call failed.';
        }
      } catch (err) {
        callStatus = 'failed';
        details = err instanceof Error ? err.message : 'Twilio call request error.';
      }
    }

    try {
      await addDoc(collection(db, 'logs'), {
        type: 'transit',
        message: `VOICE CALL [${contextLabel || 'Emergency Dispatch'}]: ${callerName || 'Coordinator'} initiated call to ${
          targetName || 'Responder'
        } (${targetPhone})${ambulanceVehicle ? ` — Unit ${ambulanceVehicle}` : ''}. Status: ${callStatus}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (fsErr) {
      console.warn('Could not log call event to Firestore:', fsErr);
    }

    return NextResponse.json({
      success: true,
      callStatus,
      callSid,
      details,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Call dispatch failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
