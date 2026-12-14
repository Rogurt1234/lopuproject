export function streamTopic(type: string) {
  if (type === 'screen.updated') return 'screen';
  if (type === 'price.tick') return 'prices';
  if (type.startsWith('event.')) return 'news';
  if (type.startsWith('electricity.')) return 'electricity';
  if (type === 'alert.triggered' || type === 'notification.unread') return 'notifications';
  if (type === 'transport.vehicles') return 'vehicles';
  if (type === 'transport.departures') return 'departures';
  if (type.startsWith('device.') || type.startsWith('setup.') || type === 'profile.changed' || type === 'feed.updated') return 'device';
  if (type.startsWith('home.') || type.startsWith('automation.')) return 'home';
  if (type.startsWith('household.')) return 'household';
  if (type.startsWith('calendar.')) return 'calendar';
  return null;
}
export function subscribedTo(type: string, topics: Set<string> | null) {
  const topic = streamTopic(type);
  return topics
    ? topic === null || topics.has(topic)
    : topic !== 'vehicles' && topic !== 'departures';
}
