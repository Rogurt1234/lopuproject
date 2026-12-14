// Generated from backend/openapi.json; run npm run client:generate.
import type { components } from './schema.generated.js';
export interface StreamEvents {
  'alert.triggered': components['schemas']['StreamEvent_alert_triggered'];
  'automation.updated': components['schemas']['StreamEvent_automation_updated'];
  'calendar.updated': components['schemas']['StreamEvent_calendar_updated'];
  'device.action': components['schemas']['StreamEvent_device_action'];
  'device.agenda.updated': components['schemas']['StreamEvent_device_agenda_updated'];
  'device.broadcast': components['schemas']['StreamEvent_device_broadcast'];
  'device.feed.updated': components['schemas']['StreamEvent_device_feed_updated'];
  'device.home.updated': components['schemas']['StreamEvent_device_home_updated'];
  'device.household.updated': components['schemas']['StreamEvent_device_household_updated'];
  'device.paired': components['schemas']['StreamEvent_device_paired'];
  'device.rotation.trial': components['schemas']['StreamEvent_device_rotation_trial'];
  'device.settings': components['schemas']['StreamEvent_device_settings'];
  'device.unpaired': components['schemas']['StreamEvent_device_unpaired'];
  'electricity.forecast.updated': components['schemas']['StreamEvent_electricity_forecast_updated'];
  'electricity.published': components['schemas']['StreamEvent_electricity_published'];
  'event.breaking': components['schemas']['StreamEvent_event_breaking'];
  'event.updated': components['schemas']['StreamEvent_event_updated'];
  'feed.updated': components['schemas']['StreamEvent_feed_updated'];
  'home.updated': components['schemas']['StreamEvent_home_updated'];
  'household.updated': components['schemas']['StreamEvent_household_updated'];
  'notification.unread': components['schemas']['StreamEvent_notification_unread'];
  'positions.updated': components['schemas']['StreamEvent_positions_updated'];
  'price.tick': components['schemas']['StreamEvent_price_tick'];
  'profile.changed': components['schemas']['StreamEvent_profile_changed'];
  'screen.updated': components['schemas']['StreamEvent_screen_updated'];
  'setup.opened': components['schemas']['StreamEvent_setup_opened'];
  'setup.progress': components['schemas']['StreamEvent_setup_progress'];
  'transport.departures': components['schemas']['StreamEvent_transport_departures'];
  'transport.vehicles': components['schemas']['StreamEvent_transport_vehicles'];
}
export type StreamEventName = keyof StreamEvents;
export const streamEventNames = [
  'alert.triggered',
  'automation.updated',
  'calendar.updated',
  'device.action',
  'device.agenda.updated',
  'device.broadcast',
  'device.feed.updated',
  'device.home.updated',
  'device.household.updated',
  'device.paired',
  'device.rotation.trial',
  'device.settings',
  'device.unpaired',
  'electricity.forecast.updated',
  'electricity.published',
  'event.breaking',
  'event.updated',
  'feed.updated',
  'home.updated',
  'household.updated',
  'notification.unread',
  'positions.updated',
  'price.tick',
  'profile.changed',
  'screen.updated',
  'setup.opened',
  'setup.progress',
  'transport.departures',
  'transport.vehicles',
] as const;
