export const ADMIN_ERROR_TEXT: Record<string, readonly [string, string]> = {
  CLASSIFIER_BUSY: ['Liigitusreeglite uuendamine on hõivatud.', 'Classifier update is busy.'],
  CLASSIFIER_STATUS_UNAVAILABLE: [
    'Liigitusreeglite andmed pole ajutiselt saadaval.',
    'Classifier metadata is temporarily unavailable.',
  ],
  STORY_PROJECTION_BUSY: [
    'Uudiste uuendamine on hõivatud. Proovi peagi uuesti.',
    'Story updates are busy. Retry shortly.',
  ],
  OFFICIAL_SOURCES_UNAVAILABLE: [
    'Ametlike väljaandjate olek pole ajutiselt saadaval.',
    'Official publisher status is temporarily unavailable.',
  ],
  SUMMARY_NOT_FOUND: ['Uudise lausevalikut ei leitud.', 'Story sentence selection not found.'],
  SUMMARY_UNAVAILABLE: [
    'Uudise lausevalik pole ajutiselt saadaval.',
    'Story sentence selection is temporarily unavailable.',
  ],
  SUMMARY_CAPACITY_BOUND: [
    'Uudis ületab lausevaliku päringu mahu.',
    'The story exceeds the sentence-selection capacity bound.',
  ],
  SUMMARY_SOURCES_CHANGED: [
    'Valitud lausete allikad muutusid. Proovi uuesti.',
    'The selected sentences or their sources changed; retry.',
  ],
  COVERAGE_NOT_FOUND: ['Uudise kajastust ei leitud.', 'Story coverage not found.'],
  COVERAGE_UNAVAILABLE: [
    'Uudise kajastus pole ajutiselt saadaval.',
    'Story coverage is temporarily unavailable.',
  ],
  COVERAGE_CAPACITY_BOUND: [
    'Uudise kajastus ületab päringu mahu.',
    'The story exceeds the coverage capacity bound.',
  ],
  COVERAGE_SOURCES_CHANGED: [
    'Uudise allikad muutusid. Proovi uuesti.',
    'Story sources changed; retry.',
  ],
  NARRATION_NOT_FOUND: [
    'Kõnefaili või selle allikaid ei leitud.',
    'Narration or its sources were not found.',
  ],
  NARRATION_UNAVAILABLE: ['Ettelugemine pole saadaval.', 'Narration is unavailable.'],
  NARRATION_REFRESH_FAILED: [
    'Mõne kõnefaili uuendamine ebaõnnestus.',
    'Some narration assets could not be refreshed.',
  ],
  TRANSLATION_ARTICLE_NOT_FOUND: ['Artiklit ei leitud.', 'Article not found.'],
  RELEASE_NOT_FOUND: ['Muudatusteateid ei leitud.', 'Release notes not found.'],
  RELEASE_CONFLICT: [
    'Selle versiooni muudatusteated on juba avaldatud.',
    'Notes already exist for this version and channel.',
  ],
  RELEASE_MISMATCH: [
    'Muudatusteated on teise versiooni või kanali jaoks.',
    'These notes belong to another runtime version or channel.',
  ],
  EXPERIMENT_NOT_FOUND: ['Katset ei leitud.', 'Experiment not found.'],
  EXPERIMENT_CONFLICT: [
    'Katse muutus või selle olek kattub teise katsega.',
    'The experiment changed or conflicts with another experiment.',
  ],
  EXPOSURE_REQUIRED: [
    'Enne tegevuse loendamist peab katsevariant olema kuvatud.',
    'Display the assigned variant before recording a conversion.',
  ],
  PUSH_SUBSCRIPTION_LIMIT: [
    'Kontol võib olla kuni kümme tõuketeadete tellimust.',
    'An account supports at most ten push subscriptions.',
  ],
  EMAIL_LINK_INVALID: [
    'E-kirja link on vigane või aegunud.',
    'This email link is invalid or expired.',
  ],
  EMAIL_BOUNCE_UNAUTHORIZED: [
    'E-kirja veateate allkirja ei saanud kinnitada.',
    'The email bounce signature could not be verified.',
  ],
  EMAIL_BOUNCES_NOT_CONFIGURED: [
    'E-kirjade veateadete vastuvõtt pole seadistatud.',
    'Email bounce processing is not configured.',
  ],
  EMAIL_BOUNCE_CONFLICT: [
    'Veateate tunnust kasutati teise sündmuse jaoks.',
    'The bounce id was used for another event.',
  ],
  ANALYTICS_TIME_INVALID: [
    'Kasutusloenduse sündmus peab olema hiljutine.',
    'Analytics observations must be recent.',
  ],
  ANALYTICS_SCENE_INVALID: [
    'Stseen ja funktsioon ei sobi kokku.',
    'The scene and feature do not match.',
  ],
  ANALYTICS_CAPACITY_BOUND: [
    'Koondloendus ületab vastuse mahu piiri.',
    'The aggregate exceeds the response capacity.',
  ],
  ANALYTICS_BATCH_CONFLICT: [
    'Saadetise tunnust kasutati teise koondloenduse jaoks.',
    'The batch id was used for different counts.',
  ],
  FEEDBACK_ITEM_NOT_FOUND: ['Teatatud kirjet ei leitud.', 'The reported item was not found.'],
  FEEDBACK_CONTEXT_INVALID: [
    'Tagasiside allikas või riik on tundmatu.',
    'Feedback source or country is unknown.',
  ],
  FEEDBACK_IDEMPOTENCY_CONFLICT: [
    'Päringu tunnust on juba kasutatud teise teate jaoks.',
    'The request id was used for a different report.',
  ],
  FEEDBACK_LABEL_UNSUPPORTED: [
    'Parandus peab viitama teatatud loo artiklile.',
    'The correction must refer to an article in the reported item.',
  ],
  DATA_QUALITY_REJECTED: [
    'Allikas tagastas ebausutavad andmed.',
    'The provider returned implausible data.',
  ],
  QUALITY_CAPACITY_BOUND: [
    'Andmekvaliteedi päring ületas mahu piiri.',
    'The quality query exceeded its capacity bound.',
  ],
  QUALITY_ALERT_NOT_FOUND: ['Andmekvaliteedi hoiatust ei leitud.', 'Quality alert not found.'],
  HOME_FEATURE_DISABLED: [
    'Targa kodu käsk peatati funktsiooni seade tõttu.',
    'The smart-home command was blocked by a feature setting.',
  ],
  FEATURE_DISABLED: [
    'See funktsioon on praegu välja lülitatud.',
    'This feature is currently disabled.',
  ],
  FEATURE_FLAGS_UNAVAILABLE: [
    'Funktsioonide seaded pole ajutiselt saadaval.',
    'Feature settings are temporarily unavailable.',
  ],
  FLAG_CONTEXT_MISMATCH: [
    'Seade ei kuulu valitud kontole.',
    'The display does not belong to the selected account.',
  ],
  FLAG_CONTEXT_FORBIDDEN: [
    'Organisatsiooni kontekst pole lubatud.',
    'This organisation context is not permitted.',
  ],
  ACCOUNT_DISABLED: ['Konto on peatatud.', 'This account is disabled.'],
  SELF_DISABLE_FORBIDDEN: [
    'Enda administraatorikontot ei saa peatada.',
    'You cannot disable your own administrator account.',
  ],
  LAST_ADMIN_REQUIRED: [
    'Vähemalt üks kinnitatud administraator peab jääma aktiivseks.',
    'Keep at least one enabled, verified administrator.',
  ],
  EXPIRY_OUT_OF_RANGE: [
    'Aegumisaeg peab jääma lubatud ajavahemikku.',
    'Expiry must be within the permitted period.',
  ],
  UNKNOWN_FEATURE_FLAG: ['Tundmatu funktsioonilüliti.', 'Unknown feature flag.'],
  FEATURE_FLAG_NOT_FOUND: ['Funktsioonilülitit ei leitud.', 'Feature flag not found.'],
  FEATURE_FLAG_CONFLICT: [
    'Selle sihtrühma ja keskkonna reegel on juba olemas.',
    'A rule already exists for this scope and environment.',
  ],
  FLAG_TARGET_NOT_FOUND: [
    'Lüliti sihtkontot või seadet ei leitud.',
    'The flag target account or device was not found.',
  ],
  ORG_SCOPE_UNAVAILABLE: [
    'Organisatsiooni kontekst pole veel saadaval.',
    'Organisation context is not available yet.',
  ],
  JOB_MANUAL_FORBIDDEN: ['Seda tööd ei saa käsitsi käivitada.', 'This job cannot be run manually.'],
  BROADCAST_NOT_FOUND: ['Teadet ei leitud.', 'Broadcast not found.'],
  BROADCAST_TARGET_INVALID: [
    'Vali olemasolevad seotud ekraanid.',
    'Select existing paired displays.',
  ],
  STORY_NOT_FOUND: ['Uudislugu ei leitud.', 'Story not found.'],
  FEEDBACK_NOT_FOUND: ['Tagasisidet ei leitud.', 'Feedback not found.'],
  DIAGNOSTIC_CONSENT_REQUIRED: [
    'Logide jagamiseks on vaja seadme omaniku nõusolekut.',
    'The device owner must consent before sharing logs.',
  ],
  DIAGNOSTIC_CONSENT_EXPIRED: [
    'Logide jagamise nõusolek on aegunud või tühistatud.',
    'Log-sharing consent expired or was revoked.',
  ],
  CONSENT_ALREADY_ACTIVE: [
    'Selle seadme jaoks on kehtiv nõusolek juba olemas.',
    'This device already has active consent.',
  ],
  DIAGNOSTIC_CONSENT_USED: [
    'Seda nõusolekut on juba kasutatud.',
    'This consent has already been used.',
  ],
  AGENT_UPDATE_REQUIRED: [
    'Logide jagamiseks uuenda seadme tarkvara.',
    'Update the device software to share logs.',
  ],
  DEVICE_OFFLINE: ['Seade pole praegu võrgus.', 'The device is currently offline.'],
  LOG_REQUEST_NOT_FOUND: ['Logipäringut ei leitud.', 'Log request not found.'],
  LOG_RESULT_CONFLICT: [
    'Selle päringu tulemus on juba salvestatud.',
    'A different result was already stored for this request.',
  ],
  LOG_REQUEST_EXPIRED: ['Logipäringu tähtaeg on möödunud.', 'The log request has expired.'],
};
