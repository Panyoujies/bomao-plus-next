import request from '~/composables/request';
import type { ApiResult } from '~/api';
import type {
  TelegramAuthConfig,
  TelegramLoginParam,
  TelegramLoginResult
} from './model';

/** 查询 Telegram 登录配置 */
export async function getTelegramAuthConfig(): Promise<TelegramAuthConfig> {
  const res = await request.get<ApiResult<TelegramAuthConfig>>(
    '/telegram/auth/config',
    null,
    { server: false }
  );
  if (res.code === 0 && res.data) {
    return res.data;
  }
  return {
    enabled: false,
    loginEnabled: false,
    miniAppEnabled: false,
    widgetEnabled: false,
    botId: 0,
    botName: '',
    botUsername: '',
    miniAppUrl: '',
    miniAppTitle: '',
    miniAppShortName: '',
    autoCreateMember: false,
    authMaxAgeSeconds: 86400
  };
}

/** Telegram 小程序 / 网页授权登录 */
export async function telegramLogin(data: TelegramLoginParam) {
  const res = await request.post<ApiResult<TelegramLoginResult>>(
    '/telegram/auth/login',
    { ...data, tenantId: 2 },
    { server: false }
  );
  if (res.code === 0 && res.data?.access_token) {
    const token = useCookie('token', { maxAge: 60 * 60 * 24 * 14 });
    token.value = res.data.access_token;
    return res.message || '登录成功';
  }
  const error = new Error(res.message || 'Telegram 登录失败') as Error & {
    code?: number;
  };
  error.code = res.code;
  return Promise.reject(error);
}
