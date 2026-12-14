// Generated from backend/openapi.json; run npm run client:generate.
import type { components } from './schema.generated.js';
export type ServerErrorCode = components['schemas']['CanonicalError']['error']['code'];
type Info = components['schemas']['OpenApiDocument']['x-hommik-errors'][ServerErrorCode];
export type ServerErrorInfo = {
  readonly [Key in keyof Info]: Info[Key] extends (infer Item)[] ? readonly Item[] : Info[Key];
};
export const httpErrors = {
  DRAFT_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'The registration draft is unavailable or the credential does not match.',
    recovery: 'refresh',
  },
  ACCOUNT_DISABLED: {
    httpStatuses: [403],
    meaning: 'The account is disabled.',
    recovery: 'permissions',
  },
  ACTION_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Action is absent or expired.',
    recovery: 'refresh',
  },
  AGENT_UPDATE_REQUIRED: {
    httpStatuses: [409],
    meaning: 'Agent update required.',
    recovery: 'refresh',
  },
  ALERT_LIMIT: { httpStatuses: [409], meaning: 'Maximum 20 alerts.', recovery: 'refresh' },
  ANALYTICS_BATCH_CONFLICT: {
    httpStatuses: [409],
    meaning: 'The batch id was used for different counts.',
    recovery: 'refresh',
  },
  ANALYTICS_CAPACITY_BOUND: {
    httpStatuses: [503],
    meaning: 'The aggregate exceeds the response capacity.',
    recovery: 'wait',
  },
  ANALYTICS_SCENE_INVALID: {
    httpStatuses: [400],
    meaning: 'The scene and feature do not match.',
    recovery: 'correct',
  },
  ANALYTICS_TIME_INVALID: {
    httpStatuses: [400],
    meaning: 'Analytics observations must be recent.',
    recovery: 'correct',
  },
  ARTICLE_NOT_FOUND: { httpStatuses: [404], meaning: 'Article not found.', recovery: 'refresh' },
  AUTOMATION_BUSY: {
    httpStatuses: [409],
    meaning: 'Another rule change is in progress.',
    recovery: 'refresh',
  },
  AUTOMATION_DEADLINE_RANGE: {
    httpStatuses: [400],
    meaning: 'Choose a future deadline within seven days.',
    recovery: 'correct',
  },
  AUTOMATION_ENTITY_IN_USE: {
    httpStatuses: [409],
    meaning: 'This load already has a rule.',
    recovery: 'refresh',
  },
  AUTOMATION_LIMIT: {
    httpStatuses: [409],
    meaning: 'An account can control at most five loads.',
    recovery: 'refresh',
  },
  AUTOMATION_NOT_FOUND: { httpStatuses: [404], meaning: 'Rule not found.', recovery: 'refresh' },
  AUTOMATION_OVERRIDE_EXPIRY: {
    httpStatuses: [400],
    meaning: 'ON/OFF needs an expiry within the next 24 hours.',
    recovery: 'correct',
  },
  AUTOMATION_RUNTIME_LIMIT: {
    httpStatuses: [400],
    meaning: 'ON cannot exceed the maximum continuous runtime.',
    recovery: 'correct',
  },
  AUTOMATION_SENSOR_INVALID: {
    httpStatuses: [400],
    meaning: 'Select an available sensor from this integration.',
    recovery: 'correct',
  },
  AUTOMATION_TARGET_IMMUTABLE: {
    httpStatuses: [409],
    meaning: 'Delete the old rule before choosing another load.',
    recovery: 'refresh',
  },
  BASEMAP_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'The offline basemap archive is temporarily unavailable.',
    recovery: 'wait',
  },
  BODY_TOO_LARGE: {
    httpStatuses: [413],
    meaning: 'The request body exceeds the endpoint size limit.',
    recovery: 'correct',
  },
  BRIEFING_SOURCES_CHANGED: {
    httpStatuses: [503],
    meaning: 'Source articles changed; please retry.',
    recovery: 'wait',
  },
  BROADCAST_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Broadcast not found.',
    recovery: 'refresh',
  },
  BROADCAST_TARGET_INVALID: {
    httpStatuses: [400],
    meaning: 'Every target must be an existing paired display with an enabled owner.',
    recovery: 'correct',
  },
  CALENDAR_ALL_DAY_INVALID: {
    httpStatuses: [400],
    meaning: 'All-day events require local midnight boundaries.',
    recovery: 'correct',
  },
  CALENDAR_AUTH_RATE_LIMITED: {
    httpStatuses: [429],
    meaning: 'Finish or wait for the pending calendar connection.',
    recovery: 'wait',
  },
  CALENDAR_AUTH_REQUIRED: {
    httpStatuses: [502],
    meaning: 'Reconnect this calendar to renew its access.',
    recovery: 'configure',
  },
  CALENDAR_BUSY: {
    httpStatuses: [409, 503],
    meaning: 'Calendar parser is busy; retry shortly.',
    recovery: 'refresh',
  },
  CALENDAR_CREATION_DISABLED: {
    httpStatuses: [503],
    meaning: 'Calendar creation is disabled.',
    recovery: 'wait',
  },
  CALENDAR_LIMIT: {
    httpStatuses: [409],
    meaning: 'An account supports ten calendars.',
    recovery: 'refresh',
  },
  CALENDAR_NOT_FOUND: { httpStatuses: [404], meaning: 'Calendar not found.', recovery: 'refresh' },
  CALENDAR_OAUTH_STATE_INVALID: {
    httpStatuses: [409],
    meaning: 'The authorization session expired or was already used.',
    recovery: 'refresh',
  },
  CALENDAR_PROVIDER_INVALID: {
    httpStatuses: [400],
    meaning: 'Unsupported calendar provider.',
    recovery: 'correct',
  },
  CALENDAR_PROVIDER_NOT_CONFIGURED: {
    httpStatuses: [503],
    meaning: 'Configure the calendar OAuth application first.',
    recovery: 'configure',
  },
  CALENDAR_PROVIDER_UNAVAILABLE: {
    httpStatuses: [502],
    meaning: 'Calendar provider request failed.',
    recovery: 'wait',
  },
  CALENDAR_READ_ONLY: {
    httpStatuses: [403],
    meaning: 'Reconnect with write permission to create events.',
    recovery: 'permissions',
  },
  CALENDAR_SOURCE_INVALID: {
    httpStatuses: [502],
    meaning: 'Calendar provider returned an invalid response.',
    recovery: 'wait',
  },
  CALENDAR_TIMEZONE_UNSUPPORTED: {
    httpStatuses: [502],
    meaning: 'The calendar feed uses a timezone that cannot be interpreted safely.',
    recovery: 'wait',
  },
  CALENDAR_TOO_COMPLEX: {
    httpStatuses: [502],
    meaning: 'Calendar parsing exceeded its resource limit.',
    recovery: 'wait',
  },
  CALENDAR_TOO_LARGE: {
    httpStatuses: [502],
    meaning: 'Calendar exceeds the input limit.',
    recovery: 'wait',
  },
  CITY_NOT_FOUND: { httpStatuses: [404], meaning: 'Unknown city.', recovery: 'refresh' },
  CLASSIFIER_BUSY: {
    httpStatuses: [503],
    meaning: 'Classifier update is already running.',
    recovery: 'wait',
  },
  CLASSIFIER_STATUS_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'Classifier metadata is temporarily unavailable.',
    recovery: 'wait',
  },
  CONFLICT: {
    httpStatuses: [409],
    meaning: 'The requested change conflicts with the current resource state.',
    recovery: 'refresh',
  },
  CONSENT_ALREADY_ACTIVE: {
    httpStatuses: [409],
    meaning: 'Revoke the current consent before granting another.',
    recovery: 'refresh',
  },
  CONSUMPTION_REQUIRED: {
    httpStatuses: [400],
    meaning: 'Configure monthly consumption in energy settings.',
    recovery: 'correct',
  },
  COUNTRY_NOT_FOUND: { httpStatuses: [404], meaning: 'Unknown country.', recovery: 'refresh' },
  COVERAGE_CAPACITY_BOUND: {
    httpStatuses: [503],
    meaning: 'The story exceeds the coverage capacity bound.',
    recovery: 'wait',
  },
  COVERAGE_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Story coverage not found.',
    recovery: 'refresh',
  },
  COVERAGE_SOURCES_CHANGED: {
    httpStatuses: [503],
    meaning: 'Story sources changed; retry.',
    recovery: 'wait',
  },
  COVERAGE_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'Story coverage is temporarily unavailable.',
    recovery: 'wait',
  },
  CURSOR_EXPIRED: {
    httpStatuses: [400],
    meaning:
      'The pagination view expired or its ordering, membership, filters or preferences changed; refresh the first page.',
    recovery: 'refresh',
  },
  DATA_QUALITY_REJECTED: {
    httpStatuses: [503],
    meaning: 'The provider returned implausible data.',
    recovery: 'wait',
  },
  DATABASE_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'A required database operation is temporarily unavailable.',
    recovery: 'wait',
  },
  DEVICE_ALREADY_PAIRED: {
    httpStatuses: [409],
    meaning: 'Unpair the display before generating another code.',
    recovery: 'refresh',
  },
  DEVICE_AUTH_REQUIRED: {
    httpStatuses: [401],
    meaning: 'Device authentication required.',
    recovery: 'authenticate',
  },
  DEVICE_EXISTS: {
    httpStatuses: [409],
    meaning: 'Serial is registered; authenticate to reset this display.',
    recovery: 'refresh',
  },
  DEVICE_HOUSEHOLD_REQUIRED: {
    httpStatuses: [403],
    meaning: 'Attach this device to a shared space first.',
    recovery: 'permissions',
  },
  DEVICE_NOT_FOUND: { httpStatuses: [404], meaning: 'Display not found.', recovery: 'refresh' },
  DEVICE_OFFLINE: { httpStatuses: [409], meaning: 'Display is offline.', recovery: 'refresh' },
  DEVICE_SCOPE_FORBIDDEN: {
    httpStatuses: [403],
    meaning: 'This device credential cannot access account APIs.',
    recovery: 'permissions',
  },
  DEVICE_TOKEN_INVALID: {
    httpStatuses: [401],
    meaning: 'Invalid device credential.',
    recovery: 'authenticate',
  },
  DEVICE_UNPAIRED: {
    httpStatuses: [403],
    meaning: 'Pair this display first.',
    recovery: 'permissions',
  },
  DIAGNOSTIC_CONSENT_EXPIRED: {
    httpStatuses: [403],
    meaning: 'Consent expired or was revoked.',
    recovery: 'permissions',
  },
  DIAGNOSTIC_CONSENT_REQUIRED: {
    httpStatuses: [403],
    meaning: 'The current owner must consent.',
    recovery: 'permissions',
  },
  DIAGNOSTIC_CONSENT_USED: {
    httpStatuses: [409],
    meaning: 'Consent has already been used.',
    recovery: 'refresh',
  },
  DISK_LOW: {
    httpStatuses: [503],
    meaning: 'Insufficient disk space prevents the operation.',
    recovery: 'wait',
  },
  DRAINING: {
    httpStatuses: [503],
    meaning: 'The process is draining and cannot accept new API work.',
    recovery: 'wait',
  },
  DUPLICATE_SYMBOL: {
    httpStatuses: [400],
    meaning: 'Symbols must be distinct.',
    recovery: 'correct',
  },
  EMAIL_BOUNCE_CONFLICT: {
    httpStatuses: [409],
    meaning: 'The bounce id was used for another event.',
    recovery: 'refresh',
  },
  EMAIL_BOUNCE_UNAUTHORIZED: {
    httpStatuses: [401],
    meaning: 'Invalid bounce authentication.',
    recovery: 'authenticate',
  },
  EMAIL_BOUNCES_NOT_CONFIGURED: {
    httpStatuses: [503],
    meaning: 'Bounce processing is not configured.',
    recovery: 'configure',
  },
  EMAIL_IN_USE: {
    httpStatuses: [409],
    meaning: 'This email is already registered.',
    recovery: 'refresh',
  },
  EMAIL_LINK_INVALID: {
    httpStatuses: [400],
    meaning: 'This email link is invalid or expired.',
    recovery: 'correct',
  },
  EMAIL_NOT_CONFIGURED: {
    httpStatuses: [503],
    meaning: 'Invitation email is not configured.',
    recovery: 'configure',
  },
  EMAIL_VERIFICATION_REQUIRED: {
    httpStatuses: [403],
    meaning: 'Verify your email before sending invitations.',
    recovery: 'permissions',
  },
  ENCRYPTION_NOT_CONFIGURED: {
    httpStatuses: [503],
    meaning: 'Configure integration encryption first.',
    recovery: 'configure',
  },
  EVENT_ID_CONFLICT: {
    httpStatuses: [400],
    meaning: 'Event ID is already in use.',
    recovery: 'correct',
  },
  EVENT_NOT_FOUND: { httpStatuses: [404], meaning: 'Event not found.', recovery: 'refresh' },
  EVENT_TIME_INVALID: {
    httpStatuses: [400],
    meaning: 'Engagement must be within the last 24 hours.',
    recovery: 'correct',
  },
  EXPERIMENT_CONFLICT: {
    httpStatuses: [409],
    meaning: 'The experiment key is already in use.',
    recovery: 'refresh',
  },
  EXPERIMENT_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Experiment not found.',
    recovery: 'refresh',
  },
  EXPIRY_OUT_OF_RANGE: {
    httpStatuses: [400],
    meaning: 'Expiry is outside the permitted period.',
    recovery: 'correct',
  },
  EXPOSURE_REQUIRED: {
    httpStatuses: [409],
    meaning: 'Display the assigned variant before recording a conversion.',
    recovery: 'refresh',
  },
  FEATURE_DISABLED: {
    httpStatuses: [503],
    meaning: 'Map ingestion is disabled.',
    recovery: 'permissions',
  },
  FEATURE_REMOVED: {
    httpStatuses: [410],
    meaning: 'This operation has been retired and is no longer available.',
    recovery: 'refresh',
  },
  FEATURE_FLAG_CONFLICT: {
    httpStatuses: [409],
    meaning: 'A rule already exists for this scope.',
    recovery: 'refresh',
  },
  FEATURE_FLAG_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Feature flag not found.',
    recovery: 'refresh',
  },
  FEATURE_FLAGS_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'Feature rules are temporarily unavailable.',
    recovery: 'wait',
  },
  FEED_CHANGED: {
    httpStatuses: [409],
    meaning: 'Display features changed; reload it.',
    recovery: 'refresh',
  },
  FEED_REFRESH_FAILED: {
    httpStatuses: [503],
    meaning: 'One or more feeds could not be refreshed.',
    recovery: 'wait',
  },
  FEEDBACK_CONTEXT_INVALID: {
    httpStatuses: [400],
    meaning: 'Feedback source or country is unknown.',
    recovery: 'correct',
  },
  FEEDBACK_IDEMPOTENCY_CONFLICT: {
    httpStatuses: [409],
    meaning: 'The request id was used for a different report.',
    recovery: 'refresh',
  },
  FEEDBACK_ITEM_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'The reported item was not found.',
    recovery: 'refresh',
  },
  FEEDBACK_LABEL_UNSUPPORTED: {
    httpStatuses: [409],
    meaning: 'The correction must refer to an article in the reported item.',
    recovery: 'refresh',
  },
  FEEDBACK_NOT_FOUND: { httpStatuses: [404], meaning: 'Report not found.', recovery: 'refresh' },
  FILTER_LIMIT: { httpStatuses: [409], meaning: 'Maximum 100 news filters.', recovery: 'refresh' },
  FIXED_PRICE_REQUIRED: {
    httpStatuses: [400],
    meaning: 'Fixed contracts require a price.',
    recovery: 'correct',
  },
  FLAG_CONTEXT_FORBIDDEN: {
    httpStatuses: [403],
    meaning: 'Organisation context requires a verified subject.',
    recovery: 'permissions',
  },
  FLAG_CONTEXT_MISMATCH: {
    httpStatuses: [400],
    meaning: 'The device belongs to another account.',
    recovery: 'correct',
  },
  FLAG_TARGET_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Flag target not found.',
    recovery: 'refresh',
  },
  FORBIDDEN: {
    httpStatuses: [403],
    meaning: 'Administrator role required.',
    recovery: 'permissions',
  },
  FORECAST_SERVICE_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'Forecast collection is disabled.',
    recovery: 'wait',
  },
  FRAME_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'The requested radar frame is no longer in the available frame list.',
    recovery: 'refresh',
  },
  FX_UNAVAILABLE: {
    httpStatuses: [422, 503],
    meaning: 'Currency reference is unavailable.',
    recovery: 'correct',
  },
  HISTORY_UNAVAILABLE: {
    httpStatuses: [422],
    meaning: 'Investment inputs must be positive observations.',
    recovery: 'correct',
  },
  HOLDING_NOT_FOUND: { httpStatuses: [404], meaning: 'Holding not found.', recovery: 'refresh' },
  HOME_ACTION_EXPIRED: {
    httpStatuses: [409],
    meaning: 'The ON action has expired.',
    recovery: 'refresh',
  },
  HOME_ACTION_NOT_FOUND: { httpStatuses: [404], meaning: 'Action not found.', recovery: 'refresh' },
  HOME_ACTION_PENDING: {
    httpStatuses: [409],
    meaning: 'Wait for the pending action to finish.',
    recovery: 'refresh',
  },
  HOME_AUTH_REJECTED: {
    httpStatuses: [503],
    meaning: 'Home Assistant request failed.',
    recovery: 'configure',
  },
  HOME_CLAIM_EXPIRED: {
    httpStatuses: [409],
    meaning: 'The command belongs to another execution attempt.',
    recovery: 'refresh',
  },
  HOME_CONNECT_BUSY: {
    httpStatuses: [409],
    meaning: 'Another integration change is in progress.',
    recovery: 'refresh',
  },
  HOME_CONTROL_BUSY: {
    httpStatuses: [409],
    meaning: 'Another command for this entity is being prepared.',
    recovery: 'refresh',
  },
  HOME_CONTROL_UNSUPPORTED: {
    httpStatuses: [400],
    meaning: 'Shelly supports switch operations.',
    recovery: 'correct',
  },
  HOME_DEVICE_REQUIRED: {
    httpStatuses: [400],
    meaning: 'Choose an owned device bridge.',
    recovery: 'correct',
  },
  HOME_ENTITY_INVALID: {
    httpStatuses: [400],
    meaning: 'Unsupported Home Assistant entity.',
    recovery: 'correct',
  },
  HOME_FAILSAFE_REQUIRED: {
    httpStatuses: [409],
    meaning: 'Local runtime failsafe is required.',
    recovery: 'refresh',
  },
  HOME_HTTPS_REQUIRED: {
    httpStatuses: [400],
    meaning: 'Public Home Assistant connections require HTTPS.',
    recovery: 'correct',
  },
  HOME_INTEGRATION_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Connect Home Assistant first.',
    recovery: 'refresh',
  },
  HOME_LAN_URL_REQUIRED: {
    httpStatuses: [400],
    meaning: 'The bridge requires a private LAN destination and a supported port.',
    recovery: 'correct',
  },
  HOME_PROVIDER_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'Home Assistant request failed.',
    recovery: 'wait',
  },
  HOME_PUBLIC_URL_REQUIRED: {
    httpStatuses: [400],
    meaning: 'Use a public HTTPS origin, or select an owned device bridge for LAN access.',
    recovery: 'correct',
  },
  HOME_RESULT_INVALID: {
    httpStatuses: [400],
    meaning: 'Observation does not match the command.',
    recovery: 'correct',
  },
  HOME_STATE_UNAVAILABLE: {
    httpStatuses: [409],
    meaning: 'Refresh the entity before controlling it.',
    recovery: 'refresh',
  },
  HOME_STATE_UNCONFIRMED: {
    httpStatuses: [409, 503],
    meaning: 'The service call could not be confirmed by an observed state.',
    recovery: 'refresh',
  },
  HOME_TEMPERATURE_RANGE: {
    httpStatuses: [400],
    meaning: 'Temperature is outside the thermostat range.',
    recovery: 'correct',
  },
  HOME_TEMPERATURE_UNSUPPORTED: {
    httpStatuses: [400],
    meaning: 'The thermostat temperature unit is unavailable.',
    recovery: 'correct',
  },
  HOME_TOKEN_REQUIRED: {
    httpStatuses: [400],
    meaning: 'A token is required for a new instance URL.',
    recovery: 'correct',
  },
  HOME_TRANSPORT_INVALID: {
    httpStatuses: [400],
    meaning: 'This operation requires the paired device bridge.',
    recovery: 'correct',
  },
  HOME_URL_INVALID: {
    httpStatuses: [400],
    meaning: 'Use a base URL without credentials, query strings or fragments.',
    recovery: 'correct',
  },
  HOUSEHOLD_CONTENT_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Shared content not found.',
    recovery: 'refresh',
  },
  HOUSEHOLD_LIMIT: {
    httpStatuses: [409],
    meaning: 'A shared space supports ten lists.',
    recovery: 'refresh',
  },
  HOUSEHOLD_MEMBER_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Member not found.',
    recovery: 'refresh',
  },
  HOUSEHOLD_MEMBER_REQUIRED: {
    httpStatuses: [400],
    meaning: 'Choose an existing member with verified email.',
    recovery: 'correct',
  },
  HOUSEHOLD_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Shared space not found.',
    recovery: 'refresh',
  },
  HOUSEHOLD_OWNER_REQUIRED: {
    httpStatuses: [403],
    meaning: 'Only the shared-space owner can do this.',
    recovery: 'permissions',
  },
  HOUSEHOLD_TRANSFER_REQUIRED: {
    httpStatuses: [409],
    meaning: 'Transfer or delete shared spaces with other members before deleting this account.',
    recovery: 'refresh',
  },
  IDEMPOTENCY_CONFLICT: {
    httpStatuses: [409],
    meaning: 'This request ID belongs to another event.',
    recovery: 'refresh',
  },
  IMAGE_INVALID: {
    httpStatuses: [400],
    meaning: 'The image format, dimensions, bytes or SVG content are unsafe or unsupported.',
    recovery: 'correct',
  },
  IMAGE_LINK_INVALID: {
    httpStatuses: [403],
    meaning: 'The private image link expired, changed, or lost its current session/display access.',
    recovery: 'refresh',
  },
  IMAGE_NOT_SHARED: {
    httpStatuses: [403],
    meaning: 'The owner has not shared this image with displays.',
    recovery: 'permissions',
  },
  IMAGE_STORAGE_LIMIT: {
    httpStatuses: [409],
    meaning: 'The normalized image exceeds the owner storage or asset count quota.',
    recovery: 'correct',
  },
  INSTRUMENT_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Unknown instrument.',
    recovery: 'refresh',
  },
  INTEGRATION_SECRET_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'The integration credential could not be decrypted.',
    recovery: 'wait',
  },
  INTERNAL_ERROR: {
    httpStatuses: [500],
    meaning: 'An unexpected internal failure prevented completion.',
    recovery: 'report',
  },
  INVALID_CALENDAR_URL: {
    httpStatuses: [400],
    meaning: 'Use a public HTTPS calendar URL without userinfo.',
    recovery: 'correct',
  },
  INVALID_CITY: { httpStatuses: [400], meaning: 'Choose a supported city.', recovery: 'correct' },
  INVALID_CREDENTIALS: {
    httpStatuses: [401],
    meaning: 'Email or password is incorrect.',
    recovery: 'authenticate',
  },
  INVALID_CURSOR: {
    httpStatuses: [400],
    meaning:
      'The pagination cursor is malformed, cannot be verified or belongs to another request scope.',
    recovery: 'refresh',
  },
  INVALID_DATE: {
    httpStatuses: [400],
    meaning: 'Investment date must be from 1970 through today.',
    recovery: 'correct',
  },
  INVALID_FILTER: {
    httpStatuses: [400],
    meaning: 'Filter must contain at least two letters or digits.',
    recovery: 'correct',
  },
  INVALID_INSTRUMENT: {
    httpStatuses: [400],
    meaning: 'Choose an active instrument from /markets/search.',
    recovery: 'correct',
  },
  INVALID_INTERVAL: {
    httpStatuses: [400],
    meaning: 'Interval is not supported for the requested range.',
    recovery: 'correct',
  },
  INVALID_JSON: {
    httpStatuses: [400],
    meaning: 'The request body is not valid JSON.',
    recovery: 'correct',
  },
  INVALID_NETWORK_FUSE: {
    httpStatuses: [400],
    meaning: 'Unsupported network package/fuse combination.',
    recovery: 'correct',
  },
  INVALID_NETWORK_PACKAGE: {
    httpStatuses: [400],
    meaning: 'Select an active network package.',
    recovery: 'correct',
  },
  INVALID_PERIOD: {
    httpStatuses: [400],
    meaning: 'validTo must follow validFrom.',
    recovery: 'correct',
  },
  INVALID_PREFERENCES: { httpStatuses: [400], meaning: 'Invalid key.', recovery: 'correct' },
  INVALID_RELEASE: {
    httpStatuses: [400],
    meaning: 'Use a semantic version and approved HTTPS release host.',
    recovery: 'correct',
  },
  INVALID_SOURCE: { httpStatuses: [400], meaning: 'Unknown source.', recovery: 'correct' },
  INVALID_TARIFF: {
    httpStatuses: [400],
    meaning: 'Invalid tariff dates or timezone.',
    recovery: 'correct',
  },
  INVALID_TILE: {
    httpStatuses: [400],
    meaning: 'Invalid radar tile coordinates.',
    recovery: 'correct',
  },
  INVALID_TIME_RANGE: {
    httpStatuses: [400],
    meaning: 'Use an ISO date or timestamp.',
    recovery: 'correct',
  },
  INVALID_UNIT: { httpStatuses: [400], meaning: 'Invalid component unit.', recovery: 'correct' },
  INVALID_VERSION: { httpStatuses: [400], meaning: 'Use a semantic version.', recovery: 'correct' },
  INVITE_EXPIRED: {
    httpStatuses: [409],
    meaning: 'Invitation has expired or was already used.',
    recovery: 'refresh',
  },
  INVITE_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Invitation not found for this account.',
    recovery: 'refresh',
  },
  INVITE_PENDING: {
    httpStatuses: [409],
    meaning: 'Revoke the existing invitation before sending another.',
    recovery: 'refresh',
  },
  INVITE_RATE_LIMITED: {
    httpStatuses: [429],
    meaning: 'At most five invitations can be created per hour.',
    recovery: 'wait',
  },
  JOB_LEASE_LOST: { httpStatuses: [503], meaning: 'The job lease was lost.', recovery: 'wait' },
  JOB_MANUAL_FORBIDDEN: {
    httpStatuses: [403],
    meaning: 'This job cannot be run manually.',
    recovery: 'permissions',
  },
  LAST_ADMIN_REQUIRED: {
    httpStatuses: [409],
    meaning: 'Keep an enabled verified administrator.',
    recovery: 'refresh',
  },
  LAYER_NOT_FOUND: { httpStatuses: [404], meaning: 'Unknown map layer.', recovery: 'refresh' },
  LINK_NOT_FOUND: { httpStatuses: [404], meaning: 'Article link not found.', recovery: 'refresh' },
  LOG_REQUEST_EXPIRED: {
    httpStatuses: [409],
    meaning: 'Log request expired.',
    recovery: 'refresh',
  },
  LOG_REQUEST_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Log request not found.',
    recovery: 'refresh',
  },
  LOG_RESULT_CONFLICT: {
    httpStatuses: [409],
    meaning: 'A different result was already stored.',
    recovery: 'refresh',
  },
  MARKET_DEFERRED: { httpStatuses: [429], meaning: 'Market provider cooldown.', recovery: 'wait' },
  MARKET_DISPLAY_LICENSE_REQUIRED: {
    httpStatuses: [503],
    meaning: 'Commercial market display requires approved rights and a licensed-symbol allowlist.',
    recovery: 'configure',
  },
  MARKET_KEY_REQUIRED: {
    httpStatuses: [503],
    meaning: 'The selected market provider requires a valid non-demo API key.',
    recovery: 'configure',
  },
  MARKET_MAPPING_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'No verified provider mapping exists for this instrument.',
    recovery: 'wait',
  },
  MARKET_PROVIDER_DISABLED: {
    httpStatuses: [503],
    meaning: 'The legacy market adapter is disabled.',
    recovery: 'wait',
  },
  MARKET_PROVIDER_UNAVAILABLE: {
    httpStatuses: [429, 503],
    meaning: 'The approved provider could not supply this dataset.',
    recovery: 'wait',
  },
  MARKET_SYMBOL_NOT_LICENSED: {
    httpStatuses: [503],
    meaning: 'The requested symbol is outside the configured commercial display entitlement.',
    recovery: 'configure',
  },
  MEDIA_NOT_FOUND: { httpStatuses: [404], meaning: 'Image not found.', recovery: 'refresh' },
  METRICS_FORBIDDEN: {
    httpStatuses: [403],
    meaning: 'Metrics authentication required.',
    recovery: 'permissions',
  },
  NARRATION_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Narration sources are unavailable.',
    recovery: 'refresh',
  },
  NARRATION_REFRESH_FAILED: {
    httpStatuses: [503],
    meaning: 'Some narration assets could not be refreshed.',
    recovery: 'wait',
  },
  NARRATION_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'The source briefing exceeds the narration limit.',
    recovery: 'wait',
  },
  NOT_CONFIGURED: {
    httpStatuses: [503],
    meaning: 'A required service has not been configured.',
    recovery: 'configure',
  },
  NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'The requested resource is absent or not visible to this caller.',
    recovery: 'refresh',
  },
  NOTIFICATION_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Notification not found.',
    recovery: 'refresh',
  },
  OFFICIAL_SOURCES_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'Official publisher status is temporarily unavailable.',
    recovery: 'wait',
  },
  ORIGIN_FORBIDDEN: {
    httpStatuses: [403],
    meaning: 'Request origin is not allowed.',
    recovery: 'permissions',
  },
  ORIGIN_REQUIRED: {
    httpStatuses: [403],
    meaning: 'Cookie-authenticated mutations require an Origin header.',
    recovery: 'permissions',
  },
  OWNERSHIP_CHANGED: {
    httpStatuses: [409],
    meaning: 'Display ownership changed.',
    recovery: 'refresh',
  },
  PAIRING_CODE_INVALID: {
    httpStatuses: [400],
    meaning: 'Pairing code is invalid, expired or already used.',
    recovery: 'correct',
  },
  PARCEL_CARRIER_INVALID: {
    httpStatuses: [500],
    meaning: 'Stored carrier is invalid.',
    recovery: 'wait',
  },
  PARCEL_EXISTS: {
    httpStatuses: [409],
    meaning: 'This tracking code is already saved.',
    recovery: 'refresh',
  },
  PARCEL_LIMIT: {
    httpStatuses: [409],
    meaning: 'An account supports 100 saved tracking codes.',
    recovery: 'refresh',
  },
  PARCEL_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Saved tracking code not found.',
    recovery: 'refresh',
  },
  PASSWORD_INCORRECT: {
    httpStatuses: [403],
    meaning: 'Password is incorrect.',
    recovery: 'permissions',
  },
  PRICE_HISTORY_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'No real spot observations are available for this estimate.',
    recovery: 'wait',
  },
  PUSH_DISABLED: { httpStatuses: [503], meaning: 'Web Push is unavailable.', recovery: 'wait' },
  PUSH_SUBSCRIPTION_LIMIT: {
    httpStatuses: [409],
    meaning: 'At most ten push subscriptions are supported.',
    recovery: 'refresh',
  },
  QUALITY_ALERT_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Quality alert not found.',
    recovery: 'refresh',
  },
  QUALITY_CAPACITY_BOUND: {
    httpStatuses: [503],
    meaning: 'Quality sample capacity was exceeded.',
    recovery: 'wait',
  },
  RADAR_RATE_LIMIT: {
    httpStatuses: [503],
    meaning: 'Radar budget exhausted; use cached tiles.',
    recovery: 'wait',
  },
  RADAR_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'The radar source currently has no usable document.',
    recovery: 'wait',
  },
  RANGE_NOT_SATISFIABLE: {
    httpStatuses: [416],
    meaning: 'The requested byte range cannot be served.',
    recovery: 'correct',
  },
  RATE_LIMITED: {
    httpStatuses: [429],
    meaning: 'The request rate limit was reached; respect Retry-After.',
    recovery: 'wait',
  },
  READ_ONLY_SETTINGS: {
    httpStatuses: [400],
    meaning: 'revision and updatedAt are server managed.',
    recovery: 'correct',
  },
  RELEASE_CONFLICT: {
    httpStatuses: [409],
    meaning: 'Notes are already published for this version and channel.',
    recovery: 'refresh',
  },
  RELEASE_MISMATCH: {
    httpStatuses: [409],
    meaning: 'Release notes belong to a different runtime version or channel.',
    recovery: 'refresh',
  },
  RELEASE_NOT_FOUND: { httpStatuses: [404], meaning: 'Release not found.', recovery: 'refresh' },
  RESPONSE_SCHEMA_ERROR: {
    httpStatuses: [500],
    meaning: 'The server produced output that failed its published response schema.',
    recovery: 'report',
  },
  RULE_LIMIT: {
    httpStatuses: [409],
    meaning: 'At most 100 alert rules are allowed.',
    recovery: 'refresh',
  },
  RULE_NOT_FOUND: { httpStatuses: [404], meaning: 'Alert rule not found.', recovery: 'refresh' },
  SCENE_INVALID: { httpStatuses: [400], meaning: 'Unknown scene or article.', recovery: 'correct' },
  SELF_DISABLE_FORBIDDEN: {
    httpStatuses: [409],
    meaning: 'An administrator cannot disable their own account.',
    recovery: 'refresh',
  },
  SERIAL_MISMATCH: {
    httpStatuses: [400],
    meaning: 'Hardware serial does not match.',
    recovery: 'correct',
  },
  SERVICE_STARTING: {
    httpStatuses: [503],
    meaning: 'The database or migrations are not ready for API work.',
    recovery: 'wait',
  },
  STOP_NOT_FOUND: { httpStatuses: [404], meaning: 'Unknown stop.', recovery: 'refresh' },
  STORY_NOT_FOUND: { httpStatuses: [404], meaning: 'Story not found.', recovery: 'refresh' },
  STORY_PROJECTION_BUSY: {
    httpStatuses: [503],
    meaning: 'Story updates are busy; retry shortly.',
    recovery: 'wait',
  },
  STREAM_CAPACITY: {
    httpStatuses: [503],
    meaning: 'Stream connection limit reached.',
    recovery: 'wait',
  },
  STREAM_CURSOR_EXPIRED: {
    httpStatuses: [409],
    meaning: 'Stream history expired; refresh snapshots and reconnect.',
    recovery: 'refresh',
  },
  SUBSCRIPTION_IN_USE: {
    httpStatuses: [409],
    meaning: 'Subscription already belongs to another account.',
    recovery: 'refresh',
  },
  SUMMARY_CAPACITY_BOUND: {
    httpStatuses: [503],
    meaning: 'The story exceeds the summary capacity bound.',
    recovery: 'wait',
  },
  SUMMARY_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Story summary not found.',
    recovery: 'refresh',
  },
  SUMMARY_SOURCES_CHANGED: {
    httpStatuses: [503],
    meaning: 'Story summary sources changed; retry.',
    recovery: 'wait',
  },
  SUMMARY_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'Story summary is temporarily unavailable.',
    recovery: 'wait',
  },
  TARIFF_OVERLAP: {
    httpStatuses: [409],
    meaning: 'Tariff validity overlaps an existing row.',
    recovery: 'refresh',
  },
  TARIFF_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'A verified tariff is unavailable for the selected timestamp.',
    recovery: 'wait',
  },
  TOKEN_INVALID: {
    httpStatuses: [400],
    meaning: 'Verification link is invalid or expired.',
    recovery: 'correct',
  },
  TRANSIT_UNAVAILABLE: {
    httpStatuses: [503],
    meaning: 'No current nearby stop catalogue is available.',
    recovery: 'wait',
  },
  TRANSLATION_ARTICLE_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'Article not found.',
    recovery: 'refresh',
  },
  UNKNOWN_FEATURE_FLAG: {
    httpStatuses: [400],
    meaning: 'Unknown feature flag.',
    recovery: 'correct',
  },
  UNSUPPORTED_CURRENCY: {
    httpStatuses: [400],
    meaning: 'Unsupported currency.',
    recovery: 'correct',
  },
  UNSUPPORTED_MEDIA_TYPE: {
    httpStatuses: [415],
    meaning: 'The request body media type is not supported by this operation.',
    recovery: 'correct',
  },
  UPSTREAM_UNAVAILABLE: {
    httpStatuses: [502, 503],
    meaning: 'Data exceeded its response deadline; retry shortly.',
    recovery: 'wait',
  },
  VALIDATION_ERROR: {
    httpStatuses: [400],
    meaning: 'The request does not match the endpoint input schema.',
    recovery: 'correct',
  },
  VERSION_CONFLICT: {
    httpStatuses: [409],
    meaning: 'This entry changed; reload it before retrying.',
    recovery: 'refresh',
  },
  WINDOW_UNAVAILABLE: {
    httpStatuses: [404],
    meaning: 'No consecutive window is available for this duration.',
    recovery: 'refresh',
  },
  AUTH_REQUIRED: {
    httpStatuses: [401],
    meaning: 'Sign in with a live session or authenticate a permitted device.',
    recovery: 'authenticate',
  },
  ADMIN_MODE_OFF: {
    httpStatuses: [403],
    meaning: 'Enable administrator mode in your own settings before using administration.',
    recovery: 'permissions',
  },
  ONBOARDING_CONFLICT: {
    httpStatuses: [409],
    meaning: 'The questionnaire changed. Reload before saving.',
    recovery: 'refresh',
  },
  ONBOARDING_FINISHED: {
    httpStatuses: [409],
    meaning: 'Onboarding is complete or skipped; use account settings for changes.',
    recovery: 'correct',
  },
  PREFERENCES_REQUIRED: {
    httpStatuses: [409],
    meaning: 'Create account preferences before changing administrator mode.',
    recovery: 'correct',
  },
  ENERGY_SETTINGS_INCOMPLETE: {
    httpStatuses: [503],
    meaning: 'Provide the fixed contract energy price before final pricing.',
    recovery: 'configure',
  },
  ADDRESS_NOT_FOUND: {
    httpStatuses: [404],
    meaning: 'No matching street address in the selected city.',
    recovery: 'correct',
  },
  ADDRESS_AMBIGUOUS: {
    httpStatuses: [409],
    meaning: 'Enter a more specific street address.',
    recovery: 'correct',
  },
  SETUP_EXPIRED: {
    httpStatuses: [404],
    meaning: 'The setup link or phone binding is missing, expired or consumed.',
    recovery: 'refresh',
  },
  SETUP_IN_USE: {
    httpStatuses: [409],
    meaning: 'Another phone holds the display setup session.',
    recovery: 'wait',
  },
  REMOTE_SESSION_REQUIRED: {
    httpStatuses: [401],
    meaning: "Scan the display's current QR code to start a remote session.",
    recovery: 'authenticate',
  },
  REMOTE_LOCKED: {
    httpStatuses: [403],
    meaning: 'This display is restricted to its signed-in household.',
    recovery: 'permissions',
  },
  REMOTE_CHANGE_CONFLICT: {
    httpStatuses: [409],
    meaning: 'The display profile changed since the selected history entry.',
    recovery: 'refresh',
  },
} as const satisfies Record<ServerErrorCode, ServerErrorInfo>;
export function isServerErrorCode(code: string): code is ServerErrorCode {
  return Object.hasOwn(httpErrors, code);
}
