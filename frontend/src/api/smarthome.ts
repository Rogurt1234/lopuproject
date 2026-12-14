import * as op from '@hommik/api-client';
import { hommik as c } from './client';

/* v8 phase 2: Home Assistant / Shelly connections and final-price automation rules. Types are the generated ones. */

type Body<R extends { body?: unknown }> = NonNullable<R['body']>;

export type HomeIntegration = op.GetApiV1MeIntegrationsResponse['integrations'][number];
export type HomeEntity = op.GetApiV1MeIntegrationsHomeassistantEntitiesResponse['items'][number];
export type HomeAction = op.GetApiV1MeIntegrationsActionsByIdResponse['action'];
export type DiscoveredHomeDevice = Extract<NonNullable<HomeAction['result']>, { kind: 'discovery' }>['devices'][number];
export type AutomationRule = op.GetApiV1MeAutomationsResponse['rules'][number];
export type AutomationParams = AutomationRule['params'];
export type RuleKind = AutomationRule['kind'];
export type OverrideMode = AutomationRule['override']['mode'];
export type AutomationInput = Body<op.PostApiV1MeAutomationsRequest>;
export type AutomationSchedule = op.GetApiV1MeAutomationsByIdScheduleResponse;
export type AutomationSavings = op.GetApiV1MeAutomationsSavingsResponse;
export type HomeControl = Body<op.PostApiV1MeIntegrationsHomeassistantServicesRequest>;

const id = (value: string) => ({ params: { path: { id: value } } });

export const smarthome = {
  integrations: () => op.getApiV1MeIntegrations(c),
  homeAssistant: () => op.getApiV1MeIntegrationsHomeassistant(c),
  connectHomeAssistant: (body: Body<op.PutApiV1MeIntegrationsHomeassistantRequest>) =>
    op.putApiV1MeIntegrationsHomeassistant(c, { body }),
  removeHomeAssistant: () => op.deleteApiV1MeIntegrationsHomeassistant(c, {}),
  haEntities: () => op.getApiV1MeIntegrationsHomeassistantEntities(c),
  haControl: (body: HomeControl) => op.postApiV1MeIntegrationsHomeassistantServices(c, { body }),
  addShelly: (body: Body<op.PostApiV1MeIntegrationsShellyRequest>) => op.postApiV1MeIntegrationsShelly(c, { body }),
  discoverShelly: (deviceId: string) => op.postApiV1MeIntegrationsShellyDiscover(c, { body: { deviceId } }),
  shelly: (shellyId: string) => op.getApiV1MeIntegrationsShellyById(c, id(shellyId)),
  removeShelly: (shellyId: string) => op.deleteApiV1MeIntegrationsShellyById(c, id(shellyId)),
  shellySwitch: (shellyId: string, body: Body<op.PostApiV1MeIntegrationsShellyByIdSwitchRequest>) =>
    op.postApiV1MeIntegrationsShellyByIdSwitch(c, { ...id(shellyId), body }),
  action: (actionId: string) => op.getApiV1MeIntegrationsActionsById(c, id(actionId)),

  rules: () => op.getApiV1MeAutomations(c),
  createRule: (body: AutomationInput) => op.postApiV1MeAutomations(c, { body }),
  updateRule: (ruleId: string, body: Body<op.PatchApiV1MeAutomationsByIdRequest>) =>
    op.patchApiV1MeAutomationsById(c, { ...id(ruleId), body }),
  deleteRule: (ruleId: string) => op.deleteApiV1MeAutomationsById(c, id(ruleId)),
  schedule: (ruleId: string) => op.getApiV1MeAutomationsByIdSchedule(c, id(ruleId)),
  override: (ruleId: string, mode: OverrideMode, until?: string) =>
    op.postApiV1MeAutomationsByIdOverride(c, { ...id(ruleId), body: until ? { mode, until } : { mode } }),
  savings: (month?: string) => op.getApiV1MeAutomationsSavings(c, { params: { query: month ? { month } : {} } }),
};
