const emailJsConfig = {
  serviceId: process.env.REACT_APP_EMAILJS_SERVICE_ID,
  templateId: process.env.REACT_APP_EMAILJS_TEMPLATE_ID,
  publicKey: process.env.REACT_APP_EMAILJS_PUBLIC_KEY,
};

function formatReservationId(id) {
  const value = String(id || '').replace(/^RES-/i, '');
  return `RES-${value.padStart(6, '0')}`;
}

export async function sendReservationEmail(reservation) {
  const missing = Object.entries(emailJsConfig).filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) throw new Error(`EmailJS is not configured. Add ${missing.join(', ')} to .env.`);

  const guestEmail = String(reservation?.email || '').trim();
  if (!guestEmail) throw new Error('Guest email is required before sending a reservation confirmation.');

  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: emailJsConfig.serviceId,
      template_id: emailJsConfig.templateId,
      user_id: emailJsConfig.publicKey,
      template_params: {
        to_email: guestEmail,
        email: guestEmail,
        recipient_email: guestEmail,
        to_name: reservation.guest,
        guest_name: reservation.guest,
        reservation_id: reservation.reservationId || formatReservationId(reservation.id),
        room_number: reservation.room,
        room_type: reservation.type,
        check_in_date: reservation.arrival,
        check_out_date: reservation.departure,
        reply_to: guestEmail,
      },
    }),
  });
  if (!response.ok) {
    const errorMessage = (await response.text()).trim();
    if (errorMessage.toLowerCase().includes('recipients address is empty')) {
      throw new Error('EmailJS template has no recipient. Set the template To email field to {{to_email}}.');
    }
    throw new Error(errorMessage || 'EmailJS could not send the email.');
  }
  return response;
}
