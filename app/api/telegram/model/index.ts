export interface TelegramAuthConfig {
  enabled: boolean;
  loginEnabled: boolean;
  miniAppEnabled: boolean;
  widgetEnabled: boolean;
  botId: number;
  botName: string;
  botUsername: string;
  miniAppUrl: string;
  miniAppTitle: string;
  miniAppShortName: string;
  autoCreateMember: boolean;
  authMaxAgeSeconds: number;
}

export interface TelegramLoginParam {
  type: 'miniapp' | 'widget';
  initData?: string;
  data?: Record<string, any>;
  tenantId?: number;
}

export interface TelegramLoginResult {
  access_token: string;
  member?: any;
}
