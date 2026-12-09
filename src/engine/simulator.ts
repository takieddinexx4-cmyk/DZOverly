import { makeEventId, type NormalizedUser, type StreamEvent, type StreamEventType } from './types';

/**
 * Event simulator for development/preview ONLY. Every event is flagged
 * simulated:true and platform:'simulator' so UI can label it SIMULATED
 * and it can never be mistaken for a real platform event.
 */
const PEOPLE: Array<Omit<NormalizedUser, 'platform'>> = [
  { userId: 'sim-1', username: 'lina_sim', displayName: 'Lina (sim)', avatarUrl: 'https://i.pravatar.cc/128?img=47' },
  { userId: 'sim-2', username: 'khaled_sim', displayName: 'Khaled (sim)', avatarUrl: 'https://i.pravatar.cc/128?img=12' },
  { userId: 'sim-3', username: 'sara_sim', displayName: 'Sara (sim)', avatarUrl: 'https://i.pravatar.cc/128?img=32' },
  { userId: 'sim-4', username: 'no_avatar_sim', displayName: 'No Avatar (sim)' },
  { userId: 'sim-5', username: 'bad_avatar_sim', displayName: 'Bad Avatar (sim)', avatarUrl: 'http://invalid.example/avatar.png' },
];

export function simulatedUser(index = 0): NormalizedUser {
  return { platform: 'simulator', ...PEOPLE[Math.abs(index) % PEOPLE.length] };
}

export function makeSimulatedEvent(
  type: StreamEventType,
  opts: { userIndex?: number; amount?: number; message?: string } = {},
): StreamEvent {
  const user = simulatedUser(opts.userIndex ?? Math.floor(Math.random() * 3));
  const ev: StreamEvent = {
    id: makeEventId('sim'), platform: 'simulator', type,
    timestamp: Date.now(), simulated: true, user,
    amount: opts.amount, message: opts.message,
  };
  if (type === 'gift') {
    ev.gift = { giftId: 'sim-rose', name: 'Rose (sim)', count: 5, coins: 1, repeatEnd: true };
    ev.amount = opts.amount ?? 5;
    ev.streakKey = `simulator:${user.userId}:sim-rose`;
  }
  if (type === 'like') ev.amount = opts.amount ?? 25;
  if (type === 'chat') ev.message = opts.message ?? 'أحلى بث على الإطلاق! شكرًا على المحتوى الجميل، استمر يا بطل 💗 (simulated)';
  if (type === 'viewerCount') ev.viewerCount = opts.amount ?? 1234;
  return ev;
}

/** One of each kind, incl. missing/invalid avatar + simultaneous burst. */
export function simulatedBurst(): StreamEvent[] {
  return [
    makeSimulatedEvent('follow', { userIndex: 0 }),
    makeSimulatedEvent('gift', { userIndex: 1 }),
    makeSimulatedEvent('like', { userIndex: 2 }),
    makeSimulatedEvent('chat', { userIndex: 3 }),
    makeSimulatedEvent('share', { userIndex: 4 }),
    makeSimulatedEvent('gift', { userIndex: 0, amount: 1000 }),
  ];
}
