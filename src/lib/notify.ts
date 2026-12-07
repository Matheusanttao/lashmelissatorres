/**
 * Pede ao servidor (/api/notify-booking) para avisar a profissional por
 * e-mail sobre um novo agendamento. Manda só o código: os dados do e-mail
 * são lidos do banco no servidor. Não bloqueia a cliente e ignora falhas
 * (ex.: em `npm run dev` a rota /api não existe).
 */
export function notifyNewBooking(code: string): void {
  try {
    fetch('/api/notify-booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* sem rede ou fetch indisponível: o resumo da véspera ainda lista o horário */
  }
}
